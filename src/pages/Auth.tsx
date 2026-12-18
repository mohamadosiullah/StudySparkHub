import { useState, useEffect } from "react";
import { Helmet } from "react-helmet-async";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useAuth, PENDING_REFERRAL_KEY } from "@/hooks/useAuth";
import { ADMIN_EMAILS } from "@/integrations/supabase/client";
import { addAdminNotification, checkProfileExistsByEmail } from "@/integrations/supabase/db";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import {
  Mail,
  Lock,
  User,
  Phone,
  GraduationCap,
  Heart,
  Eye,
  EyeOff,
  KeyRound,
  ShieldAlert,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Info,
} from "lucide-react";
import logo from "@/assets/logo.jpeg";
import { motion } from "framer-motion";

const CLASS_OPTIONS = [
  "Class 11 - Science",
  "Class 11 - Management",
  "Class 11 - Arts/Humanities",
  "Class 12 - Science",
  "Class 12 - Management",
  "Class 12 - Arts/Humanities",
  "Bachelor / College",
  "Class 10 (SEE / Secondary)",
  "Class 9",
  "Other",
];

const SUBJECT_OPTIONS = [
  "Physics",
  "Chemistry",
  "Mathematics",
  "Biology",
  "Computer Science",
  "Accountancy",
  "Economics",
  "English",
  "Nepali",
  "Business Studies",
  "General Science",
  "Social Studies",
];

