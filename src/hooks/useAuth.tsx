import { createContext, useContext, useEffect, useState, ReactNode } from "react";
import {
  User as FirebaseUser,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signInWithPopup,
  signOut as firebaseSignOut,
  sendPasswordResetEmail,
  updatePassword,
  updateProfile as firebaseUpdateProfile,
  EmailAuthProvider,
  reauthenticateWithCredential
} from "firebase/auth";
import { auth, googleProvider, ADMIN_EMAILS } from "@/integrations/firebase/config";
import {
  getUserProfile,
  createOrUpdateUserProfile,
  seedInitialDataIfEmpty,
  awardRegistrationPoints,
  processReferralSignup,
} from "@/integrations/firebase/db";
import { autoImportBundledBackupIfNeeded } from "@/integrations/firebase/backupImport";
import type { UserProfile } from "@/integrations/firebase/types";

export const PENDING_REFERRAL_KEY = "studyspark_pending_ref";

interface AuthContextType {
  user: FirebaseUser | null;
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
  const [user, setUser] = useState<FirebaseUser | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [isBlocked, setIsBlocked] = useState(false);
  const [loading, setLoading] = useState(true);

  const syncUser = async (firebaseUser: FirebaseUser | null, explicitReferralCode?: string) => {
    if (!firebaseUser) {
      setUser(null);
      setProfile(null);
      setIsAdmin(false);
      setIsBlocked(false);
      setLoading(false);
      return;
    }

    setUser(firebaseUser);
    const email = (firebaseUser.email || "").toLowerCase();
    const isAdminEmail = ADMIN_EMAILS.some((admin) => admin.toLowerCase() === email);

    try {
      let prof = await getUserProfile(firebaseUser.uid);
      const isNewAccount = !prof;

      if (!prof || !prof.ssid || !prof.referral_code) {
        prof = await createOrUpdateUserProfile(firebaseUser.uid, {
          email: firebaseUser.email || prof?.email || "",
          full_name: prof?.full_name || firebaseUser.displayName || email.split("@")[0] || "Student",
          avatar_url: prof?.avatar_url ?? firebaseUser.photoURL ?? null,
          role: isAdminEmail ? "admin" : (prof?.role || "student"),
          is_blocked: prof?.is_blocked ?? false,
        });
      }

      // Credit one-time welcome points & handle referral attribution if pending
      await awardRegistrationPoints(firebaseUser.uid);

      const storedRef =
        typeof window !== "undefined" ? window.localStorage.getItem(PENDING_REFERRAL_KEY) : null;
      const pendingRef = (explicitReferralCode || storedRef || "").trim();
      if (pendingRef && (isNewAccount || !prof.referred_by)) {
        const applied = await processReferralSignup({
          newUserId: firebaseUser.uid,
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
        autoImportBundledBackupIfNeeded().catch((e) => console.warn("Backup sync check skipped:", e));
      }
    } catch (err) {
      console.error("Error syncing profile:", err);
      setIsAdmin(isAdminEmail);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      await syncUser(currentUser);
    });

    return () => unsubscribe();
  }, []);

  const refreshProfile = async () => {
    if (user) {
      const prof = await getUserProfile(user.uid);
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
    const cred = await signInWithEmailAndPassword(auth, email.trim(), pass);
    await syncUser(cred.user);
  };

  const signUpWithEmail = async (
    email: string,
    pass: string,
    fullName: string,
    extra?: { phone?: string; grade?: string; favorite_subject?: string; referralCode?: string }
  ) => {
    const cred = await createUserWithEmailAndPassword(auth, email.trim(), pass);
    if (fullName && cred.user) {
      await firebaseUpdateProfile(cred.user, { displayName: fullName });
    }
    await createOrUpdateUserProfile(cred.user.uid, {
      email: cred.user.email || email.trim(),
      full_name: fullName || email.split("@")[0],
      role: ADMIN_EMAILS.some((a) => a.toLowerCase() === email.trim().toLowerCase())
        ? "admin"
        : "student",
      is_blocked: false,
      phone: extra?.phone || "",
      grade: extra?.grade || "",
      favorite_subject: extra?.favorite_subject || "",
    });
    await syncUser(cred.user, extra?.referralCode);
  };

  const signInWithGoogle = async (referralCode?: string) => {
    const cred = await signInWithPopup(auth, googleProvider);
    await syncUser(cred.user, referralCode);
  };

  const sendPasswordReset = async (email: string) => {
    await sendPasswordResetEmail(auth, email.trim());
  };

  const updateUserPassword = async (oldPassword: string, newPass: string) => {
    const currentUser = auth.currentUser;
    if (!currentUser) throw new Error("No authenticated user.");
    if (!currentUser.email) {
      throw new Error("Account email is unavailable for password verification.");
    }

    const hasPasswordProvider = currentUser.providerData.some(
      (p) => p.providerId === "password"
    );
    if (!hasPasswordProvider) {
      throw new Error(
        "Your account uses Google Sign-In and does not have a local password. Use Google security settings or Reset Password."
      );
    }

    if (!oldPassword.trim()) {
      throw new Error("Please enter your current (old) password.");
    }

    try {
      const credential = EmailAuthProvider.credential(currentUser.email, oldPassword);
      await reauthenticateWithCredential(currentUser, credential);
    } catch (err: any) {
      const code = err?.code || "";
      if (
        code === "auth/wrong-password" ||
        code === "auth/invalid-credential" ||
        code === "auth/invalid-login-credentials"
      ) {
        throw new Error("Your current (old) password is incorrect.");
      }
      throw new Error(err?.message || "Failed to verify your current password.");
    }

    await updatePassword(currentUser, newPass);
  };

  const updateProfileData = async (data: Partial<UserProfile>) => {
    if (!user) throw new Error("No user logged in.");
    const updated = await createOrUpdateUserProfile(user.uid, data);
    setProfile(updated);
  };

  const signOut = async () => {
    await firebaseSignOut(auth);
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
        refreshProfile
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
