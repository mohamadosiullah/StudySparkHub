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
  updateProfile as firebaseUpdateProfile
} from "firebase/auth";
import { auth, googleProvider, ADMIN_EMAILS } from "@/integrations/firebase/config";
import {
  getUserProfile,
  createOrUpdateUserProfile,
  seedInitialDataIfEmpty
} from "@/integrations/firebase/db";
import { autoImportBundledBackupIfNeeded } from "@/integrations/firebase/backupImport";
import type { UserProfile } from "@/integrations/firebase/types";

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
    extra?: { phone?: string; grade?: string; favorite_subject?: string }
  ) => Promise<void>;
  signInWithGoogle: () => Promise<void>;
  sendPasswordReset: (email: string) => Promise<void>;
  updateUserPassword: (password: string) => Promise<void>;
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

  // Initialize and load user profile from Firestore
  const syncUser = async (firebaseUser: FirebaseUser | null) => {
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
      if (!prof) {
        // Auto-create initial profile
        prof = await createOrUpdateUserProfile(firebaseUser.uid, {
          email: firebaseUser.email || "",
          full_name: firebaseUser.displayName || email.split("@")[0] || "Student",
          avatar_url: firebaseUser.photoURL || null,
          role: isAdminEmail ? "admin" : "student",
          is_blocked: false,
        });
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
      // Fallback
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
        const isAdminEmail = ADMIN_EMAILS.some((admin) => admin.toLowerCase() === (user.email || "").toLowerCase());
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
    extra?: { phone?: string; grade?: string; favorite_subject?: string }
  ) => {
    const cred = await createUserWithEmailAndPassword(auth, email.trim(), pass);
    if (fullName && cred.user) {
      await firebaseUpdateProfile(cred.user, { displayName: fullName });
    }
    await createOrUpdateUserProfile(cred.user.uid, {
      email: cred.user.email || email.trim(),
      full_name: fullName || email.split("@")[0],
      role: ADMIN_EMAILS.includes(email.toLowerCase()) ? "admin" : "student",
      phone: extra?.phone || "",
      grade: extra?.grade || "",
      favorite_subject: extra?.favorite_subject || "",
    });
    await syncUser(cred.user);
  };

  const signInWithGoogle = async () => {
    const cred = await signInWithPopup(auth, googleProvider);
    await syncUser(cred.user);
  };

  const sendPasswordReset = async (email: string) => {
    await sendPasswordResetEmail(auth, email.trim());
  };

  const updateUserPassword = async (newPass: string) => {
    if (!auth.currentUser) throw new Error("No authenticated user.");
    await updatePassword(auth.currentUser, newPass);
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