const Auth = () => {
  const [mode, setMode] = useState<"login" | "signup" | "forgot" | "admin-forgot" | "reset-password">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [grade, setGrade] = useState("Class 11 - Science");
  const [favoriteSubject, setFavoriteSubject] = useState("Physics");
  const [customSubject, setCustomSubject] = useState("");
  const [referralCode, setReferralCode] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  // Legacy email profile lookup & inline reset state (for migrated database users)
  const [profileCheckStatus, setProfileCheckStatus] = useState<"idle" | "checking" | "found" | "not_found">("idle");
  const [checkedEmail, setCheckedEmail] = useState("");
  const [loginFailedForExisting, setLoginFailedForExisting] = useState(false);
  const [inlineResetSending, setInlineResetSending] = useState(false);
  const [inlineResetSentTo, setInlineResetSentTo] = useState<string | null>(null);
  const [inlineResetError, setInlineResetError] = useState<string | null>(null);

  // Forgot password
  const [forgotEmail, setForgotEmail] = useState("");
  const [forgotStep, setForgotStep] = useState<"email" | "sent">("email");
  const [forgotError, setForgotError] = useState<string | null>(null);

  // Admin password reset (email-link verification only; no hardcoded secrets)
  const [adminForgotEmail, setAdminForgotEmail] = useState(ADMIN_EMAILS[0] || "");
  const [adminForgotStep, setAdminForgotStep] = useState<"email" | "sent">("email");
  const [adminForgotError, setAdminForgotError] = useState<string | null>(null);

  // Recovery / Set New Password
  const [newPassword, setNewPassword] = useState("");
  const [confirmNewPassword, setConfirmNewPassword] = useState("");
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [recoveryError, setRecoveryError] = useState<string | null>(null);

  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { toast } = useToast();
  const {
    user,
    loading: authLoading,
    isPasswordRecovery,
    signInWithEmail,
    signUpWithEmail,
    signInWithGoogle,
    sendPasswordReset,
    completePasswordReset,
    clearPasswordRecovery,
  } = useAuth();

  const urlHasRecovery =
    (typeof window !== "undefined" && window.location.hash.includes("type=recovery")) ||
    searchParams.get("type") === "recovery";

  useEffect(() => {
    if (isPasswordRecovery || urlHasRecovery) {
      setMode("reset-password");
    }
  }, [isPasswordRecovery, urlHasRecovery]);

  useEffect(() => {
    if (!authLoading && user && !isPasswordRecovery && !urlHasRecovery) {
      navigate("/dashboard", { replace: true });
    }
  }, [authLoading, user, isPasswordRecovery, urlHasRecovery, navigate]);

  useEffect(() => {
    const refParam = searchParams.get("ref")?.trim();
    if (refParam) {
      setReferralCode(refParam.toUpperCase());
      setMode("signup");
      try {
        window.localStorage.setItem(PENDING_REFERRAL_KEY, refParam.toUpperCase());
      } catch {
        // ignore storage restrictions
      }
    } else {
      try {
        const savedRef = window.localStorage.getItem(PENDING_REFERRAL_KEY);
        if (savedRef) setReferralCode(savedRef);
      } catch {
        // ignore
      }
    }
  }, [searchParams]);

  const checkEmailInDatabase = async (rawEmail: string): Promise<boolean> => {
    const clean = rawEmail.trim().toLowerCase();
    if (!clean || !clean.includes("@") || !clean.includes(".")) {
      setProfileCheckStatus("idle");
      setCheckedEmail("");
      return false;
    }
    if (clean === checkedEmail && (profileCheckStatus === "found" || profileCheckStatus === "not_found")) {
      return profileCheckStatus === "found";
    }
    setProfileCheckStatus("checking");
    const exists = await checkProfileExistsByEmail(clean);
    setCheckedEmail(clean);
    setProfileCheckStatus(exists ? "found" : "not_found");
    return exists;
  };

  const handleSendInlineResetLink = async (targetEmail?: string) => {
    const clean = (targetEmail ?? email).trim().toLowerCase();
    if (!clean || !clean.includes("@")) {
      setInlineResetError("Please enter a valid email address first.");
      return;
    }
    setInlineResetError(null);
    setInlineResetSending(true);
    try {
      await sendPasswordReset(clean);
      setInlineResetSentTo(clean);
      toast({
        title: "Reset Link Sent!",
        description: `Check your email inbox (and Spam/Junk folder) for ${clean}.`,
      });
    } catch (error: unknown) {
      const msg = error instanceof Error ? error.message : "Failed to send password reset link.";
      setInlineResetError(msg);
      toast({ variant: "destructive", title: "Could Not Send Reset Link", description: msg });
    } finally {
      setInlineResetSending(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setInlineResetError(null);
    setLoginFailedForExisting(false);
    setLoading(true);

    try {
      if (mode === "login") {
        const cleanEmail = email.trim().toLowerCase();
        try {
          await signInWithEmail(cleanEmail, password);
        } catch (loginErr: unknown) {
          const errMsg = loginErr instanceof Error ? loginErr.message : "Invalid email or password.";
          if (/invalid email or password|invalid login credentials/i.test(errMsg)) {
            const existsInDb = await checkEmailInDatabase(cleanEmail);
            if (existsInDb) {
              setLoginFailedForExisting(true);
              setAuthError(null);
              toast({
                variant: "destructive",
                title: "Password Reset Required",
                description:
                  "Your profile was found in our database. Please reset your old password first, then log in.",
              });
              return;
            }
          }
          throw loginErr;
        }
        toast({ title: "Welcome back!", description: "Successfully logged in to StudySpark." });
        addAdminNotification({
          type: "login",
          message: `User logged in: ${cleanEmail}`,
          user_name: cleanEmail,
        }).catch(() => {});
        navigate("/");
      } else if (mode === "signup") {
        if (!fullName.trim()) {
          toast({ variant: "destructive", title: "Full name required", description: "Please enter your full name." });
          setLoading(false);
          return;
        }
        if (!phone.trim()) {
          toast({ variant: "destructive", title: "Contact number required", description: "Please provide a valid contact number." });
          setLoading(false);
          return;
        }
        if (password.length < 6) {
          toast({ variant: "destructive", title: "Password too short", description: "Password must be at least 6 characters." });
          setLoading(false);
          return;
        }
        if (password !== confirmPassword) {
          toast({ variant: "destructive", title: "Passwords do not match", description: "Please make sure your passwords match." });
          setLoading(false);
          return;
        }

        const chosenSubject = favoriteSubject === "Other" ? customSubject || "General" : favoriteSubject;

        const hasSession = await signUpWithEmail(email, password, fullName, {
          phone: phone.trim(),
          grade: grade,
          favorite_subject: chosenSubject,
          referralCode: referralCode.trim() || undefined,
        });

        addAdminNotification({
          type: "signup",
          message: `New student account created: ${fullName} (${email.trim().toLowerCase()}), Phone: ${phone}, Class: ${grade}, Fav Subject: ${chosenSubject}`,
          user_name: fullName || email,
        }).catch(() => {});

        if (hasSession) {
          toast({
            title: "Account Created & Logged In!",
            description: `Welcome ${fullName}! Your student profile and SSID are ready.`,
          });
          navigate("/dashboard");
        } else {
          toast({
            title: "Verify Your Email",
            description: `We sent a confirmation link to ${email.trim().toLowerCase()}. Confirm it, then log in.`,
          });
          setMode("login");
        }
      }
    } catch (error: unknown) {
      const rawMessage =
        error instanceof Error ? error.message : "An error occurred during authentication.";
      let msg = rawMessage;
      if (/already registered|already exists/i.test(rawMessage)) {
        msg = "An account with this email already exists. Please log in or use Forgot Password.";
      }
      setAuthError(msg);
      toast({ variant: "destructive", title: mode === "login" ? "Login Failed" : "Signup Failed", description: msg });
    } finally {
      setLoading(false);
    }
  };

  const handleForgotPassword = async () => {
    const clean = forgotEmail.trim().toLowerCase();
    setForgotError(null);
    if (!clean || !clean.includes("@")) {
      setForgotError("Please enter a valid registered email address.");
      toast({ variant: "destructive", title: "Please enter a valid email" });
      return;
    }
    setLoading(true);
    try {
      await sendPasswordReset(clean);
      toast({
        title: "Password reset email sent!",
        description: "Check your inbox (and Spam/Junk folder) for the reset link.",
      });
      setForgotStep("sent");
    } catch (error: unknown) {
      const msg = error instanceof Error ? error.message : "Failed to send reset link.";
      setForgotError(msg);
      toast({ variant: "destructive", title: "Could Not Send Reset Link", description: msg });
    } finally {
      setLoading(false);
    }
  };

  const handleAdminResetPassword = async () => {
    const clean = adminForgotEmail.trim().toLowerCase();
    setAdminForgotError(null);
    if (!clean || !clean.includes("@")) {
      setAdminForgotError("Please enter a valid admin email address.");
      return;
    }
    if (!ADMIN_EMAILS.some((admin) => admin.toLowerCase() === clean)) {
      const msg = "This email is not registered as an administrator email.";
      setAdminForgotError(msg);
      toast({ variant: "destructive", title: "Unauthorized Email", description: msg });
      return;
    }
    setLoading(true);
    try {
      await sendPasswordReset(clean);
      toast({
        title: "Admin Reset Link Sent!",
        description: `Check ${clean} (and Spam/Junk folder) for the password reset link.`,
      });
      setAdminForgotStep("sent");
    } catch (error: unknown) {
      const msg = error instanceof Error ? error.message : "Failed to send admin reset link.";
      setAdminForgotError(msg);
      toast({ variant: "destructive", title: "Could Not Send Admin Reset Link", description: msg });
    } finally {
      setLoading(false);
    }
  };

  const handleCompletePasswordReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setRecoveryError(null);
    if (newPassword.length < 6) {
      setRecoveryError("Password must be at least 6 characters.");
      return;
    }
    if (newPassword !== confirmNewPassword) {
      setRecoveryError("Passwords do not match.");
      return;
    }
    setLoading(true);
    try {
      await completePasswordReset(newPassword);
      setNewPassword("");
      setConfirmNewPassword("");
      toast({
        title: "Password Updated!",
        description: "Your new password is saved. You are now logged in to StudySpark.",
      });
      navigate("/dashboard", { replace: true });
    } catch (error: unknown) {
      const msg = error instanceof Error ? error.message : "Could not update password.";
      setRecoveryError(msg);
      toast({ variant: "destructive", title: "Reset Failed", description: msg });
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setAuthError(null);
    try {
      await signInWithGoogle(referralCode.trim() || undefined);
    } catch (error: unknown) {
      const msg = error instanceof Error ? error.message : "Could not complete sign in.";
      setAuthError(msg);
      toast({ variant: "destructive", title: "Google Sign-In Failed", description: msg });
    }
  };

  return (
    <>
      <Helmet>
        <title>{mode === "login" ? "Log In" : mode === "signup" ? "Create Student Account" : "Reset Password"} | StudySpark</title>
        <meta name="description" content="Access or create your StudySpark student account to download notes, share resources, and discuss exam questions." />
      </Helmet>

      <div className="flex min-h-[calc(100vh-4rem)] items-center justify-center py-10 px-4 sm:px-6 bg-radial from-accent/5 via-background to-background">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, ease: "easeOut" }}
          className={`w-full ${mode === "signup" ? "max-w-lg" : "max-w-md"} transition-all duration-300`}
        >
          {/* Header & Logo */}
          <div className="text-center mb-6">
            <motion.div
              whileHover={{ scale: 1.05, rotate: 2 }}
              transition={{ type: "spring", stiffness: 300 }}
              className="inline-block"
            >
              <img
                src={logo}
                alt="StudySpark"
                className="mx-auto h-16 w-16 rounded-2xl object-cover ring-4 ring-accent/20 shadow-lg mb-3"
              />
            </motion.div>
            <h1 className="font-heading text-2xl sm:text-3xl font-bold text-foreground">
              {mode === "login"
                ? "Welcome Back"
                : mode === "signup"
                ? "Create New Account"
                : mode === "reset-password"
                ? "Set New Password"
                : mode === "admin-forgot"
                ? "Admin Password Reset"
                : "Reset Password"}
            </h1>
            <p className="text-muted-foreground mt-1.5 text-xs sm:text-sm">
              {mode === "login"
                ? "Log in to access your notes, favorites, and study community"
                : mode === "signup"
                ? "Fill in your details below to register your student profile"
                : mode === "reset-password"
                ? "Create a strong new password for your StudySpark account"
                : mode === "admin-forgot"
                ? "Send a secure password reset link to your authorized admin email"
                : "Enter your registered email to receive a password reset link"}
            </p>
          </div>

          {(mode === "login" || mode === "signup") && (
            <motion.form
              layout
              onSubmit={handleSubmit}
              className="space-y-4 rounded-3xl border border-border bg-card p-6 sm:p-8 shadow-xl backdrop-blur-sm"
            >
              {authError && (
                <div className="flex items-start gap-2.5 rounded-xl border border-destructive/30 bg-destructive/10 p-3 text-xs text-destructive">
                  <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                  <div className="space-y-1">
                    <p className="font-medium leading-relaxed">{authError}</p>
                    {mode === "login" && (
                      <button
                        type="button"
                        onClick={() => {
                          setForgotEmail(email.trim());
                          setForgotError(null);
                          setAuthError(null);
                          setMode("forgot");
                          setForgotStep("email");
                        }}
                        className="font-semibold underline hover:opacity-80 cursor-pointer"
                      >
                        Reset password via email
                      </button>
                    )}
                  </div>
                </div>
              )}

              {/* Legacy Database Profile Found -> Prompt to Reset Old Password */}
              {mode === "login" &&
                profileCheckStatus === "found" &&
                checkedEmail === email.trim().toLowerCase() && (
                  <div
                    className={`rounded-xl border p-3.5 text-xs space-y-2 ${
                      inlineResetSentTo === checkedEmail
                        ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                        : loginFailedForExisting
                        ? "border-amber-500/50 bg-amber-500/15 text-amber-900 dark:text-amber-200"
                        : "border-accent/30 bg-accent/10 text-foreground"
                    }`}
                  >
                    <div className="flex items-start gap-2">
                      {inlineResetSentTo === checkedEmail ? (
                        <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5 text-emerald-600 dark:text-emerald-400" />
                      ) : (
                        <Info className="h-4 w-4 shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
                      )}
                      <div className="space-y-1.5 flex-1">
                        {inlineResetSentTo === checkedEmail ? (
                          <>
                            <p className="font-bold">Password reset link sent!</p>
                            <p className="leading-relaxed opacity-90">
                              A reset link has been sent to <strong>{inlineResetSentTo}</strong>. Open your
                              email (check Spam/Junk too), reset your password, and then log in.
                            </p>
                            <button
                              type="button"
                              disabled={inlineResetSending}
                              onClick={() => handleSendInlineResetLink(checkedEmail)}
                              className="font-semibold underline hover:opacity-80 cursor-pointer disabled:opacity-50"
                            >
                              {inlineResetSending ? "Sending..." : "Didn't get it? Send link again"}
                            </button>
                          </>
                        ) : (
                          <>
                            <p className="font-bold">
                              {loginFailedForExisting
                                ? "Old Password Reset Required"
                                : "Existing Profile Found in Our Database"}
                            </p>
                            <p className="leading-relaxed opacity-90">
                              Because our old database was replaced, old passwords were cleared. Please reset
                              your old password first, then log in to your account.
                            </p>
                            <button
                              type="button"
                              disabled={inlineResetSending}
                              onClick={() => handleSendInlineResetLink(checkedEmail)}
                              className="inline-flex items-center gap-1.5 rounded-lg bg-foreground px-3 py-1.5 text-[11px] font-semibold text-background hover:opacity-90 cursor-pointer disabled:opacity-50"
                            >
                              {inlineResetSending ? (
                                <>
                                  <Loader2 className="h-3 w-3 animate-spin" /> Sending reset link...
                                </>
                              ) : (
                                "Click here to send reset link to your email"
                              )}
                            </button>
                          </>
                        )}
                        {inlineResetError && (
                          <p className="text-destructive font-medium pt-0.5">{inlineResetError}</p>
                        )}
                      </div>
                    </div>
                  </div>
                )}
              {/* Sign Up Specific Fields: Full Name, Contact Number, Class, Favorite Subject */}
              {mode === "signup" && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: "auto" }}
                  exit={{ opacity: 0, height: 0 }}
                  className="space-y-3.5"
                >
                  {/* 1. Full Name */}
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-foreground">
                      Full Name <span className="text-destructive">*</span>
                    </label>
                    <div className="relative">
                      <User className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                      <input
                        required
                        type="text"
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        placeholder="e.g. Rahul Sharma"
                        className="h-10 w-full rounded-xl border border-input bg-background pl-9 pr-3 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring shadow-xs"
                      />
                    </div>
                  </div>

                  {/* 2. Contact Number */}
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-foreground">
                      Contact Number <span className="text-destructive">*</span>
                    </label>
                    <div className="relative">
                      <Phone className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                      <input
                        required
                        type="tel"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder="e.g. +977 9800000000 / 9812345678"
                        className="h-10 w-full rounded-xl border border-input bg-background pl-9 pr-3 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring shadow-xs"
                      />
                    </div>
                  </div>

                  {/* 3. Class / Grade Selection */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-foreground">
                        Class / Level <span className="text-destructive">*</span>
                      </label>
                      <div className="relative">
                        <GraduationCap className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground pointer-events-none" />
                        <select
                          value={grade}
                          onChange={(e) => setGrade(e.target.value)}
                          className="h-10 w-full rounded-xl border border-input bg-background pl-9 pr-3 text-xs text-foreground focus:outline-none focus:ring-2 focus:ring-ring shadow-xs cursor-pointer"
                        >
                          {CLASS_OPTIONS.map((c) => (
                            <option key={c} value={c}>
                              {c}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    {/* 4. Favorite Subject */}
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-foreground">
                        Favorite Subject <span className="text-destructive">*</span>
                      </label>
                      <div className="relative">
                        <Heart className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-accent pointer-events-none" />
                        <select
                          value={favoriteSubject}
                          onChange={(e) => setFavoriteSubject(e.target.value)}
                          className="h-10 w-full rounded-xl border border-input bg-background pl-9 pr-3 text-xs text-foreground focus:outline-none focus:ring-2 focus:ring-ring shadow-xs cursor-pointer"
                        >
                          {SUBJECT_OPTIONS.map((s) => (
                            <option key={s} value={s}>
                              {s}
                            </option>
                          ))}
                          <option value="Other">Other (Custom)</option>
                        </select>
                      </div>
                    </div>
                  </div>

                  {favoriteSubject === "Other" && (
                    <motion.div
                      initial={{ opacity: 0, y: -4 }}
                      animate={{ opacity: 1, y: 0 }}
                    >
                      <label className="mb-1 block text-xs font-semibold text-foreground">Custom Subject Name</label>
                      <input
                        type="text"
                        value={customSubject}
                        onChange={(e) => setCustomSubject(e.target.value)}
                        placeholder="Enter your favorite subject..."
                        className="h-10 w-full rounded-xl border border-input bg-background px-3 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                      />
                    </motion.div>
                  )}

                  <div>
                    <label className="mb-1 block text-xs font-semibold text-foreground">
                      Referral Code <span className="text-muted-foreground font-normal">(Optional)</span>
                    </label>
                    <input
                      type="text"
                      value={referralCode}
                      onChange={(e) => setReferralCode(e.target.value.toUpperCase())}
                      placeholder="e.g. SPARK-XXXX"
                      className="h-10 w-full rounded-xl border border-input bg-background px-3 font-mono text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                    />
                  </div>
                </motion.div>
              )}

              {/* Email Address */}
              <div>
                <label className="mb-1 block text-xs font-semibold text-foreground">
                  Email Address <span className="text-destructive">*</span>
                </label>
                <div className="relative">
                  <Mail className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <input
                    required
                    type="email"
                    value={email}
                    onChange={(e) => {
                      const next = e.target.value;
                      setEmail(next);
                      setLoginFailedForExisting(false);
                      setInlineResetError(null);
                      if (next.trim().toLowerCase() !== checkedEmail) {
                        setProfileCheckStatus("idle");
                        setInlineResetSentTo(null);
                      }
                    }}
                    onBlur={() => {
                      if (mode === "login") {
                        checkEmailInDatabase(email);
                      }
                    }}
                    placeholder="you@email.com"
                    className="h-10 w-full rounded-xl border border-input bg-background pl-9 pr-9 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring shadow-xs"
                  />
                  {mode === "login" && profileCheckStatus === "checking" && (
                    <Loader2 className="absolute right-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 animate-spin text-muted-foreground" />
                  )}
                </div>
              </div>

              {/* Password */}
              <div>
                <label className="mb-1 block text-xs font-semibold text-foreground">
                  Password <span className="text-destructive">*</span>
                </label>
                <div className="relative">
                  <Lock className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <input
                    required
                    type={showPassword ? "text" : "password"}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    minLength={6}
                    className="h-10 w-full rounded-xl border border-input bg-background pl-9 pr-10 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring shadow-xs"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
                {mode === "signup" && (
                  <p className="text-[11px] text-muted-foreground mt-1">Must be at least 6 characters.</p>
                )}
              </div>

              {/* Confirm Password (Sign Up Mode) */}
              {mode === "signup" && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: "auto" }}
                >
                  <label className="mb-1 block text-xs font-semibold text-foreground">
                    Confirm Password <span className="text-destructive">*</span>
                  </label>
                  <div className="relative">
                    <Lock className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                    <input
                      required
                      type={showConfirmPassword ? "text" : "password"}
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="••••••••"
                      minLength={6}
                      className="h-10 w-full rounded-xl border border-input bg-background pl-9 pr-10 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring shadow-xs"
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground cursor-pointer"
                    >
                      {showConfirmPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </motion.div>
              )}

              <Button
                type="submit"
                disabled={loading}
                className="w-full gradient-spark text-spark-foreground font-semibold border-0 h-11 rounded-xl shadow-md cursor-pointer transition-all hover:opacity-95"
              >
                {loading ? "Processing..." : mode === "login" ? "Log In to StudySpark" : "Create Student Account"}
              </Button>

              {mode === "login" && (
                <div className="flex justify-between items-center text-xs pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setForgotEmail(email.trim());
                      setForgotError(null);
                      setMode("forgot");
                      setForgotStep("email");
                    }}
                    className="text-accent hover:underline font-semibold cursor-pointer"
                  >
                    Forgot Password?
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const typed = email.trim().toLowerCase();
                      setAdminForgotEmail(
                        ADMIN_EMAILS.some((a) => a.toLowerCase() === typed)
                          ? typed
                          : ADMIN_EMAILS[0] || ""
                      );
                      setAdminForgotError(null);
                      setAdminForgotStep("email");
                      setMode("admin-forgot");
                    }}
                    className="text-muted-foreground hover:text-foreground flex items-center gap-1 cursor-pointer"
                  >
                    <KeyRound className="h-3 w-3" /> Admin Reset
                  </button>
                </div>
              )}

              <div className="relative my-4">
                <div className="absolute inset-0 flex items-center">
                  <span className="w-full border-t border-border" />
                </div>
                <div className="relative flex justify-center text-[11px] uppercase">
                  <span className="bg-card px-2 text-muted-foreground">Or continue with</span>
                </div>
              </div>

              <Button
                type="button"
                variant="outline"
                className="w-full h-10 gap-2 rounded-xl text-xs font-semibold cursor-pointer"
                onClick={handleGoogleSignIn}
              >
                <svg className="h-4 w-4" viewBox="0 0 24 24">
                  <path
                    d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1z"
                    fill="#4285F4"
                  />
                  <path
                    d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                    fill="#34A853"
                  />
                  <path
                    d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                    fill="#FBBC05"
                  />
                  <path
                    d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                    fill="#EA4335"
                  />
                </svg>
                Sign in with Google
              </Button>

              <p className="text-center text-xs text-muted-foreground pt-2">
                {mode === "login" ? "Don't have an account?" : "Already have an account?"}{" "}
                <button
                  type="button"
                  onClick={() => {
                    setAuthError(null);
                    setMode(mode === "login" ? "signup" : "login");
                  }}
                  className="text-accent font-bold hover:underline cursor-pointer"
                >
                  {mode === "login" ? "Sign Up Free" : "Log In"}
                </button>
              </p>
            </motion.form>
          )}

          {/* User Forgot Password */}
          {mode === "forgot" && (
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              className="space-y-4 rounded-3xl border border-border bg-card p-6 sm:p-8 shadow-xl"
            >
              {forgotStep === "email" && (
                <>
                  {forgotError && (
                    <div className="flex items-start gap-2 rounded-xl border border-destructive/30 bg-destructive/10 p-3 text-xs text-destructive">
                      <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                      <p className="leading-relaxed">{forgotError}</p>
                    </div>
                  )}
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-foreground">Registered Email</label>
                    <div className="relative">
                      <Mail className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                      <input
                        type="email"
                        required
                        value={forgotEmail}
                        onChange={(e) => {
                          setForgotEmail(e.target.value);
                          setForgotError(null);
                        }}
                        placeholder="Enter your registered email"
                        className="h-10 w-full rounded-xl border border-input bg-background pl-9 pr-3 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                      />
                    </div>
                  </div>
                  <Button
                    onClick={handleForgotPassword}
                    disabled={loading}
                    className="w-full gradient-spark text-spark-foreground font-semibold border-0 h-10 rounded-xl"
                  >
                    {loading ? "Sending..." : "Send Password Reset Link"}
                  </Button>
                </>
              )}
              {forgotStep === "sent" && (
                <div className="text-center py-3 space-y-2.5">
                  <CheckCircle2 className="mx-auto h-12 w-12 text-emerald-500" />
                  <p className="text-foreground font-bold text-sm">Check your inbox!</p>
                  <p className="text-xs text-muted-foreground leading-relaxed">
                    If an account exists for <strong>{forgotEmail.trim().toLowerCase()}</strong>, we sent a
                    password reset link. Open the link to set a new password, then log in.
                  </p>
                  <p className="text-[11px] text-muted-foreground">
                    Don&apos;t see it? Check your <strong>Spam / Junk</strong> folder and wait 1–2 minutes.
                  </p>
                  <button
                    type="button"
                    disabled={loading}
                    onClick={() => handleForgotPassword()}
                    className="text-xs font-semibold text-accent hover:underline cursor-pointer disabled:opacity-50"
                  >
                    {loading ? "Sending..." : "Resend reset email"}
                  </button>
                  {forgotError && (
                    <p className="text-xs text-destructive font-medium">{forgotError}</p>
                  )}
                </div>
              )}
              <button
                type="button"
                onClick={() => {
                  setForgotError(null);
                  setMode("login");
                }}
                className="w-full text-center text-xs text-accent font-semibold hover:underline mt-2 cursor-pointer"
              >
                Back to Login
              </button>
            </motion.div>
          )}

          {/* Admin Password Reset (email-link verification only) */}
          {mode === "admin-forgot" && (
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              className="space-y-4 rounded-3xl border border-border bg-card p-6 sm:p-8 shadow-xl"
            >
              <div className="flex items-center gap-2 text-amber-600 dark:text-amber-400 font-bold text-xs">
                <ShieldAlert className="h-4 w-4" /> Authorized Admin Password Reset
              </div>

              {adminForgotStep === "email" && (
                <>
                  {adminForgotError && (
                    <div className="flex items-start gap-2 rounded-xl border border-destructive/30 bg-destructive/10 p-3 text-xs text-destructive">
                      <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                      <p className="leading-relaxed">{adminForgotError}</p>
                    </div>
                  )}
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-foreground">
                      Admin Email Address
                    </label>
                    <div className="relative">
                      <Mail className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                      <input
                        type="email"
                        required
                        value={adminForgotEmail}
                        onChange={(e) => {
                          setAdminForgotEmail(e.target.value);
                          setAdminForgotError(null);
                        }}
                        placeholder="mdasiullah195@gmail.com"
                        className="h-10 w-full rounded-xl border border-input bg-background pl-9 pr-3 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                      />
                    </div>
                  </div>
                  <Button
                    onClick={handleAdminResetPassword}
                    disabled={loading}
                    className="w-full gradient-spark text-spark-foreground font-semibold border-0 h-10 rounded-xl"
                  >
                    {loading ? "Sending..." : "Send Admin Reset Link"}
                  </Button>
                </>
              )}

              {adminForgotStep === "sent" && (
                <div className="text-center py-3 space-y-2.5">
                  <CheckCircle2 className="mx-auto h-12 w-12 text-emerald-500" />
                  <p className="text-foreground font-bold text-sm">Admin Reset Link Sent!</p>
                  <p className="text-xs text-muted-foreground leading-relaxed">
                    If <strong>{adminForgotEmail.trim().toLowerCase()}</strong> is registered in
                    Supabase Authentication, a reset link has been sent. Open it to set a new
                    password, then log in.
                  </p>
                  <p className="text-[11px] text-muted-foreground">
                    Don&apos;t see it? Check <strong>Spam / Junk</strong> folder and wait 1–2 minutes.
                  </p>
                  <button
                    type="button"
                    disabled={loading}
                    onClick={() => handleAdminResetPassword()}
                    className="text-xs font-semibold text-accent hover:underline cursor-pointer disabled:opacity-50"
                  >
                    {loading ? "Sending..." : "Resend admin reset email"}
                  </button>
                  {adminForgotError && (
                    <p className="text-xs text-destructive font-medium">{adminForgotError}</p>
                  )}
                </div>
              )}

              <button
                type="button"
                onClick={() => {
                  setAdminForgotError(null);
                  setMode("login");
                }}
                className="w-full text-center text-xs text-accent font-semibold hover:underline mt-2 cursor-pointer"
              >
                Back to Login
              </button>
            </motion.div>
          )}

          {/* Set New Password (after clicking email reset link) */}
          {mode === "reset-password" && (
            <motion.form
              onSubmit={handleCompletePasswordReset}
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              className="space-y-4 rounded-3xl border border-border bg-card p-6 sm:p-8 shadow-xl"
            >
              {authLoading ? (
                <div className="py-6 text-center space-y-2">
                  <Loader2 className="mx-auto h-8 w-8 animate-spin text-accent" />
                  <p className="text-xs text-muted-foreground">Verifying your password reset link...</p>
                </div>
              ) : !user ? (
                <div className="py-4 text-center space-y-3">
                  <AlertCircle className="mx-auto h-10 w-10 text-destructive" />
                  <p className="text-sm font-bold text-foreground">Reset Link Expired or Invalid</p>
                  <p className="text-xs text-muted-foreground leading-relaxed">
                    Please request a fresh password reset email and open the newest link.
                  </p>
                  <Button
                    type="button"
                    onClick={() => {
                      clearPasswordRecovery();
                      setForgotStep("email");
                      setForgotError(null);
                      setMode("forgot");
                    }}
                    className="w-full gradient-spark text-spark-foreground font-semibold border-0 h-10 rounded-xl"
                  >
                    Request New Reset Link
                  </Button>
                </div>
              ) : (
                <>
                  {recoveryError && (
                    <div className="flex items-start gap-2 rounded-xl border border-destructive/30 bg-destructive/10 p-3 text-xs text-destructive">
                      <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                      <p className="leading-relaxed">{recoveryError}</p>
                    </div>
                  )}
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-foreground">
                      New Password <span className="text-destructive">*</span>
                    </label>
                    <div className="relative">
                      <Lock className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                      <input
                        required
                        type={showNewPassword ? "text" : "password"}
                        minLength={6}
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        placeholder="At least 6 characters"
                        className="h-10 w-full rounded-xl border border-input bg-background pl-9 pr-10 text-xs text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                      />
                      <button
                        type="button"
                        onClick={() => setShowNewPassword(!showNewPassword)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground cursor-pointer"
                      >
                        {showNewPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    </div>
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-foreground">
                      Confirm New Password <span className="text-destructive">*</span>
                    </label>
                    <div className="relative">
                      <Lock className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                      <input
                        required
                        type={showNewPassword ? "text" : "password"}
                        minLength={6}
                        value={confirmNewPassword}
                        onChange={(e) => setConfirmNewPassword(e.target.value)}
                        placeholder="Re-enter your new password"
                        className="h-10 w-full rounded-xl border border-input bg-background pl-9 pr-3 text-xs text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                      />
                    </div>
                  </div>
                  <Button
                    type="submit"
                    disabled={loading}
                    className="w-full gradient-spark text-spark-foreground font-semibold border-0 h-11 rounded-xl"
                  >
                    {loading ? "Saving..." : "Save New Password & Log In"}
                  </Button>
                </>
              )}
              <button
                type="button"
                onClick={() => {
                  clearPasswordRecovery();
                  setMode("login");
                }}
                className="w-full text-center text-xs text-accent font-semibold hover:underline mt-2 cursor-pointer"
              >
                Back to Login
              </button>
            </motion.form>
          )}
        </motion.div>
      </div>
    </>
  );
};

export default Auth;

