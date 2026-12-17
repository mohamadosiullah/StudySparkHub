import { useState, useEffect, useRef } from "react";
import { useAuth } from "@/hooks/useAuth";
import { useNavigate, Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { motion, AnimatePresence } from "framer-motion";
import {
  User,
  Lock,
  Camera,
  FileText,
  Heart,
  AlertTriangle,
  Bell,
  MessageSquare,
  Check,
  X,
  Activity,
  Phone,
  GraduationCap,
  BookOpen,
  Search,
  Home,
  Menu,
  LogOut,
  Upload,
  ExternalLink,
  Sliders,
  Mail,
  KeyRound,
  ShieldCheck,
  Eye,
  EyeOff,
  Download,
  Award,
  Trophy,
  Gift,
  Copy,
  Share2,
  Sparkles,
  CheckCircle2,
  AlertCircle,
  Cloud,
  HardDrive
} from "lucide-react";
import {
  getUserNotes,
  getApprovedNotes,
  getUserFavorites,
  getUserWarnings,
  getChatRequestsForUser,
  updateChatRequestStatus,
  getAllUsers,
  searchApprovedNotes,
  getAllNotices,
  getUserPointTransactions,
  getUserReferrals,
  getSiteSettings,
  recordNoteDownload,
  incrementNoteView
} from "@/integrations/supabase/db";
import logo from "@/assets/logo.jpeg";
import type { NoteItem } from "@/integrations/supabase/domainTypes";
import {
  DashboardOverviewSkeleton,
  DashboardCardsSkeleton,
  DashboardListSkeleton,
  DashboardStatsSkeleton
} from "@/components/DashboardSkeletons";
import { DocumentViewerModal } from "@/components/DocumentViewerModal";
import { StudentFileVault } from "@/components/StudentFileVault";
import { downloadNoteDocument } from "@/utils/fileUtils";
import { uploadImageAsset } from "@/utils/fileStorage";
import { listStudyFiles, formatStorageBytes } from "@/utils/r2Storage";
import {
  generateReferralCode,
  getNoteEffectiveAiStatus,
  normalizePointsConfig,
} from "@/utils/rewards";

type UserTab = "overview" | "notes" | "vault" | "favorites" | "rewards" | "questions" | "warnings" | "chat" | "settings" | "security";

const UserDashboard = () => {
  const { user, profile, updateProfileData, updateUserPassword, signOut, isAdmin } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [activeTab, setActiveTab] = useState<UserTab>("overview");
  const [sidebarOpen, setSidebarOpen] = useState(true); // Desktop sidebar state
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false); // Mobile sidebar drawer state
  const [searchSlideOpen, setSearchSlideOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<NoteItem[]>([]);
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileDropdownOpen, setProfileDropdownOpen] = useState(false);
  const [viewingNote, setViewingNote] = useState<NoteItem | null>(null);

  // Profile & Account Settings State
  const [fullName, setFullName] = useState("");
  const [grade, setGrade] = useState("");
  const [phone, setPhone] = useState("");
  const [bio, setBio] = useState("");
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [avatarFile, setAvatarFile] = useState<File | null>(null);
  const [avatarPreview, setAvatarPreview] = useState<string | null>(null);
  const [oldPassword, setOldPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showOldPassword, setShowOldPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [saving, setSaving] = useState(false);

  const hasPasswordProvider = Boolean(
    user?.app_metadata?.provider === "email" ||
      user?.identities?.some((i) => i.provider === "email")
  );

  const searchInputRef = useRef<HTMLInputElement>(null);
  const notifRef = useRef<HTMLDivElement>(null);
  const profileRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!user) {
      navigate("/auth");
    }
  }, [user, navigate]);

  useEffect(() => {
    if (profile) {
      setFullName(profile.full_name || "");
      setGrade(profile.grade || "");
      setPhone(profile.phone || "");
      setBio(profile.bio || "");
      setAvatarUrl(profile.avatar_url || null);
      setAvatarPreview(profile.avatar_url || null);
    }
  }, [profile]);

  // Click outside to close dropdowns
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setNotifOpen(false);
      }
      if (profileRef.current && !profileRef.current.contains(e.target as Node)) {
        setProfileDropdownOpen(false);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  // Slide Search Focus
  useEffect(() => {
    if (searchSlideOpen) {
      setTimeout(() => searchInputRef.current?.focus(), 150);
    }
  }, [searchSlideOpen]);

  // Search Notes Effect
  useEffect(() => {
    if (!searchQuery.trim()) {
      setSearchResults([]);
      return;
    }
    const timeout = setTimeout(async () => {
      const results = await searchApprovedNotes(searchQuery);
      setSearchResults(results);
    }, 250);
    return () => clearTimeout(timeout);
  }, [searchQuery]);

  // Handle avatar photo selection with live preview
  const handleAvatarSelect = (file: File | null) => {
    setAvatarFile(file);
    if (file) {
      const preview = URL.createObjectURL(file);
      setAvatarPreview(preview);
    }
  };

  // User data queries
  const { data: myNotes = [], isLoading: isLoadingMyNotes } = useQuery({
    queryKey: ["my-notes", user?.id],
    enabled: !!user,
    queryFn: () => (user ? getUserNotes(user.id) : []),
  });

  const { data: allNotes = [], isLoading: isLoadingAllNotes } = useQuery({
    queryKey: ["approved-notes-cache"],
    queryFn: () => getApprovedNotes(),
  });

  const { data: favNoteIds = [], isLoading: isLoadingFavs } = useQuery({
    queryKey: ["my-favorites-profile", user?.id],
    enabled: !!user,
    queryFn: () => (user ? getUserFavorites(user.id) : []),
  });

  const knownNotes = [...myNotes, ...allNotes.filter((n) => !myNotes.some((m) => m.id === n.id))];
  const myFavorites = knownNotes.filter((n) => favNoteIds.includes(n.id));

  const { data: warnings = [], isLoading: isLoadingWarnings } = useQuery({
    queryKey: ["my-warnings", user?.id],
    enabled: !!user,
    queryFn: () => (user ? getUserWarnings(user.id) : []),
  });

  const { data: notices = [], isLoading: isLoadingNotices } = useQuery({
    queryKey: ["site-notices-feed"],
    queryFn: () => getAllNotices(),
  });

  const { data: chatRequests = [], isLoading: isLoadingChatRequests } = useQuery({
    queryKey: ["my-chat-requests", user?.id],
    enabled: !!user,
    queryFn: () => (user ? getChatRequestsForUser(user.id) : []),
  });

  const { data: allUsers = [] } = useQuery({
    queryKey: ["all-users-cache"],
    queryFn: () => getAllUsers(),
  });

  const { data: myPointTransactions = [] } = useQuery({
    queryKey: ["my-point-transactions", user?.id],
    enabled: !!user,
    queryFn: () => (user ? getUserPointTransactions(user.id) : []),
  });

  const { data: myReferrals = [] } = useQuery({
    queryKey: ["my-referrals", user?.id],
    enabled: !!user,
    queryFn: () => (user ? getUserReferrals(user.id) : []),
  });

  const { data: siteSettings } = useQuery({
    queryKey: ["site-settings"],
    queryFn: getSiteSettings,
    staleTime: 60_000,
  });

  const { data: r2VaultSummary } = useQuery({
    queryKey: ["student-r2-summary", user?.id],
    enabled: !!user,
    queryFn: () => listStudyFiles({ scope: "mine", limit: 1 }).catch(() => null),
  });

  const pointsConfig = normalizePointsConfig(siteSettings?.points_config);
  const loggedEarnedPoints = myPointTransactions.reduce(
    (sum, tx) => sum + (Number(tx.points) || 0),
    0
  );
  const approvedMyNotes = myNotes.filter(
    (n) => n.is_approved === true || n.ai_status === "Approved"
  );
  const totalNoteDownloads = approvedMyNotes.reduce(
    (sum, n) => sum + (Number(n.downloads_count || 0) || 0),
    0
  );
  const estimatedBaselinePoints = user
    ? pointsConfig.registration_points +
      approvedMyNotes.length * pointsConfig.note_upload_points +
      totalNoteDownloads * pointsConfig.note_download_points +
      myReferrals.length * pointsConfig.referral_points
    : 0;
  const totalEarnedPoints =
    myPointTransactions.length > 0 ? loggedEarnedPoints : estimatedBaselinePoints;
  const myReferralCode =
    profile?.referral_code ||
    (user ? generateReferralCode(user.id, profile?.full_name) : "");
  const shareOrigin =
    typeof window !== "undefined" && window.location.origin
      ? window.location.origin
      : "https://studyspark.mohamadosiullah.com.np";
  const referralLink = myReferralCode
    ? `${shareOrigin}/auth?ref=${encodeURIComponent(myReferralCode)}`
    : "";

  const handleCopyText = (text: string, label: string) => {
    if (!text) return;
    navigator.clipboard?.writeText(text);
    toast({ title: `${label} copied!`, description: text });
  };

  const getUserName = (userId: string) => {
    const u = allUsers.find((x) => x.user_id === userId || x.id === userId);
    return u?.full_name || u?.email || "Student";
  };

  const pendingRequests = chatRequests.filter(
    (r) => r.receiver_id === user?.id && r.status === "pending"
  );

  const totalNotificationsCount = warnings.length + pendingRequests.length + notices.filter((n) => n.is_active).length;

  const handleAcceptRequest = async (requestId: string, senderId: string) => {
    await updateChatRequestStatus(requestId, "accepted");
    toast({ title: "Chat request accepted!" });
    queryClient.invalidateQueries({ queryKey: ["my-chat-requests"] });
    navigate(`/chat?with=${senderId}`);
  };

  const handleRejectRequest = async (requestId: string) => {
    await updateChatRequestStatus(requestId, "rejected");
    toast({ title: "Chat request declined." });
    queryClient.invalidateQueries({ queryKey: ["my-chat-requests"] });
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setSaving(true);

    try {
      let finalAvatarUrl = avatarUrl;
      if (avatarFile) {
        finalAvatarUrl = await uploadImageAsset(avatarFile, "Avatar");
      }

      await updateProfileData({
        full_name: fullName.trim(),
        grade: grade.trim(),
        phone: phone.trim(),
        bio: bio.trim(),
        avatar_url: finalAvatarUrl,
      });

      if (oldPassword.trim() || newPassword.trim() || confirmPassword.trim()) {
        if (!hasPasswordProvider) {
          toast({
            variant: "destructive",
            title: "Google Account Connected",
            description: "Password changes apply to email/password accounts. Your account uses Google Sign-In.",
          });
          setSaving(false);
          return;
        }
        if (!oldPassword.trim()) {
          toast({ variant: "destructive", title: "Old password required", description: "Enter your current password to verify your identity." });
          setSaving(false);
          return;
        }
        if (newPassword.length < 6) {
          toast({ variant: "destructive", title: "Password too short", description: "New password must be at least 6 characters." });
          setSaving(false);
          return;
        }
        if (newPassword !== confirmPassword) {
          toast({ variant: "destructive", title: "Passwords do not match", description: "Please make sure New Password and Confirm New Password match." });
          setSaving(false);
          return;
        }
        await updateUserPassword(oldPassword, newPassword.trim());
        setOldPassword("");
        setNewPassword("");
        setConfirmPassword("");
        toast({ title: "Password updated successfully!" });
      }

      toast({ title: "Profile settings saved successfully!" });
    } catch (err: any) {
      toast({ variant: "destructive", title: "Update Failed", description: err.message });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="min-h-screen bg-background flex flex-col">
      {/* =========================================================================
          TOP NAVBAR: Left (3-Line Menu Button + Logo + Name + Search)
                      Right (Return to Website + Notification + Circular Profile Picture)
         ========================================================================= */}
      <header className="sticky top-0 z-40 h-16 border-b border-border bg-card/90 backdrop-blur-md px-4 sm:px-6 flex items-center justify-between shadow-xs">
        {/* Left Side: 3-Line Menu, Logo, Name & Slide Search */}
        <div className="flex items-center gap-2 sm:gap-3">
          {/* Three-Line Menu Button (Toggles sidebar on side) */}
          <button
            onClick={() => {
              setSidebarOpen(!sidebarOpen);
              setMobileSidebarOpen(!mobileSidebarOpen);
            }}
            className="p-2 rounded-xl text-foreground hover:bg-secondary border border-border/60 transition-colors cursor-pointer"
            title="Toggle Sidebar Navigation"
          >
            <Menu className="h-5 w-5" />
          </button>

          <Link to="/" className="flex items-center gap-2.5 group">
            <img
              src={logo}
              alt="StudySpark"
              className="h-9 w-9 rounded-full object-cover ring-2 ring-accent/30 transition-transform group-hover:scale-105 shadow-xs"
            />
            <div className="hidden sm:block">
              <span className="font-heading text-lg font-bold text-foreground">
                Study<span className="text-gradient">Spark</span>
              </span>
              <span className="ml-2 inline-flex items-center rounded-md bg-accent/10 px-2 py-0.5 text-[10px] font-bold text-accent">
                Student Dashboard
              </span>
            </div>
          </Link>

          {/* Search Trigger Button (Opens Slide Drawer) */}
          <button
            onClick={() => setSearchSlideOpen(true)}
            className="flex items-center gap-2 ml-1 sm:ml-4 rounded-xl border border-input bg-secondary/60 hover:bg-secondary px-3 py-1.5 text-xs text-muted-foreground transition-all hover:text-foreground shadow-xs cursor-pointer"
            title="Search Notes & Resources"
          >
            <Search className="h-3.5 w-3.5 text-accent" />
            <span className="hidden md:inline">Search notes, chapters...</span>
            <kbd className="hidden lg:inline-block rounded bg-background px-1.5 py-0.5 text-[10px] font-mono text-muted-foreground border border-border">
              /
            </kbd>
          </button>
        </div>

        {/* Right Side: Return to Website, Notification Icon, Circular Profile Picture */}
        <div className="flex items-center gap-2 sm:gap-3">
          {/* Return to Website Button */}
          <Button
            onClick={() => navigate("/")}
            variant="outline"
            size="sm"
            className="h-9 rounded-xl text-xs font-semibold gap-1.5 text-foreground hover:bg-secondary border-border"
            title="Return to Main Website"
          >
            <Home className="h-3.5 w-3.5 text-accent" />
            <span className="hidden sm:inline">Return to Website</span>
          </Button>

          {/* Notification Icon & Dropdown */}
          <div className="relative" ref={notifRef}>
            <button
              onClick={() => setNotifOpen(!notifOpen)}
              className="relative flex h-9 w-9 items-center justify-center rounded-xl border border-border bg-secondary/60 text-foreground hover:bg-secondary transition-colors cursor-pointer"
              title="Notifications & Alerts"
            >
              <Bell className="h-4 w-4 text-foreground" />
              {totalNotificationsCount > 0 && (
                <span className="absolute -top-1 -right-1 flex h-4 w-4 items-center justify-center rounded-full bg-accent text-[9px] font-bold text-accent-foreground animate-pulse">
                  {totalNotificationsCount}
                </span>
              )}
            </button>

            {/* Notification Dropdown Panel */}
            <AnimatePresence>
              {notifOpen && (
                <motion.div
                  initial={{ opacity: 0, y: 8, scale: 0.95 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 8, scale: 0.95 }}
                  className="absolute right-0 mt-2 w-80 sm:w-96 rounded-2xl border border-border bg-card p-4 shadow-2xl z-50 max-h-96 overflow-y-auto"
                >
                  <div className="flex items-center justify-between pb-3 border-b border-border">
                    <h4 className="font-heading font-bold text-sm text-foreground flex items-center gap-2">
                      <Bell className="h-4 w-4 text-accent" /> Notification Center
                    </h4>
                    <span className="text-[11px] font-semibold text-muted-foreground">
                      {totalNotificationsCount} Active
                    </span>
                  </div>

                  <div className="mt-3 space-y-2.5">
                    {/* Warnings */}
                    {warnings.map((w) => (
                      <div key={w.id} className="rounded-xl border border-amber-500/20 bg-amber-500/5 p-3 text-xs">
                        <div className="flex items-center gap-1.5 text-amber-600 font-bold mb-1">
                          <AlertTriangle className="h-3.5 w-3.5" />
                          <span className="uppercase text-[10px]">{w.type}</span>
                          <span className="text-[9px] text-muted-foreground ml-auto">
                            {new Date(w.created_at).toLocaleDateString()}
                          </span>
                        </div>
                        <p className="text-foreground">{w.message}</p>
                      </div>
                    ))}

                    {/* Chat Requests */}
                    {pendingRequests.map((r) => (
                      <div key={r.id} className="rounded-xl border border-accent/20 bg-accent/5 p-3 text-xs flex flex-col gap-2">
                        <div className="flex items-center gap-1.5 text-accent font-bold">
                          <MessageSquare className="h-3.5 w-3.5" /> Study Chat Request
                        </div>
                        <p className="text-foreground">
                          <strong>{getUserName(r.sender_id)}</strong> wants to connect for study discussions.
                        </p>
                        <div className="flex gap-2 justify-end">
                          <Button size="sm" variant="outline" className="h-6 text-[10px]" onClick={() => handleRejectRequest(r.id)}>
                            Decline
                          </Button>
                          <Button size="sm" className="h-6 text-[10px] gradient-spark text-spark-foreground border-0" onClick={() => handleAcceptRequest(r.id, r.sender_id)}>
                            Accept & Chat
                          </Button>
                        </div>
                      </div>
                    ))}

                    {/* Announcements */}
                    {notices.filter((n) => n.is_active).slice(0, 3).map((n) => (
                      <div key={n.id} className="rounded-xl border border-border bg-secondary/30 p-3 text-xs">
                        <p className="font-bold text-foreground text-xs">{n.title}</p>
                        <p className="text-muted-foreground mt-0.5 line-clamp-2">{n.content}</p>
                      </div>
                    ))}

                    {totalNotificationsCount === 0 && (
                      <div className="py-8 text-center text-xs text-muted-foreground">
                        <Check className="h-6 w-6 mx-auto mb-1 text-green-500" />
                        You're all caught up! No new notifications.
                      </div>
                    )}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Profile Picture in Circle on Navbar with Dropdown */}
          <div className="relative" ref={profileRef}>
            <button
              onClick={() => setProfileDropdownOpen(!profileDropdownOpen)}
              className="flex h-10 w-10 items-center justify-center rounded-full ring-2 ring-accent/40 hover:ring-accent bg-secondary/80 overflow-hidden transition-all shadow-xs cursor-pointer"
              title="User Profile & Settings"
            >
              {profile?.avatar_url || avatarPreview ? (
                <img
                  src={avatarPreview || profile?.avatar_url || ""}
                  alt={profile?.full_name || "User Avatar"}
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="font-heading font-bold text-accent text-xs">
                  {profile?.full_name?.charAt(0) || user?.email?.charAt(0)?.toUpperCase() || "S"}
                </div>
              )}
            </button>

            {/* Profile Dropdown Menu */}
            <AnimatePresence>
              {profileDropdownOpen && (
                <motion.div
                  initial={{ opacity: 0, y: 8, scale: 0.95 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 8, scale: 0.95 }}
                  className="absolute right-0 mt-2 w-60 rounded-2xl border border-border bg-card p-2 shadow-2xl z-50"
                >
                  <div className="flex items-center gap-3 p-2.5 border-b border-border mb-1">
                    <div className="h-10 w-10 rounded-full overflow-hidden bg-secondary ring-1 ring-border shrink-0 flex items-center justify-center">
                      {profile?.avatar_url || avatarPreview ? (
                        <img src={avatarPreview || profile?.avatar_url || ""} alt="" className="h-full w-full object-cover" />
                      ) : (
                        <span className="font-bold text-accent text-xs">
                          {profile?.full_name?.charAt(0) || "U"}
                        </span>
                      )}
                    </div>
                    <div className="truncate">
                      <p className="font-heading font-bold text-foreground text-xs truncate">
                        {profile?.full_name || "Student"}
                      </p>
                      <p className="text-[11px] text-muted-foreground truncate">{user?.email}</p>
                    </div>
                  </div>

                  <button
                    onClick={() => {
                      setActiveTab("settings");
                      setProfileDropdownOpen(false);
                    }}
                    className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-foreground hover:bg-secondary transition-colors"
                  >
                    <Sliders className="h-3.5 w-3.5 text-accent" /> Profile & Account Settings
                  </button>

                  <button
                    onClick={() => {
                      setActiveTab("notes");
                      setProfileDropdownOpen(false);
                    }}
                    className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-foreground hover:bg-secondary transition-colors"
                  >
                    <FileText className="h-3.5 w-3.5 text-accent" /> My Uploaded Notes
                  </button>

                  {isAdmin && (
                    <button
                      onClick={() => {
                        navigate("/admin");
                        setProfileDropdownOpen(false);
                      }}
                      className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-bold text-accent hover:bg-accent/10 transition-colors"
                    >
                      👑 Switch to Admin Portal
                    </button>
                  )}

                  <div className="my-1 border-t border-border" />

                  <button
                    onClick={async () => {
                      setProfileDropdownOpen(false);
                      await signOut();
                      navigate("/");
                    }}
                    className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-destructive hover:bg-destructive/10 transition-colors"
                  >
                    <LogOut className="h-3.5 w-3.5" /> Sign Out
                  </button>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </header>

      {/* =========================================================================
          SLIDE-OUT SEARCH DRAWER
         ========================================================================= */}
      <AnimatePresence>
        {searchSlideOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setSearchSlideOpen(false)}
              className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs"
            />
            <motion.div
              initial={{ x: "-100%" }}
              animate={{ x: 0 }}
              exit={{ x: "-100%" }}
              transition={{ type: "spring", damping: 25, stiffness: 200 }}
              className="fixed inset-y-0 left-0 z-50 w-full sm:w-[420px] bg-card border-r border-border shadow-2xl p-6 flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between pb-4 border-b border-border">
                  <div className="flex items-center gap-2">
                    <Search className="h-5 w-5 text-accent" />
                    <h3 className="font-heading font-bold text-base text-foreground">Search Study Resources</h3>
                  </div>
                  <button
                    onClick={() => setSearchSlideOpen(false)}
                    className="p-1 rounded-lg text-muted-foreground hover:bg-secondary hover:text-foreground cursor-pointer"
                  >
                    <X className="h-5 w-5" />
                  </button>
                </div>

                <div className="mt-4 relative">
                  <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <input
                    ref={searchInputRef}
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search by topic, chapter, subject, or title..."
                    className="h-11 w-full rounded-xl border border-input bg-background pl-9 pr-4 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring shadow-xs"
                  />
                </div>

                <div className="mt-4 overflow-y-auto max-h-[calc(100vh-220px)] space-y-2">
                  {searchResults.map((note) => (
                    <div
                      key={note.id}
                      onClick={() => {
                        setSearchSlideOpen(false);
                        navigate(`/subjects/${encodeURIComponent(note.subject.toLowerCase())}`);
                      }}
                      className="p-3 rounded-xl border border-border bg-secondary/30 hover:bg-secondary hover:border-accent/30 cursor-pointer transition-all"
                    >
                      <div className="flex items-center justify-between mb-1">
                        <span className="rounded-md bg-accent/10 px-2 py-0.5 text-[10px] font-bold text-accent">
                          {note.subject}
                        </span>
                        <span className="text-[10px] text-muted-foreground">{note.chapter}</span>
                      </div>
                      <h4 className="font-heading font-bold text-xs text-foreground">{note.title}</h4>
                      {note.description && (
                        <p className="text-[11px] text-muted-foreground mt-0.5 line-clamp-1">{note.description}</p>
                      )}
                    </div>
                  ))}

                  {searchQuery && searchResults.length === 0 && (
                    <div className="py-12 text-center text-xs text-muted-foreground">
                      No matching notes found for "{searchQuery}".
                    </div>
                  )}

                  {!searchQuery && (
                    <div className="py-8 text-center text-xs text-muted-foreground space-y-2">
                      <BookOpen className="h-8 w-8 mx-auto text-accent opacity-40" />
                      <p>Type keywords to search across all uploaded handwritten & verified notes.</p>
                    </div>
                  )}
                </div>
              </div>

              <div className="pt-4 border-t border-border text-center">
                <Button
                  size="sm"
                  variant="outline"
                  className="w-full text-xs"
                  onClick={() => {
                    setSearchSlideOpen(false);
                    navigate("/important-questions");
                  }}
                >
                  Browse All Important Questions Store
                </Button>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* =========================================================================
          MAIN DASHBOARD BODY: Left Sidebar + Content Area
         ========================================================================= */}
      <div className="flex-1 flex overflow-hidden relative">
        {/* Mobile Sidebar Overlay Backdrop */}
        <AnimatePresence>
          {mobileSidebarOpen && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setMobileSidebarOpen(false)}
              className="fixed inset-0 z-30 bg-black/40 backdrop-blur-xs md:hidden"
            />
          )}
        </AnimatePresence>

        {/* Left Sidebar (Collapsible on Desktop + Slide Drawer on Mobile) */}
        <aside
          className={`
            fixed inset-y-0 left-0 z-50
            h-screen max-h-screen w-72 max-w-[85vw] bg-card border-r border-border p-4
            flex flex-col justify-between overflow-y-auto pt-4 pb-8 shadow-2xl transition-all duration-300 ease-in-out
            ${mobileSidebarOpen ? "translate-x-0" : "-translate-x-full"}
            md:static md:h-[calc(100vh-64px)] md:translate-x-0 md:shadow-none md:pb-4
            ${sidebarOpen ? "md:w-64" : "md:w-20"}
          `}
        >
          <div>
            {/* Sidebar Header with Close on Mobile */}
            <div className="flex items-center justify-between px-3 py-2 mb-3 rounded-xl bg-secondary/40 border border-border/50">
              <p className={`text-[11px] font-bold text-muted-foreground uppercase tracking-wider ${!sidebarOpen ? "md:hidden" : "inline-flex"}`}>
                Navigation Menu
              </p>
              <button
                onClick={() => setMobileSidebarOpen(false)}
                className="md:hidden p-1 rounded-lg text-muted-foreground hover:bg-secondary hover:text-foreground cursor-pointer"
                title="Close Menu"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <nav className="space-y-1 text-xs">
              <button
                onClick={() => {
                  setActiveTab("overview");
                  setMobileSidebarOpen(false);
                }}
                className={`flex w-full items-center ${sidebarOpen ? "justify-start px-3" : "md:justify-center md:px-2"} gap-3 rounded-xl py-2.5 font-semibold transition-all cursor-pointer ${
                  activeTab === "overview"
                    ? "gradient-spark text-spark-foreground shadow-xs"
                    : "text-muted-foreground hover:bg-secondary hover:text-foreground"
                }`}
                title="Overview Dashboard"
              >
                <Activity className="h-4 w-4 shrink-0" />
                <span className={`${!sidebarOpen ? "md:hidden" : "inline"}`}>Overview Dashboard</span>
              </button>

              <button
                onClick={() => {
                  setActiveTab("notes");
                  setMobileSidebarOpen(false);
                }}
                className={`flex w-full items-center ${sidebarOpen ? "justify-between px-3" : "md:justify-center md:px-2"} rounded-xl py-2.5 font-semibold transition-all cursor-pointer ${
                  activeTab === "notes"
                    ? "gradient-spark text-spark-foreground shadow-xs"
                    : "text-muted-foreground hover:bg-secondary hover:text-foreground"
                }`}
                title="My Uploaded Notes"
              >
                <div className="flex items-center gap-3">
                  <FileText className="h-4 w-4 shrink-0" />
                  <span className={`${!sidebarOpen ? "md:hidden" : "inline"}`}>My Uploaded Notes</span>
                </div>
                <span className={`px-1.5 py-0.5 rounded-full bg-background/20 text-[10px] font-bold ${!sidebarOpen ? "md:hidden" : "inline-block"}`}>
                  {myNotes.length}
                </span>
              </button>

              <button
                onClick={() => {
                  setActiveTab("vault");
                  setMobileSidebarOpen(false);
                }}
                className={`flex w-full items-center ${sidebarOpen ? "justify-between px-3" : "md:justify-center md:px-2"} rounded-xl py-2.5 font-semibold transition-all cursor-pointer ${
                  activeTab === "vault"
                    ? "gradient-spark text-spark-foreground shadow-xs"
                    : "text-muted-foreground hover:bg-secondary hover:text-foreground"
                }`}
                title="Study Files Vault (R2)"
              >
                <div className="flex items-center gap-3">
                  <Cloud className="h-4 w-4 shrink-0" />
                  <span className={`${!sidebarOpen ? "md:hidden" : "inline"}`}>Study Files Vault</span>
                </div>
                {r2VaultSummary && (
                  <span className={`px-1.5 py-0.5 rounded-full bg-background/20 text-[10px] font-bold tabular-nums ${!sidebarOpen ? "md:hidden" : "inline-block"}`}>
                    {r2VaultSummary.total}
                  </span>
                )}
              </button>

              <button
                onClick={() => {
                  setActiveTab("favorites");
                  setMobileSidebarOpen(false);
                }}
                className={`flex w-full items-center ${sidebarOpen ? "justify-between px-3" : "md:justify-center md:px-2"} rounded-xl py-2.5 font-semibold transition-all cursor-pointer ${
                  activeTab === "favorites"
                    ? "gradient-spark text-spark-foreground shadow-xs"
                    : "text-muted-foreground hover:bg-secondary hover:text-foreground"
                }`}
                title="Saved Favorites"
              >
                <div className="flex items-center gap-3">
                  <Heart className="h-4 w-4 shrink-0" />
                  <span className={`${!sidebarOpen ? "md:hidden" : "inline"}`}>Saved Favorites</span>
                </div>
                <span className={`px-1.5 py-0.5 rounded-full bg-background/20 text-[10px] font-bold ${!sidebarOpen ? "md:hidden" : "inline-block"}`}>
                  {myFavorites.length}
                </span>
              </button>

              <button
                onClick={() => {
                  setActiveTab("rewards");
                  setMobileSidebarOpen(false);
                }}
                className={`flex w-full items-center ${sidebarOpen ? "justify-between px-3" : "md:justify-center md:px-2"} rounded-xl py-2.5 font-semibold transition-all cursor-pointer ${
                  activeTab === "rewards"
                    ? "gradient-spark text-spark-foreground shadow-xs"
                    : "text-muted-foreground hover:bg-secondary hover:text-foreground"
                }`}
                title="Rewards, Points & Referrals"
              >
                <div className="flex items-center gap-3">
                  <Trophy className="h-4 w-4 shrink-0" />
                  <span className={`${!sidebarOpen ? "md:hidden" : "inline"}`}>Rewards & Referrals</span>
                </div>
                <span className={`px-1.5 py-0.5 rounded-full bg-background/20 text-[10px] font-bold tabular-nums ${!sidebarOpen ? "md:hidden" : "inline-block"}`}>
                  {totalEarnedPoints}
                </span>
              </button>

              <button
                onClick={() => {
                  navigate("/important-questions");
                  setMobileSidebarOpen(false);
                }}
                className={`flex w-full items-center ${sidebarOpen ? "justify-between px-3" : "md:justify-center md:px-2"} rounded-xl py-2.5 font-semibold text-muted-foreground hover:bg-secondary hover:text-foreground transition-all cursor-pointer`}
                title="Important Questions Store"
              >
                <div className="flex items-center gap-3">
                  <BookOpen className="h-4 w-4 shrink-0" />
                  <span className={`${!sidebarOpen ? "md:hidden" : "inline"}`}>Questions Store</span>
                </div>
                <ExternalLink className={`h-3 w-3 opacity-50 ${!sidebarOpen ? "md:hidden" : "inline"}`} />
              </button>

              <button
                onClick={() => {
                  setActiveTab("warnings");
                  setMobileSidebarOpen(false);
                }}
                className={`flex w-full items-center ${sidebarOpen ? "justify-between px-3" : "md:justify-center md:px-2"} rounded-xl py-2.5 font-semibold transition-all cursor-pointer ${
                  activeTab === "warnings"
                    ? "gradient-spark text-spark-foreground shadow-xs"
                    : "text-muted-foreground hover:bg-secondary hover:text-foreground"
                }`}
                title="Notices & Warnings"
              >
                <div className="flex items-center gap-3">
                  <AlertTriangle className="h-4 w-4 shrink-0" />
                  <span className={`${!sidebarOpen ? "md:hidden" : "inline"}`}>Notices & Warnings</span>
                </div>
                {warnings.length > 0 && (
                  <span className={`px-1.5 py-0.5 rounded-full bg-amber-500/20 text-amber-600 text-[10px] font-bold ${!sidebarOpen ? "md:hidden" : "inline-block"}`}>
                    {warnings.length}
                  </span>
                )}
              </button>

              <button
                onClick={() => {
                  navigate("/chat");
                  setMobileSidebarOpen(false);
                }}
                className={`flex w-full items-center ${sidebarOpen ? "justify-between px-3" : "md:justify-center md:px-2"} rounded-xl py-2.5 font-semibold text-muted-foreground hover:bg-secondary hover:text-foreground transition-all cursor-pointer`}
                title="Peer & Admin Chat"
              >
                <div className="flex items-center gap-3">
                  <MessageSquare className="h-4 w-4 shrink-0" />
                  <span className={`${!sidebarOpen ? "md:hidden" : "inline"}`}>Peer & Admin Chat</span>
                </div>
                {pendingRequests.length > 0 && (
                  <span className={`px-1.5 py-0.5 rounded-full bg-accent text-accent-foreground text-[10px] font-bold ${!sidebarOpen ? "md:hidden" : "inline-block"}`}>
                    {pendingRequests.length}
                  </span>
                )}
              </button>

              <button
                onClick={() => {
                  setActiveTab("settings");
                  setMobileSidebarOpen(false);
                }}
                className={`flex w-full items-center ${sidebarOpen ? "justify-start px-3" : "md:justify-center md:px-2"} gap-3 rounded-xl py-2.5 font-semibold transition-all cursor-pointer ${
                  activeTab === "settings"
                    ? "gradient-spark text-spark-foreground shadow-xs"
                    : "text-muted-foreground hover:bg-secondary hover:text-foreground"
                }`}
                title="Profile & Account Settings"
              >
                <Sliders className="h-4 w-4 shrink-0" />
                <span className={`${!sidebarOpen ? "md:hidden" : "inline"}`}>Profile & Settings</span>
              </button>
            </nav>
          </div>

          {/* Sidebar Footer */}
          <div className="pt-4 border-t border-border space-y-2">
            <Button
              onClick={() => navigate("/upload-notes")}
              className={`w-full gradient-spark text-spark-foreground border-0 text-xs font-semibold h-10 gap-1.5 rounded-xl ${
                !sidebarOpen ? "md:hidden" : "flex"
              }`}
            >
              <Upload className="h-3.5 w-3.5" /> Upload New Note
            </Button>
            <div className={`text-[11px] text-muted-foreground px-2 ${!sidebarOpen ? "md:hidden" : "block"}`}>
              User: <strong className="text-foreground truncate block">{user?.email}</strong>
            </div>
          </div>
        </aside>

        {/* Content Area */}
        <main className="flex-1 p-4 sm:p-6 md:p-8 overflow-y-auto max-h-[calc(100vh-64px)]">
          <AnimatePresence mode="wait">
            <motion.div
              key={activeTab}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.22, ease: "easeOut" }}
            >
              {/* Section 1: Overview */}
              {activeTab === "overview" && (
                isLoadingMyNotes || isLoadingFavs || isLoadingNotices ? (
                  <DashboardOverviewSkeleton />
                ) : (
                  <div className="space-y-6">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-border pb-4">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <h1 className="font-heading text-2xl font-bold text-foreground">
                            Welcome back, {profile?.full_name || user?.email?.split("@")[0] || "Student"}!
                          </h1>
                          {profile?.ssid && (
                            <span className="inline-flex items-center gap-1 rounded-lg bg-accent/10 border border-accent/20 px-2.5 py-0.5 text-xs font-mono font-bold text-accent tabular-nums">
                              {profile.ssid}
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-muted-foreground mt-0.5">
                          Track your study library, reward points, referrals, and account standing.
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <Button
                          variant="outline"
                          onClick={() => navigate("/leaderboard")}
                          className="text-xs h-9 gap-1.5 rounded-xl"
                        >
                          <Trophy className="h-3.5 w-3.5 text-amber-500" /> Leaderboard
                        </Button>
                        <Button
                          onClick={() => navigate("/upload-notes")}
                          className="gradient-spark text-spark-foreground border-0 text-xs h-9 gap-1.5 rounded-xl shadow-xs"
                        >
                          <Upload className="h-3.5 w-3.5" /> Upload Notes
                        </Button>
                      </div>
                    </div>

                    {/* Stats Cards */}
                    <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                      <div className="rounded-2xl border border-border bg-card p-5 shadow-xs">
                        <p className="text-xs font-semibold text-muted-foreground">Reward Points</p>
                        <p className="font-heading text-3xl font-bold text-accent mt-1 tabular-nums">{totalEarnedPoints}</p>
                        <button
                          type="button"
                          onClick={() => setActiveTab("rewards")}
                          className="text-[11px] text-accent font-semibold hover:underline mt-2 cursor-pointer"
                        >
                          {myReferrals.length} referrals • View ledger →
                        </button>
                      </div>
                      <div className="rounded-2xl border border-border bg-card p-5 shadow-xs">
                        <p className="text-xs font-semibold text-muted-foreground">Uploaded Notes</p>
                        <p className="font-heading text-3xl font-bold text-foreground mt-1 tabular-nums">{myNotes.length}</p>
                        <p className="text-[11px] text-muted-foreground mt-2">
                          {myNotes.filter((n) => n.is_approved).length} approved live
                        </p>
                      </div>
                      <div className="rounded-2xl border border-border bg-card p-5 shadow-xs">
                        <p className="text-xs font-semibold text-muted-foreground">Saved Favorites</p>
                        <p className="font-heading text-3xl font-bold text-foreground mt-1 tabular-nums">{myFavorites.length}</p>
                        <p className="text-[11px] text-green-600 mt-2">Personal study library</p>
                      </div>
                      <div className="rounded-2xl border border-border bg-card p-5 shadow-xs">
                        <p className="text-xs font-semibold text-muted-foreground">R2 Storage Vault</p>
                        <p className="font-heading text-2xl font-bold text-foreground mt-1.5 tabular-nums">
                          {r2VaultSummary?.quota
                            ? formatStorageBytes(r2VaultSummary.quota.usedBytes)
                            : "0 B"}
                        </p>
                        <button
                          type="button"
                          onClick={() => setActiveTab("vault")}
                          className="text-[11px] text-accent font-semibold hover:underline mt-2 cursor-pointer"
                        >
                          {r2VaultSummary?.quota
                            ? `of ${formatStorageBytes(r2VaultSummary.quota.quotaBytes)} • Open Vault →`
                            : "Open Study Files Vault →"}
                        </button>
                      </div>
                    </div>

                    {/* Quick overview grid */}
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                      {/* Recent notes */}
                      <div className="rounded-2xl border border-border bg-card p-6 shadow-xs">
                        <div className="flex items-center justify-between mb-4">
                          <h3 className="font-heading font-bold text-foreground text-sm">My Recent Uploads</h3>
                          <button onClick={() => setActiveTab("notes")} className="text-xs text-accent font-semibold hover:underline cursor-pointer">
                            View all ({myNotes.length})
                          </button>
                        </div>
                        {myNotes.length === 0 ? (
                          <div className="text-center py-8 text-xs text-muted-foreground">
                            <FileText className="h-8 w-8 mx-auto mb-2 opacity-40" />
                            You haven't uploaded any notes yet. Share your study material!
                          </div>
                        ) : (
                          <div className="space-y-3">
                            {myNotes.slice(0, 3).map((n) => {
                              const status = getNoteEffectiveAiStatus(n);
                              const badgeClass =
                                status === "Approved"
                                  ? "bg-green-500/10 text-green-600"
                                  : status === "Rejected" || status === "Duplicate Detected"
                                  ? "bg-destructive/10 text-destructive"
                                  : "bg-amber-500/10 text-amber-600";
                              return (
                                <div key={n.id} className="p-3 rounded-xl bg-secondary/40 text-xs flex items-center justify-between gap-2">
                                  <div className="min-w-0">
                                    <p className="font-bold text-foreground truncate">{n.title}</p>
                                    <p className="text-muted-foreground truncate">{n.subject} • {n.chapter}</p>
                                  </div>
                                  <span className={`shrink-0 text-[10px] font-bold px-2 py-0.5 rounded-full ${badgeClass}`}>
                                    {status}
                                  </span>
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>

                      {/* Profile Overview Card */}
                      <div className="rounded-2xl border border-border bg-card p-6 shadow-xs flex flex-col justify-between">
                        <div>
                          <div className="flex items-center gap-4 mb-4">
                            <div className="h-14 w-14 rounded-full overflow-hidden bg-secondary ring-2 ring-accent/40 flex items-center justify-center shrink-0">
                              {profile?.avatar_url || avatarPreview ? (
                                <img src={avatarPreview || profile?.avatar_url || ""} alt="" className="h-full w-full object-cover" />
                              ) : (
                                <span className="font-heading font-bold text-accent text-xl">
                                  {profile?.full_name?.charAt(0) || "U"}
                                </span>
                              )}
                            </div>
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-2">
                                <h3 className="font-heading font-bold text-foreground text-base truncate">{profile?.full_name || "Student"}</h3>
                                {profile?.ssid && (
                                  <span className="rounded-md bg-secondary border border-border px-2 py-0.5 text-[10px] font-mono font-bold text-foreground tabular-nums">
                                    {profile.ssid}
                                  </span>
                                )}
                              </div>
                              <p className="text-xs text-muted-foreground truncate">{user?.email}</p>
                              <p className="text-xs text-accent font-semibold mt-0.5">{profile?.grade || "Class 11 Science"}</p>
                            </div>
                          </div>
                          {profile?.bio && (
                            <p className="text-xs text-muted-foreground bg-secondary/30 p-3 rounded-xl leading-relaxed">
                              "{profile.bio}"
                            </p>
                          )}
                        </div>
                        <div className="pt-4 mt-4 border-t border-border flex flex-wrap gap-2">
                          <Button
                            size="sm"
                            variant="outline"
                            className="flex-1 text-xs rounded-xl"
                            onClick={() => setActiveTab("settings")}
                          >
                            <Sliders className="h-3.5 w-3.5 mr-1.5 text-accent" /> Edit Profile & Password
                          </Button>
                          <Button
                            size="sm"
                            className="flex-1 text-xs rounded-xl gradient-spark text-spark-foreground border-0"
                            onClick={() => setActiveTab("rewards")}
                          >
                            <Gift className="h-3.5 w-3.5 mr-1.5" /> Invite & Earn +{pointsConfig.referral_points} pts
                          </Button>
                        </div>
                      </div>
                    </div>
                  </div>
                )
              )}

              {/* Section 2: Uploaded Notes */}
              {activeTab === "notes" && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between border-b border-border pb-3">
                    <div>
                      <h2 className="font-heading text-lg font-bold text-foreground">My Uploaded Notes ({myNotes.length})</h2>
                      <p className="text-xs text-muted-foreground">Manage and track approval status of your study contributions.</p>
                    </div>
                    <Button onClick={() => navigate("/upload-notes")} className="gradient-spark text-spark-foreground border-0 text-xs gap-1.5 h-8 rounded-xl">
                      <Upload className="h-3.5 w-3.5" /> Upload Note
                    </Button>
                  </div>

                  {isLoadingMyNotes ? (
                    <DashboardCardsSkeleton count={6} />
                  ) : myNotes.length === 0 ? (
                    <div className="rounded-2xl border border-dashed border-border bg-card/50 p-12 text-center">
                      <FileText className="mx-auto mb-3 h-10 w-10 text-muted-foreground opacity-50" />
                      <p className="font-bold text-foreground text-sm">No notes uploaded yet</p>
                      <p className="text-xs text-muted-foreground mt-1 mb-4">Upload handwritten notes or PDF guides to help fellow students.</p>
                      <Button onClick={() => navigate("/upload-notes")} className="gradient-spark text-spark-foreground border-0 text-xs rounded-xl">
                        Upload Your First Note
                      </Button>
                    </div>
                  ) : (
                    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                      {myNotes.map((note) => {
                        const aiStatus = getNoteEffectiveAiStatus(note);
                        const statusStyles =
                          aiStatus === "Approved"
                            ? "bg-green-500/10 text-green-600"
                            : aiStatus === "Rejected" || aiStatus === "Duplicate Detected"
                            ? "bg-destructive/10 text-destructive"
                            : "bg-amber-500/10 text-amber-600";

                        return (
                          <div key={note.id} className="rounded-2xl border border-border bg-card p-5 shadow-xs flex flex-col justify-between">
                            <div>
                              <div className="flex items-center justify-between gap-2 mb-2">
                                <div className="flex items-center gap-1.5 flex-wrap">
                                  <span className="rounded-md bg-accent/10 px-2 py-0.5 text-xs font-semibold text-accent">{note.subject}</span>
                                  {note.class_level && (
                                    <span className="rounded-md bg-primary/10 text-primary border border-primary/20 px-2 py-0.5 text-[10px] font-semibold">{note.class_level}</span>
                                  )}
                                </div>
                                <span className={`shrink-0 text-[10px] font-bold px-2 py-0.5 rounded-full ${statusStyles}`}>
                                  {aiStatus}
                                </span>
                              </div>
                              <h4 className="font-heading font-bold text-foreground text-sm line-clamp-2">{note.title}</h4>
                              <p className="text-xs text-muted-foreground mt-1">{note.chapter}</p>
                              {note.ai_review_reason && (aiStatus === "Rejected" || aiStatus === "Duplicate Detected") && (
                                <p className="mt-2 rounded-lg border border-destructive/20 bg-destructive/5 p-2 text-[11px] text-destructive">
                                  {note.ai_review_reason}
                                </p>
                              )}
                            </div>
                            {note.file_url && (
                              <div className="mt-4 pt-3 border-t border-border flex items-center gap-2">
                                <Button
                                  size="sm"
                                  variant="outline"
                                  className="flex-1 text-xs h-8 rounded-xl cursor-pointer hover:bg-secondary gap-1"
                                  onClick={() => {
                                    setViewingNote(note);
                                    incrementNoteView(note.id);
                                  }}
                                >
                                  <Eye className="h-3.5 w-3.5 text-accent" /> View PDF
                                </Button>
                                <Button
                                  size="sm"
                                  variant="secondary"
                                  className="h-8 px-2.5 rounded-xl text-xs cursor-pointer text-primary"
                                  onClick={() => {
                                    downloadNoteDocument(note.file_url!, note.file_name || `${note.title}.pdf`);
                                    recordNoteDownload(note, user?.id);
                                    toast({ title: "Downloading file...", description: `${note.title}` });
                                  }}
                                  title="Download note document"
                                >
                                  <Download className="h-3.5 w-3.5" />
                                </Button>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {/* Section 2B: Study Files Vault (Cloudflare R2) */}
              {activeTab === "vault" && <StudentFileVault />}

              {/* Section 3: Saved Favorites */}
              {activeTab === "favorites" && (
                <div className="space-y-4">
                  <div className="border-b border-border pb-3">
                    <h2 className="font-heading text-lg font-bold text-foreground">Saved Favorites ({myFavorites.length})</h2>
                    <p className="text-xs text-muted-foreground">Quickly access bookmarked study notes and derivations.</p>
                  </div>

                  {isLoadingFavs || isLoadingAllNotes ? (
                    <DashboardCardsSkeleton count={6} />
                  ) : myFavorites.length === 0 ? (
                    <div className="rounded-2xl border border-dashed border-border bg-card/50 p-12 text-center">
                      <Heart className="mx-auto mb-3 h-10 w-10 text-muted-foreground opacity-50" />
                      <p className="font-bold text-foreground text-sm">No saved notes</p>
                      <p className="text-xs text-muted-foreground mt-1 mb-4">Click the heart icon on any subject note to save it to this library.</p>
                      <Button onClick={() => navigate("/")} variant="outline" size="sm" className="text-xs rounded-xl">
                        Browse Subject Notes
                      </Button>
                    </div>
                  ) : (
                    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                      {myFavorites.map((note) => (
                        <div key={note.id} className="rounded-2xl border border-border bg-card p-5 shadow-xs flex flex-col justify-between">
                          <div>
                            <span className="rounded-md bg-accent/10 px-2 py-0.5 text-xs font-semibold text-accent">{note.subject}</span>
                            <h4 className="font-heading font-bold text-foreground text-sm mt-2 line-clamp-2">{note.title}</h4>
                            <p className="text-xs text-muted-foreground mt-1">{note.chapter}</p>
                          </div>
                          {note.file_url && (
                            <div className="mt-4 pt-3 border-t border-border flex items-center gap-2">
                              <Button
                                size="sm"
                                variant="outline"
                                className="flex-1 text-xs h-8 rounded-xl cursor-pointer hover:bg-secondary gap-1"
                                onClick={() => {
                                  setViewingNote(note);
                                  incrementNoteView(note.id);
                                }}
                              >
                                <Eye className="h-3.5 w-3.5 text-accent" /> View PDF
                              </Button>
                              <Button
                                size="sm"
                                variant="secondary"
                                className="h-8 px-2.5 rounded-xl text-xs cursor-pointer text-primary"
                                onClick={() => {
                                  downloadNoteDocument(note.file_url!, note.file_name || `${note.title}.pdf`);
                                  recordNoteDownload(note, user?.id);
                                  toast({ title: "Downloading file...", description: `${note.title}` });
                                }}
                                title="Download note document"
                              >
                                <Download className="h-3.5 w-3.5" />
                              </Button>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* Section 3B: Rewards, Points & Referrals */}
              {activeTab === "rewards" && (
                <div className="space-y-6">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-border pb-3">
                    <div>
                      <h2 className="font-heading text-lg font-bold text-foreground flex items-center gap-2">
                        <Trophy className="h-5 w-5 text-amber-500" /> Student Rewards & Referral Program
                      </h2>
                      <p className="text-xs text-muted-foreground">
                        Earn points automatically for quality notes, downloads by peers, and inviting classmates.
                      </p>
                    </div>
                    <Button
                      size="sm"
                      onClick={() => navigate("/leaderboard")}
                      className="gradient-spark text-spark-foreground border-0 text-xs h-9 gap-1.5 rounded-xl"
                    >
                      <Award className="h-3.5 w-3.5" /> View Live Leaderboard
                    </Button>
                  </div>

                  {/* Points summary cards */}
                  <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                    <div className="rounded-2xl border border-border bg-card p-5 shadow-xs">
                      <p className="text-xs font-semibold text-muted-foreground">Total Points</p>
                      <p className="font-heading text-3xl font-bold text-accent mt-1 tabular-nums">{totalEarnedPoints}</p>
                      <p className="text-[11px] text-muted-foreground mt-1">All-time verified</p>
                    </div>
                    <div className="rounded-2xl border border-border bg-card p-5 shadow-xs">
                      <p className="text-xs font-semibold text-muted-foreground">Friends Referred</p>
                      <p className="font-heading text-3xl font-bold text-foreground mt-1 tabular-nums">{myReferrals.length}</p>
                      <p className="text-[11px] text-green-600 mt-1">+{pointsConfig.referral_points} pts each</p>
                    </div>
                    <div className="rounded-2xl border border-border bg-card p-5 shadow-xs">
                      <p className="text-xs font-semibold text-muted-foreground">Note Upload Bonus</p>
                      <p className="font-heading text-3xl font-bold text-foreground mt-1 tabular-nums">+{pointsConfig.note_upload_points}</p>
                      <p className="text-[11px] text-muted-foreground mt-1">Per unique approved note</p>
                    </div>
                    <div className="rounded-2xl border border-border bg-card p-5 shadow-xs">
                      <p className="text-xs font-semibold text-muted-foreground">Download Reward</p>
                      <p className="font-heading text-3xl font-bold text-foreground mt-1 tabular-nums">+{pointsConfig.note_download_points}</p>
                      <p className="text-[11px] text-muted-foreground mt-1">Per unique student download</p>
                    </div>
                  </div>

                  {/* Referral Invite Card */}
                  <div className="rounded-2xl border border-accent/25 bg-card p-6 shadow-xs space-y-4">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div>
                        <h3 className="font-heading font-bold text-sm text-foreground flex items-center gap-2">
                          <Share2 className="h-4 w-4 text-accent" /> Your Personal Referral Link & Code
                        </h3>
                        <p className="text-xs text-muted-foreground mt-0.5">
                          Share your link with classmates. You automatically earn <strong>+{pointsConfig.referral_points} points</strong> when a new student joins through it.
                        </p>
                      </div>
                      <span className="inline-flex items-center gap-1.5 rounded-lg bg-secondary border border-border px-3 py-1 text-xs font-mono font-bold text-foreground tabular-nums">
                        {profile?.ssid || "SS-PENDING"}
                      </span>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      <div className="flex items-center gap-2 rounded-xl border border-input bg-secondary/40 px-3 py-2">
                        <div className="min-w-0 flex-1">
                          <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Referral Code</p>
                          <p className="font-mono text-xs font-bold text-foreground truncate">{myReferralCode || "Generating..."}</p>
                        </div>
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          className="h-8 text-xs shrink-0 gap-1"
                          onClick={() => handleCopyText(myReferralCode, "Referral code")}
                        >
                          <Copy className="h-3.5 w-3.5" /> Copy
                        </Button>
                      </div>

                      <div className="flex items-center gap-2 rounded-xl border border-input bg-secondary/40 px-3 py-2">
                        <div className="min-w-0 flex-1">
                          <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Shareable Invite Link</p>
                          <p className="text-xs text-foreground truncate">{referralLink}</p>
                        </div>
                        <Button
                          type="button"
                          size="sm"
                          className="h-8 text-xs shrink-0 gap-1 gradient-spark text-spark-foreground border-0"
                          onClick={() => handleCopyText(referralLink, "Referral link")}
                        >
                          <Copy className="h-3.5 w-3.5" /> Copy Link
                        </Button>
                      </div>
                    </div>
                  </div>

                  {/* Points History & Referrals Grid */}
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    <div className="rounded-2xl border border-border bg-card p-5 shadow-xs space-y-3">
                      <h3 className="font-heading font-bold text-sm text-foreground flex items-center gap-2">
                        <Sparkles className="h-4 w-4 text-accent" /> Points Activity Ledger ({myPointTransactions.length})
                      </h3>
                      {myPointTransactions.length === 0 ? (
                        <p className="text-xs text-muted-foreground py-8 text-center">
                          No points logged yet. Upload a note or share your referral link to start earning!
                        </p>
                      ) : (
                        <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
                          {myPointTransactions.map((tx) => (
                            <div
                              key={tx.id}
                              className="flex items-center justify-between gap-3 rounded-xl border border-border/70 bg-secondary/30 px-3.5 py-2.5 text-xs"
                            >
                              <div className="min-w-0">
                                <p className="font-semibold text-foreground truncate">{tx.description}</p>
                                <p className="text-[10px] text-muted-foreground mt-0.5 capitalize">
                                  {tx.action_type.replace(/_/g, " ")} • {new Date(tx.created_at).toLocaleDateString()}
                                </p>
                              </div>
                              <span className="shrink-0 font-heading font-bold text-green-600 tabular-nums">
                                +{tx.points} pts
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="rounded-2xl border border-border bg-card p-5 shadow-xs space-y-3">
                      <h3 className="font-heading font-bold text-sm text-foreground flex items-center gap-2">
                        <Gift className="h-4 w-4 text-accent" /> Referred Classmates ({myReferrals.length})
                      </h3>
                      {myReferrals.length === 0 ? (
                        <p className="text-xs text-muted-foreground py-8 text-center">
                          No referrals completed yet. Share your link above to invite friends!
                        </p>
                      ) : (
                        <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
                          {myReferrals.map((refRec) => (
                            <div
                              key={refRec.id}
                              className="flex items-center justify-between gap-3 rounded-xl border border-border/70 bg-secondary/30 px-3.5 py-2.5 text-xs"
                            >
                              <div className="min-w-0">
                                <p className="font-semibold text-foreground truncate">{refRec.referred_name || "New Student"}</p>
                                <p className="text-[10px] text-muted-foreground truncate">
                                  Joined {new Date(refRec.created_at).toLocaleDateString()}
                                </p>
                              </div>
                              <span className="shrink-0 font-heading font-bold text-accent tabular-nums">
                                +{refRec.points_awarded} pts
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* Section 4: Warnings & Notices */}
              {activeTab === "warnings" && (
                <div className="space-y-4">
                  <div className="border-b border-border pb-3">
                    <h2 className="font-heading text-lg font-bold text-foreground">Notices & Account Warnings</h2>
                    <p className="text-xs text-muted-foreground">Official notifications and administrative announcements.</p>
                  </div>

                  {isLoadingWarnings ? (
                    <DashboardListSkeleton count={4} />
                  ) : warnings.length === 0 ? (
                    <div className="rounded-2xl border border-dashed border-border bg-card/50 p-8 text-center text-xs text-muted-foreground">
                      <Check className="mx-auto mb-2 h-8 w-8 text-green-500" />
                      Your account has zero warnings and is in good standing!
                    </div>
                  ) : (
                    warnings.map((w) => (
                      <div key={w.id} className="rounded-2xl border border-border bg-card p-5 shadow-xs">
                        <div className="flex items-center gap-2 mb-2">
                          <AlertTriangle className="h-4 w-4 text-amber-500" />
                          <span className="text-xs font-bold text-foreground uppercase tracking-wider">{w.type}</span>
                          <span className="text-[10px] text-muted-foreground ml-auto">{new Date(w.created_at).toLocaleDateString()}</span>
                        </div>
                        <p className="text-xs text-foreground">{w.message}</p>
                      </div>
                    ))
                  )}
                </div>
              )}

          {/* Section 5: User Profile Setting & Account Setting */}
          {activeTab === "settings" && (
            <div className="max-w-2xl space-y-6">
              <div className="border-b border-border pb-3">
                <h2 className="font-heading text-xl font-bold text-foreground">User Profile & Account Settings</h2>
                <p className="text-xs text-muted-foreground">
                  Manage personal profile details, profile picture, academic grade level, and security password.
                </p>
              </div>

              <form onSubmit={handleSaveProfile} className="space-y-6 rounded-2xl border border-border bg-card p-6 shadow-xs">
                {/* Profile Picture Upload Section */}
                <div className="flex flex-col sm:flex-row items-center gap-5 p-4 rounded-2xl bg-secondary/30 border border-border">
                  <div className="relative group shrink-0">
                    <div className="h-20 w-20 rounded-full overflow-hidden bg-secondary ring-4 ring-accent/30 flex items-center justify-center shadow-md">
                      {avatarPreview ? (
                        <img src={avatarPreview} alt="Avatar Preview" className="h-full w-full object-cover" />
                      ) : (
                        <span className="font-heading font-bold text-accent text-2xl">
                          {fullName?.charAt(0) || user?.email?.charAt(0)?.toUpperCase() || "U"}
                        </span>
                      )}
                    </div>
                    <label
                      htmlFor="avatar-upload"
                      className="absolute bottom-0 right-0 p-1.5 rounded-full bg-accent text-accent-foreground shadow-md cursor-pointer hover:scale-110 transition-transform"
                      title="Upload New Profile Picture"
                    >
                      <Camera className="h-4 w-4" />
                      <input
                        id="avatar-upload"
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => handleAvatarSelect(e.target.files?.[0] || null)}
                      />
                    </label>
                  </div>
                  <div>
                    <h4 className="font-heading font-bold text-sm text-foreground">Profile Picture</h4>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      This photo is displayed in your navbar profile circle and study interactions.
                    </p>
                    <div className="mt-2 flex gap-2">
                      <label
                        htmlFor="avatar-upload-btn"
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-accent/10 hover:bg-accent/20 text-accent font-semibold text-xs cursor-pointer transition-colors"
                      >
                        <Camera className="h-3.5 w-3.5" /> Choose New Photo
                        <input
                          id="avatar-upload-btn"
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={(e) => handleAvatarSelect(e.target.files?.[0] || null)}
                        />
                      </label>
                      {avatarPreview && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          className="h-7 text-xs text-muted-foreground"
                          onClick={() => {
                            setAvatarFile(null);
                            setAvatarPreview(null);
                            setAvatarUrl(null);
                          }}
                        >
                          Reset
                        </Button>
                      )}
                    </div>
                  </div>
                </div>

                {/* Profile Information */}
                <div className="space-y-4">
                  <h3 className="font-heading font-bold text-sm text-foreground flex items-center gap-2">
                    <User className="h-4 w-4 text-accent" /> Personal Information
                  </h3>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="mb-1.5 block text-xs font-semibold text-foreground">Full Name</label>
                      <div className="relative">
                        <User className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                        <input
                          value={fullName}
                          onChange={(e) => setFullName(e.target.value)}
                          placeholder="Your Full Name"
                          className="h-11 w-full rounded-xl border border-input bg-background pl-9 pr-3 text-xs text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="mb-1.5 block text-xs font-semibold text-foreground">Academic Class / Grade</label>
                      <div className="relative">
                        <GraduationCap className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                        <input
                          value={grade}
                          onChange={(e) => setGrade(e.target.value)}
                          placeholder="e.g. Class 11 Science"
                          className="h-11 w-full rounded-xl border border-input bg-background pl-9 pr-3 text-xs text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                        />
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="mb-1.5 block text-xs font-semibold text-foreground">Phone Number</label>
                      <div className="relative">
                        <Phone className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                        <input
                          value={phone}
                          onChange={(e) => setPhone(e.target.value)}
                          placeholder="+977 98XXXXXXXX"
                          className="h-11 w-full rounded-xl border border-input bg-background pl-9 pr-3 text-xs text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="mb-1.5 block text-xs font-semibold text-foreground">Account Email (Immutable)</label>
                      <div className="relative">
                        <Mail className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                        <input
                          disabled
                          value={user?.email || ""}
                          className="h-11 w-full rounded-xl border border-input bg-secondary/50 pl-9 pr-3 text-xs text-muted-foreground cursor-not-allowed"
                        />
                      </div>
                    </div>
                  </div>

                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-foreground">Student SSID (Permanent Unique ID)</label>
                    <div className="flex items-center gap-2">
                      <input
                        disabled
                        value={profile?.ssid || "Assigning..."}
                        className="h-11 flex-1 rounded-xl border border-input bg-secondary/50 px-3 font-mono text-xs font-bold text-foreground tabular-nums cursor-not-allowed"
                      />
                      {profile?.ssid && (
                        <Button
                          type="button"
                          variant="outline"
                          className="h-11 rounded-xl text-xs gap-1.5"
                          onClick={() => handleCopyText(profile.ssid!, "Student SSID")}
                        >
                          <Copy className="h-3.5 w-3.5" /> Copy SSID
                        </Button>
                      )}
                    </div>
                  </div>

                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-foreground">Bio & Study Goals</label>
                    <textarea
                      value={bio}
                      onChange={(e) => setBio(e.target.value)}
                      placeholder="Share your exam preparation goals, subject focus, or study notes..."
                      rows={2}
                      className="w-full rounded-xl border border-input bg-background px-3 py-2 text-xs text-foreground focus:outline-none focus:ring-2 focus:ring-ring resize-none"
                    />
                  </div>
                </div>

                {/* Account Security Settings */}
                <div className="space-y-4 pt-4 border-t border-border">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="font-heading font-bold text-sm text-foreground flex items-center gap-2">
                      <KeyRound className="h-4 w-4 text-accent" /> Change Password
                    </h3>
                    {!hasPasswordProvider && (
                      <span className="inline-flex items-center gap-1 text-[11px] font-medium text-amber-600">
                        <AlertCircle className="h-3.5 w-3.5" /> Signed in with Google (no local password)
                      </span>
                    )}
                  </div>

                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-foreground">Old Password</label>
                    <div className="relative">
                      <Lock className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                      <input
                        type={showOldPassword ? "text" : "password"}
                        value={oldPassword}
                        onChange={(e) => setOldPassword(e.target.value)}
                        disabled={!hasPasswordProvider}
                        placeholder="Enter current password to change password"
                        className="h-11 w-full rounded-xl border border-input bg-background pl-9 pr-10 text-xs text-foreground focus:outline-none focus:ring-2 focus:ring-ring disabled:opacity-60"
                      />
                      <button
                        type="button"
                        onClick={() => setShowOldPassword((v) => !v)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground cursor-pointer"
                        aria-label={showOldPassword ? "Hide old password" : "Show old password"}
                      >
                        {showOldPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="mb-1.5 block text-xs font-semibold text-foreground">New Password</label>
                      <div className="relative">
                        <Lock className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                        <input
                          type={showNewPassword ? "text" : "password"}
                          value={newPassword}
                          onChange={(e) => setNewPassword(e.target.value)}
                          disabled={!hasPasswordProvider}
                          placeholder="Min 6 characters"
                          minLength={6}
                          className="h-11 w-full rounded-xl border border-input bg-background pl-9 pr-10 text-xs text-foreground focus:outline-none focus:ring-2 focus:ring-ring disabled:opacity-60"
                        />
                        <button
                          type="button"
                          onClick={() => setShowNewPassword((v) => !v)}
                          className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground cursor-pointer"
                          aria-label={showNewPassword ? "Hide new password" : "Show new password"}
                        >
                          {showNewPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                        </button>
                      </div>
                    </div>

                    <div>
                      <label className="mb-1.5 block text-xs font-semibold text-foreground">Confirm New Password</label>
                      <div className="relative">
                        <Lock className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                        <input
                          type={showConfirmPassword ? "text" : "password"}
                          value={confirmPassword}
                          onChange={(e) => setConfirmPassword(e.target.value)}
                          disabled={!hasPasswordProvider}
                          placeholder="Retype new password"
                          minLength={6}
                          className="h-11 w-full rounded-xl border border-input bg-background pl-9 pr-10 text-xs text-foreground focus:outline-none focus:ring-2 focus:ring-ring disabled:opacity-60"
                        />
                        <button
                          type="button"
                          onClick={() => setShowConfirmPassword((v) => !v)}
                          className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground cursor-pointer"
                          aria-label={showConfirmPassword ? "Hide confirm password" : "Show confirm password"}
                        >
                          {showConfirmPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                        </button>
                      </div>
                    </div>
                  </div>
                </div>

                <Button
                  type="submit"
                  disabled={saving}
                  className="w-full gradient-spark text-spark-foreground font-semibold border-0 h-11 rounded-xl shadow-xs cursor-pointer"
                >
                  {saving ? "Saving All Settings..." : "Save Profile & Account Settings"}
                </Button>
              </form>
            </div>
          )}
            </motion.div>
          </AnimatePresence>
        </main>
      </div>

      {/* Integrated In-App Document & PDF Viewer Modal */}
      <DocumentViewerModal
        note={viewingNote}
        isOpen={!!viewingNote}
        onClose={() => setViewingNote(null)}
        documentUrl={viewingNote?.file_url}
        documentTitle={viewingNote?.title}
        subject={viewingNote?.subject}
        chapter={viewingNote?.chapter}
        classLevel={viewingNote?.class_level}
        uploaderName={viewingNote?.uploader_name}
        description={viewingNote?.description}
        fileName={viewingNote?.file_name}
      />
    </div>
  );
};

export default UserDashboard;
