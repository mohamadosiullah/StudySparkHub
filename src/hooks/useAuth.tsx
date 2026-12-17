import { createContext, useContext, useEffect, useState, ReactNode } from "react";
import type { User as SupabaseUser } from "@supabase/supabase-js";
import { supabase, ADMIN_EMAILS } from "@/integrations/supabase/client";
import {
  getUserProfile,
  createOrUpdateUserProfile,
  seedInitialDataIfEmpty,
  awardRegistrationPoints,
  processReferralSignup,
} from "@/integrations/supabase/db";
import type { UserProfile } from "@/integrations/supabase/domainTypes";

export const PENDING_REFERRAL_KEY = "studyspark_pending_ref";

interface AuthContextType {
  user: SupabaseUser | null;
  profile: UserProfile | null;
  isAdmin: boolean;
  isBlocked: boolean;
  loading: boolean;
  signInWithEmail: (email: string, pass: string) => Promise<void>;
  signUpWithEmail: (
    email: string,
    pass: string,
    fullName: string,
    extra?: { phone?: string; grade?: string; favorite_subject?: string; referralCode?: string }
  ) => Promise<void>;
  signInWithGoogle: (referralCode?: string) => Promise<void>;
  sendPasswordReset: (email: string) => Promise<void>;
  updateUserPassword: (oldPassword: string, newPassword: string) => Promise<void>;
  updateProfileData: (data: Partial<UserProfile>) => Promise<void>;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType>({
  user: null,
  profile: null,
  isAdmin: false,
  isBlocked: false,
  loading: true,
  signInWithEmail: async () => {},
  signUpWithEmail: async () => {},
  signInWithGoogle: async () => {},
  sendPasswordReset: async () => {},
  updateUserPassword: async () => {},
  updateProfileData: async () => {},
  signOut: async () => {},
  refreshProfile: async () => {},
});

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [user, setUser] = useState<SupabaseUser | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [isBlocked, setIsBlocked] = useState(false);
  const [loading, setLoading] = useState(true);

