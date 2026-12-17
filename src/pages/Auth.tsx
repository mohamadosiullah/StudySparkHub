import { useState, useEffect } from "react";
import { Helmet } from "react-helmet-async";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useAuth, PENDING_REFERRAL_KEY } from "@/hooks/useAuth";
import { addAdminNotification } from "@/integrations/firebase/db";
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
  Sparkles,
  CheckCircle2,
  BookOpen
} from "lucide-react";
import logo from "@/assets/logo.jpeg";
import { motion, AnimatePresence } from "framer-motion";

const ADMIN_EMAIL = "mdasiullah195@gmail.com";
const SECURITY_ANSWERS = {
  q1: "aashu",
  q2: "sayara bano + meenu",
};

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
  const [mode, setMode] = useState<"login" | "signup" | "forgot" | "admin-forgot">("login");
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
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { toast } = useToast();
  const { signInWithEmail, signUpWithEmail, signInWithGoogle, sendPasswordReset } = useAuth();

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

  // Forgot password
  const [forgotEmail, setForgotEmail] = useState("");
  const [forgotStep, setForgotStep] = useState<"email" | "sent">("email");

  // Admin forgot password
  const [adminForgotStep, setAdminForgotStep] = useState<"security" | "email" | "sent">("security");
  const [secQ1, setSecQ1] = useState("");
  const [secQ2, setSecQ2] = useState("");
  const [attempts, setAttempts] = useState(0);
  const [locked, setLocked] = useState(false);
  const [adminEmailInput, setAdminEmailInput] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      if (mode === "login") {
        await signInWithEmail(email, password);
        toast({ title: "Welcome back!", description: "Successfully logged in to StudySpark." });
        await addAdminNotification({
          type: "login",
          message: `User logged in: ${email}`,
          user_name: email,
        });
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

        await signUpWithEmail(email, password, fullName, {
          phone: phone.trim(),
          grade: grade,
          favorite_subject: chosenSubject,
          referralCode: referralCode.trim() || undefined,
        });

        toast({
          title: "Account Created & Logged In!",
          description: `Welcome ${fullName}! Your student profile and SSID are ready.`,
        });

        await addAdminNotification({
          type: "signup",
          message: `New student account created: ${fullName} (${email}), Phone: ${phone}, Class: ${grade}, Fav Subject: ${chosenSubject}`,
          user_name: fullName || email,
        });

        navigate("/dashboard");
      }
    } catch (error: any) {
      console.error("Auth error:", error);
      let msg = error.message || "An error occurred during authentication.";
      if (error.code === "auth/invalid-credential" || error.code === "auth/wrong-password" || error.code === "auth/user-not-found") {
        msg = "Invalid email or password. Please verify your credentials.";
      } else if (error.code === "auth/email-already-in-use") {
        msg = "An account with this email already exists. Please log in.";
      } else if (error.code === "auth/weak-password") {
        msg = "The password is too weak. Please use at least 6 characters.";
      }
      toast({ variant: "destructive", title: mode === "login" ? "Login Failed" : "Signup Failed", description: msg });
    } finally {
      setLoading(false);
    }
  };

  const handleForgotPassword = async () => {
    if (!forgotEmail.trim()) {
      toast({ variant: "destructive", title: "Please enter your email" });
      return;
    }
    setLoading(true);
    try {
      await sendPasswordReset(forgotEmail);
      toast({ title: "Password reset email sent!", description: "Check your inbox for the reset instructions." });
      setForgotStep("sent");
    } catch (error: any) {
      toast({ variant: "destructive", title: "Error", description: error.message || "Failed to send reset link." });
    } finally {
      setLoading(false);
    }
  };

  const handleAdminSecurityCheck = () => {
    if (locked) {
      toast({ variant: "destructive", title: "Locked!", description: "Too many attempts. Try again in 1 minute." });
      return;
    }
    if (
      secQ1.toLowerCase().trim() === SECURITY_ANSWERS.q1 &&
      secQ2.toLowerCase().trim() === SECURITY_ANSWERS.q2
    ) {
      setAdminForgotStep("email");
      setAttempts(0);
      toast({ title: "Identity Verified", description: "You may now trigger admin password reset." });
    } else {
      const newAttempts = attempts + 1;
      setAttempts(newAttempts);
      if (newAttempts >= 3) {
        setLocked(true);
        setTimeout(() => setLocked(false), 60000);
        toast({ variant: "destructive", title: "Locked!", description: "Too many failed attempts. Try again in 1 minute." });
      } else {
        toast({ variant: "destructive", title: "Incorrect answers", description: `${3 - newAttempts} attempts remaining` });
      }
    }
  };

  const handleAdminResetPassword = async () => {
    if (!adminEmailInput.trim()) {
      toast({ variant: "destructive", title: "Please enter admin email" });
      return;
    }
    if (
      adminEmailInput.toLowerCase().trim() !== ADMIN_EMAIL &&
      adminEmailInput.toLowerCase().trim() !== "mohamadosiullah@gmail.com"
    ) {
      toast({ variant: "destructive", title: "Unauthorized", description: "This email is not recognized as an admin email." });
      return;
    }
    setLoading(true);
    try {
      await sendPasswordReset(adminEmailInput);
      toast({ title: "Admin reset email sent!", description: "Check admin inbox for password reset instructions." });
      setAdminForgotStep("sent");
    } catch (error: any) {
      toast({ variant: "destructive", title: "Error", description: error.message });
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSignIn = async () => {
    try {
      await signInWithGoogle(referralCode.trim() || undefined);
      toast({ title: "Google Sign-In Successful!" });
      navigate("/dashboard");
    } catch (error: any) {
      console.error("Google sign-in error:", error);
      toast({ variant: "destructive", title: "Google Sign-In Failed", description: error.message || "Could not complete sign in." });
    }
  };

  const handleFillAdmin = () => {
    setEmail("mdasiullah195@gmail.com");
    setPassword("Mohamad@786");
    toast({ title: "Admin credentials loaded" });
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
                : mode === "forgot"
                ? "Reset Password"
                : "Admin Password Reset"}
            </h1>
            <p className="text-muted-foreground mt-1.5 text-xs sm:text-sm">
              {mode === "login"
                ? "Log in to access your notes, favorites, and study community"
                : mode === "signup"
                ? "Fill in your details below to register your student profile"
                : "Enter your registered email to receive password reset link"}
            </p>
          </div>

          {/* Quick Admin Fill Helper (Login Only) */}
          {mode === "login" && (
            <motion.div
              initial={{ opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              className="mb-4 flex items-center justify-between p-3 rounded-xl border border-accent/20 bg-accent/5 text-xs text-muted-foreground shadow-xs"
            >
              <span className="flex items-center gap-1.5 font-medium text-foreground">
                <Sparkles className="h-3.5 w-3.5 text-accent" /> Admin Access
              </span>
              <button
                type="button"
                onClick={handleFillAdmin}
                className="text-accent font-semibold hover:underline cursor-pointer"
              >
                Auto-Fill Admin Credentials
              </button>
            </motion.div>
          )}

          {(mode === "login" || mode === "signup") && (
            <motion.form
              layout
              onSubmit={handleSubmit}
              className="space-y-4 rounded-3xl border border-border bg-card p-6 sm:p-8 shadow-xl backdrop-blur-sm"
            >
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
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@email.com"
                    className="h-10 w-full rounded-xl border border-input bg-background pl-9 pr-3 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring shadow-xs"
                  />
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
                      setMode("admin-forgot");
                      setAdminForgotStep("security");
                      setAttempts(0);
                      setLocked(false);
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
                  onClick={() => setMode(mode === "login" ? "signup" : "login")}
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
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-foreground">Registered Email</label>
                    <div className="relative">
                      <Mail className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                      <input
                        type="email"
                        required
                        value={forgotEmail}
                        onChange={(e) => setForgotEmail(e.target.value)}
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
                <div className="text-center py-4">
                  <Mail className="mx-auto h-12 w-12 text-accent mb-3 animate-bounce" />
                  <p className="text-foreground font-bold text-sm">Check your inbox!</p>
                  <p className="text-xs text-muted-foreground mt-1">
                    We sent password reset instructions to <strong>{forgotEmail}</strong>.
                  </p>
                </div>
              )}
              <button
                type="button"
                onClick={() => setMode("login")}
                className="w-full text-center text-xs text-accent font-semibold hover:underline mt-2 cursor-pointer"
              >
                Back to Login
              </button>
            </motion.div>
          )}

          {/* Admin Forgot Password (Security Questions) */}
          {mode === "admin-forgot" && (
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              className="space-y-4 rounded-3xl border border-border bg-card p-6 sm:p-8 shadow-xl"
            >
              <div className="flex items-center gap-2 text-amber-500 font-bold text-xs">
                <ShieldAlert className="h-4 w-4" /> Admin Identity Verification
              </div>

              {adminForgotStep === "security" && (
                <>
                  <p className="text-xs text-muted-foreground">Answer the security questions to verify administrator authority:</p>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-foreground">
                      Security Question 1: What is your nickname?
                    </label>
                    <input
                      type="text"
                      value={secQ1}
                      onChange={(e) => setSecQ1(e.target.value)}
                      placeholder="Answer..."
                      className="h-10 w-full rounded-xl border border-input bg-background px-3 text-xs text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-foreground">
                      Security Question 2: Name of your parent/mentor?
                    </label>
                    <input
                      type="text"
                      value={secQ2}
                      onChange={(e) => setSecQ2(e.target.value)}
                      placeholder="Answer..."
                      className="h-10 w-full rounded-xl border border-input bg-background px-3 text-xs text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                    />
                  </div>
                  <Button
                    onClick={handleAdminSecurityCheck}
                    disabled={locked}
                    className="w-full gradient-spark text-spark-foreground font-semibold border-0 h-10 rounded-xl"
                  >
                    Verify Admin Identity
                  </Button>
                </>
              )}

              {adminForgotStep === "email" && (
                <>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-foreground">Admin Email Address</label>
                    <input
                      type="email"
                      value={adminEmailInput}
                      onChange={(e) => setAdminEmailInput(e.target.value)}
                      placeholder="mdasiullah195@gmail.com"
                      className="h-10 w-full rounded-xl border border-input bg-background px-3 text-xs text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                    />
                  </div>
                  <Button
                    onClick={handleAdminResetPassword}
                    disabled={loading}
                    className="w-full gradient-spark text-spark-foreground font-semibold border-0 h-10 rounded-xl"
                  >
                    {loading ? "Sending..." : "Trigger Admin Password Reset"}
                  </Button>
                </>
              )}

              {adminForgotStep === "sent" && (
                <div className="text-center py-4">
                  <CheckCircle2 className="mx-auto h-12 w-12 text-green-500 mb-2" />
                  <p className="text-foreground font-bold text-sm">Admin Reset Email Sent</p>
                  <p className="text-xs text-muted-foreground mt-1">Please check your admin mailbox for password reset instructions.</p>
                </div>
              )}

              <button
                type="button"
                onClick={() => setMode("login")}
                className="w-full text-center text-xs text-accent font-semibold hover:underline mt-2 cursor-pointer"
              >
                Back to Login
              </button>
            </motion.div>
          )}
        </motion.div>
      </div>
    </>
  );
};

export default Auth;