  const syncUser = async (supaUser: SupabaseUser | null, explicitReferralCode?: string) => {
    if (!supaUser) {
      setUser(null);
      setProfile(null);
      setIsAdmin(false);
      setIsBlocked(false);
      setLoading(false);
      return;
    }

    setUser(supaUser);
    const email = (supaUser.email || "").toLowerCase();
    const isAdminEmail = ADMIN_EMAILS.some((admin) => admin.toLowerCase() === email);
    const metaName =
      (supaUser.user_metadata?.full_name as string | undefined) ||
      (supaUser.user_metadata?.name as string | undefined);
    const metaAvatar =
      (supaUser.user_metadata?.avatar_url as string | undefined) ||
      (supaUser.user_metadata?.picture as string | undefined);

    try {
      let prof = await getUserProfile(supaUser.id);
      const isNewAccount = !prof;

      if (!prof || !prof.ssid || !prof.referral_code) {
        prof = await createOrUpdateUserProfile(supaUser.id, {
          email: supaUser.email || prof?.email || "",
          full_name: prof?.full_name || metaName || email.split("@")[0] || "Student",
          avatar_url: prof?.avatar_url ?? metaAvatar ?? null,
          role: isAdminEmail ? "admin" : prof?.role || "student",
          is_blocked: prof?.is_blocked ?? false,
        });
      }

      await awardRegistrationPoints(supaUser.id);

      const storedRef =
        typeof window !== "undefined" ? window.localStorage.getItem(PENDING_REFERRAL_KEY) : null;
      const pendingRef = (explicitReferralCode || storedRef || "").trim();
      if (pendingRef && (isNewAccount || !prof.referred_by)) {
        const applied = await processReferralSignup({
          newUserId: supaUser.id,
          newUserName: prof.full_name,
          newUserEmail: prof.email,
          referralCodeOrUid: pendingRef,
        });
        if (applied && typeof window !== "undefined") {
          window.localStorage.removeItem(PENDING_REFERRAL_KEY);
        }
      }

      setProfile(prof);
      const resolvedAdmin = isAdminEmail || prof.role === "admin";
      setIsAdmin(resolvedAdmin);
      setIsBlocked(prof.is_blocked ?? false);

      if (resolvedAdmin) {
        seedInitialDataIfEmpty(true).catch((e) => console.warn("Admin seed check skipped:", e));
      }
    } catch (err) {
      console.error("Error syncing Supabase user profile:", err);
      setIsAdmin(isAdminEmail);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let active = true;

    supabase.auth
      .getSession()
      .then(({ data }) => {
        if (!active) return;
        syncUser(data.session?.user ?? null);
      })
      .catch(() => {
        if (active) setLoading(false);
      });

    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!active) return;
      syncUser(session?.user ?? null);
    });

    return () => {
      active = false;
      listener.subscription.unsubscribe();
    };
  }, []);

  const refreshProfile = async () => {
    if (user) {
      const prof = await getUserProfile(user.id);
      if (prof) {
        setProfile(prof);
        const isAdminEmail = ADMIN_EMAILS.some(
          (admin) => admin.toLowerCase() === (user.email || "").toLowerCase()
        );
        setIsAdmin(isAdminEmail || prof.role === "admin");
        setIsBlocked(prof.is_blocked ?? false);
      }
    }
  };

  const signInWithEmail = async (email: string, pass: string) => {
    const { data, error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password: pass,
    });
    if (error) throw new Error(error.message);
    if (data.user) await syncUser(data.user);
  };

  const signUpWithEmail = async (
    email: string,
    pass: string,
    fullName: string,
    extra?: { phone?: string; grade?: string; favorite_subject?: string; referralCode?: string }
  ) => {
    const cleanEmail = email.trim();
    if (extra?.referralCode && typeof window !== "undefined") {
      window.localStorage.setItem(PENDING_REFERRAL_KEY, extra.referralCode.trim());
    }

    const { data, error } = await supabase.auth.signUp({
      email: cleanEmail,
      password: pass,
      options: {
        emailRedirectTo: typeof window !== "undefined" ? `${window.location.origin}/auth` : undefined,
        data: {
          full_name: fullName || cleanEmail.split("@")[0],
          phone: extra?.phone || "",
          grade: extra?.grade || "",
          favorite_subject: extra?.favorite_subject || "",
        },
      },
    });
    if (error) throw new Error(error.message);

    if (data.user && data.session) {
      await createOrUpdateUserProfile(data.user.id, {
        email: data.user.email || cleanEmail,
        full_name: fullName || cleanEmail.split("@")[0],
        role: ADMIN_EMAILS.some((a) => a.toLowerCase() === cleanEmail.toLowerCase())
          ? "admin"
          : "student",
        is_blocked: false,
        phone: extra?.phone || "",
        grade: extra?.grade || "",
        favorite_subject: extra?.favorite_subject || "",
      });
      await syncUser(data.user, extra?.referralCode);
    }
  };

  const signInWithGoogle = async (referralCode?: string) => {
    if (referralCode && typeof window !== "undefined") {
      window.localStorage.setItem(PENDING_REFERRAL_KEY, referralCode.trim());
    }
    const redirectTo = typeof window !== "undefined" ? `${window.location.origin}/auth` : undefined;
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo,
      },
    });
    if (error) throw new Error(error.message);
  };

  const sendPasswordReset = async (email: string) => {
    const redirectTo = typeof window !== "undefined" ? `${window.location.origin}/auth` : undefined;
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo,
    });
    if (error) throw new Error(error.message);
  };

  const updateUserPassword = async (oldPassword: string, newPass: string) => {
    if (!user?.email) {
      throw new Error("Account email is unavailable for password verification.");
    }

    const providers = Array.isArray(user.app_metadata?.providers)
      ? (user.app_metadata.providers as string[])
      : user.identities?.map((i) => i.provider) || [];
    const hasEmailProvider =
      providers.includes("email") || user.app_metadata?.provider === "email";

    if (!hasEmailProvider) {
      throw new Error(
        "Your account uses Google Sign-In and does not have a local password. Use Forgot Password or Google security settings."
      );
    }

    if (!oldPassword.trim()) {
      throw new Error("Please enter your current (old) password.");
    }

    const { error: verifyErr } = await supabase.auth.signInWithPassword({
      email: user.email,
      password: oldPassword,
    });
    if (verifyErr) {
      throw new Error("Your current (old) password is incorrect.");
    }

    const { error: updateErr } = await supabase.auth.updateUser({
      password: newPass,
    });
    if (updateErr) {
      throw new Error(updateErr.message || "Failed to update password.");
    }
  };

  const updateProfileData = async (data: Partial<UserProfile>) => {
    if (!user) throw new Error("No user logged in.");
    const updated = await createOrUpdateUserProfile(user.id, data);
    setProfile(updated);
  };

  const signOut = async () => {
    await supabase.auth.signOut();
    setUser(null);
    setProfile(null);
    setIsAdmin(false);
    setIsBlocked(false);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        profile,
        isAdmin,
        isBlocked,
        loading,
        signInWithEmail,
        signUpWithEmail,
        signInWithGoogle,
        sendPasswordReset,
        updateUserPassword,
        updateProfileData,
        signOut,
        refreshProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
