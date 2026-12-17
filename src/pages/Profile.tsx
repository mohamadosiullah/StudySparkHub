import { useState, useEffect } from "react";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { useNavigate } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  User,
  Lock,
  Camera,
  FileText,
  Heart,
  Download,
  AlertTriangle,
  Bell,
  MessageSquare,
  Check,
  X,
  Activity,
  Phone,
  GraduationCap,
  Sparkles,
  BookOpen,
  Eye,
  EyeOff,
  Copy,
  BadgeCheck
} from "lucide-react";
import {
  getUserNotes,
  getApprovedNotes,
  getUserFavorites,
  getUserWarnings,
  getChatRequestsForUser,
  updateChatRequestStatus,
  getAllUsers,
  recordNoteDownload,
  incrementNoteView
} from "@/integrations/supabase/db";
import { uploadImageAsset } from "@/utils/fileStorage";
import { getNoteEffectiveAiStatus } from "@/utils/rewards";
import { downloadNoteDocument } from "@/utils/fileUtils";
import { DocumentViewerModal } from "@/components/DocumentViewerModal";
import type { NoteItem } from "@/integrations/supabase/domainTypes";

const Profile = () => {
  const { user, profile, updateProfileData, updateUserPassword } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [activeTab, setActiveTab] = useState<"profile" | "notes" | "favorites" | "warnings" | "activity">("profile");
  const [fullName, setFullName] = useState("");
  const [grade, setGrade] = useState("");
  const [phone, setPhone] = useState("");
  const [bio, setBio] = useState("");
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [avatarFile, setAvatarFile] = useState<File | null>(null);
  const [oldPassword, setOldPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showOldPassword, setShowOldPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [saving, setSaving] = useState(false);
  const [viewingNote, setViewingNote] = useState<NoteItem | null>(null);

  const hasPasswordProvider = Boolean(
    user?.app_metadata?.provider === "email" ||
      user?.identities?.some((i) => i.provider === "email")
  );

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
    }
  }, [profile]);

  const { data: myNotes = [] } = useQuery({
    queryKey: ["my-notes", user?.id],
    enabled: !!user,
    queryFn: () => (user ? getUserNotes(user.id) : []),
  });

  const { data: allNotes = [] } = useQuery({
    queryKey: ["approved-notes-cache"],
    queryFn: () => getApprovedNotes(),
  });

  const { data: favNoteIds = [] } = useQuery({
    queryKey: ["my-favorites-profile", user?.id],
    enabled: !!user,
    queryFn: () => (user ? getUserFavorites(user.id) : []),
  });

  const knownNotes = [...myNotes, ...allNotes.filter((n) => !myNotes.some((m) => m.id === n.id))];
  const myFavorites = knownNotes.filter((n) => favNoteIds.includes(n.id));

  const { data: warnings = [] } = useQuery({
    queryKey: ["my-warnings", user?.id],
    enabled: !!user,
    queryFn: () => (user ? getUserWarnings(user.id) : []),
  });

  const { data: chatRequests = [] } = useQuery({
    queryKey: ["my-chat-requests", user?.id],
    enabled: !!user,
    queryFn: () => (user ? getChatRequestsForUser(user.id) : []),
  });

  const { data: allUsers = [] } = useQuery({
    queryKey: ["all-users-cache"],
    queryFn: () => getAllUsers(),
  });

  const getUserName = (userId: string) => {
    const u = allUsers.find((x) => x.user_id === userId || x.id === userId);
    return u?.full_name || u?.email || "Student";
  };

  const pendingRequests = chatRequests.filter(
    (r) => r.receiver_id === user?.id && r.status === "pending"
  );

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
            description: "Password changes are managed by Google Sign-In.",
          });
          setSaving(false);
          return;
        }
        if (!oldPassword.trim()) {
          toast({ variant: "destructive", title: "Old password required", description: "Please enter your current password first." });
          setSaving(false);
          return;
        }
        if (newPassword.length < 6) {
          toast({ variant: "destructive", title: "Password too short", description: "New password must be at least 6 characters." });
          setSaving(false);
          return;
        }
        if (newPassword !== confirmPassword) {
          toast({ variant: "destructive", title: "Passwords do not match", description: "New Password and Confirm New Password must match." });
          setSaving(false);
          return;
        }
        await updateUserPassword(oldPassword, newPassword.trim());
        setOldPassword("");
        setNewPassword("");
        setConfirmPassword("");
      }

      toast({ title: "Profile updated successfully!" });
    } catch (err: any) {
      toast({ variant: "destructive", title: "Update Failed", description: err.message });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="min-h-screen py-10">
      <div className="section-container">
        <div className="mb-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="relative h-16 w-16 rounded-2xl bg-accent/10 border-2 border-accent/20 flex items-center justify-center overflow-hidden">
              {profile?.avatar_url ? (
                <img src={profile.avatar_url} alt="" className="h-full w-full object-cover" />
              ) : (
                <User className="h-8 w-8 text-accent" />
              )}
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="font-heading text-2xl font-bold text-foreground">
                  {profile?.full_name || user?.email?.split("@")[0] || "Student Profile"}
                </h1>
                <span className="rounded-md bg-accent/10 px-2 py-0.5 text-xs font-semibold text-accent capitalize">
                  {profile?.role || "Student"}
                </span>
                {profile?.ssid && (
                  <span className="rounded-md bg-secondary border border-border px-2 py-0.5 text-xs font-mono font-bold text-foreground tabular-nums">
                    {profile.ssid}
                  </span>
                )}
              </div>
              <p className="text-xs text-muted-foreground">{user?.email}</p>
            </div>
          </div>

          <div className="flex gap-2">
            <Button
              onClick={() => navigate("/upload-notes")}
              className="gradient-spark text-spark-foreground border-0 text-xs gap-1.5 h-9"
            >
              <FileText className="h-3.5 w-3.5" /> Upload Note
            </Button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="mb-6 flex flex-wrap gap-2 border-b border-border pb-3">
          <button
            type="button"
            onClick={() => setActiveTab("profile")}
            className={`flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold transition-all ${
              activeTab === "profile"
                ? "gradient-spark text-spark-foreground shadow-sm"
                : "bg-secondary/60 text-muted-foreground hover:text-foreground"
            }`}
          >
            <User className="h-3.5 w-3.5" /> Account Settings
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("notes")}
            className={`flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold transition-all ${
              activeTab === "notes"
                ? "gradient-spark text-spark-foreground shadow-sm"
                : "bg-secondary/60 text-muted-foreground hover:text-foreground"
            }`}
          >
            <FileText className="h-3.5 w-3.5" /> My Uploaded Notes ({myNotes.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("favorites")}
            className={`flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold transition-all ${
              activeTab === "favorites"
                ? "gradient-spark text-spark-foreground shadow-sm"
                : "bg-secondary/60 text-muted-foreground hover:text-foreground"
            }`}
          >
            <Heart className="h-3.5 w-3.5" /> Saved Favorites ({myFavorites.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("warnings")}
            className={`flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold transition-all ${
              activeTab === "warnings"
                ? "gradient-spark text-spark-foreground shadow-sm"
                : "bg-secondary/60 text-muted-foreground hover:text-foreground"
            }`}
          >
            <AlertTriangle className="h-3.5 w-3.5" /> Notices & Warnings ({warnings.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("activity")}
            className={`flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold transition-all ${
              activeTab === "activity"
                ? "gradient-spark text-spark-foreground shadow-sm"
                : "bg-secondary/60 text-muted-foreground hover:text-foreground"
            }`}
          >
            <Activity className="h-3.5 w-3.5" /> Activity & Requests {pendingRequests.length > 0 && `(${pendingRequests.length})`}
          </button>
        </div>

        {/* Tab 1: Account Settings */}
        {activeTab === "profile" && (
          <form
            onSubmit={handleSaveProfile}
            className="max-w-xl space-y-4 rounded-2xl border border-border bg-card p-6 md:p-8 shadow-sm"
          >
            <h3 className="font-heading text-base font-bold text-foreground mb-3">Personal & Academic Details</h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-foreground">Full Name</label>
                <div className="relative">
                  <User className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <input
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Your Name"
                    className="h-11 w-full rounded-lg border border-input bg-background pl-9 pr-3 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                  />
                </div>
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-foreground">Grade / Class</label>
                <div className="relative">
                  <GraduationCap className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <input
                    value={grade}
                    onChange={(e) => setGrade(e.target.value)}
                    placeholder="e.g. Class 11 Science"
                    className="h-11 w-full rounded-lg border border-input bg-background pl-9 pr-3 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring"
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
                    placeholder="e.g. +977 98XXXXXXXX"
                    className="h-11 w-full rounded-lg border border-input bg-background pl-9 pr-3 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                  />
                </div>
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-foreground">Profile Avatar</label>
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => setAvatarFile(e.target.files?.[0] || null)}
                  className="w-full text-xs text-foreground file:mr-2 file:rounded-lg file:border-0 file:bg-accent/10 file:px-3 file:py-2 file:text-xs file:font-semibold file:text-accent cursor-pointer"
                />
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-foreground">Bio / Study Goals</label>
              <textarea
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                placeholder="Share your interests, favorite subjects, or examination targets..."
                rows={2}
                className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring resize-none"
              />
            </div>

            <div className="rounded-xl border border-border bg-secondary/40 p-3 flex items-center justify-between gap-2">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Student SSID (Permanent)</p>
                <p className="font-mono text-sm font-bold text-foreground tabular-nums mt-0.5">{profile?.ssid || "Assigning..."}</p>
              </div>
              {profile?.ssid && (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="h-8 text-xs gap-1"
                  onClick={() => {
                    navigator.clipboard?.writeText(profile.ssid!);
                    toast({ title: "Student SSID Copied" });
                  }}
                >
                  <Copy className="h-3.5 w-3.5" /> Copy
                </Button>
              )}
            </div>

            <div className="border-t border-border pt-4 space-y-3">
              <div className="flex items-center justify-between">
                <label className="block text-xs font-semibold text-foreground">Change Password</label>
                {!hasPasswordProvider && (
                  <span className="text-[11px] text-amber-600 font-medium">Managed by Google Sign-In</span>
                )}
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-medium text-muted-foreground">Old Password</label>
                <div className="relative">
                  <Lock className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <input
                    type={showOldPassword ? "text" : "password"}
                    value={oldPassword}
                    onChange={(e) => setOldPassword(e.target.value)}
                    disabled={!hasPasswordProvider}
                    placeholder="Enter current password"
                    className="h-10 w-full rounded-lg border border-input bg-background pl-9 pr-10 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring disabled:opacity-60"
                  />
                  <button
                    type="button"
                    onClick={() => setShowOldPassword((v) => !v)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                    aria-label={showOldPassword ? "Hide old password" : "Show old password"}
                  >
                    {showOldPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-[11px] font-medium text-muted-foreground">New Password</label>
                  <div className="relative">
                    <Lock className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                    <input
                      type={showNewPassword ? "text" : "password"}
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      disabled={!hasPasswordProvider}
                      placeholder="Min 6 characters"
                      minLength={6}
                      className="h-10 w-full rounded-lg border border-input bg-background pl-9 pr-10 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring disabled:opacity-60"
                    />
                    <button
                      type="button"
                      onClick={() => setShowNewPassword((v) => !v)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                      aria-label={showNewPassword ? "Hide new password" : "Show new password"}
                    >
                      {showNewPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-medium text-muted-foreground">Confirm New Password</label>
                  <div className="relative">
                    <Lock className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                    <input
                      type={showConfirmPassword ? "text" : "password"}
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      disabled={!hasPasswordProvider}
                      placeholder="Retype new password"
                      minLength={6}
                      className="h-10 w-full rounded-lg border border-input bg-background pl-9 pr-10 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring disabled:opacity-60"
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirmPassword((v) => !v)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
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
              className="w-full gradient-spark text-spark-foreground font-semibold border-0 h-11"
            >
              {saving ? "Saving Changes..." : "Save Profile Settings"}
            </Button>
          </form>
        )}

        {/* Tab 2: My Uploaded Notes */}
        {activeTab === "notes" && (
          <div className="space-y-4">
            {myNotes.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-border bg-card/50 p-10 text-center">
                <FileText className="mx-auto mb-2 h-10 w-10 text-muted-foreground opacity-60" />
                <p className="font-bold text-foreground text-sm">No notes uploaded yet</p>
                <p className="text-xs text-muted-foreground mt-1 mb-4">Upload your first note to share with fellow students.</p>
                <Button onClick={() => navigate("/upload-notes")} size="sm" className="gradient-spark text-spark-foreground border-0 text-xs">
                  Upload Notes
                </Button>
              </div>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {myNotes.map((note) => {
                  const status = getNoteEffectiveAiStatus(note);
                  const badgeStyle =
                    status === "Approved"
                      ? "bg-green-500/10 text-green-600"
                      : status === "Rejected" || status === "Duplicate Detected"
                      ? "bg-destructive/10 text-destructive"
                      : "bg-amber-500/10 text-amber-600";
                  return (
                    <div key={note.id} className="rounded-2xl border border-border bg-card p-5 shadow-sm flex flex-col justify-between">
                      <div>
                        <div className="flex items-center justify-between gap-2 mb-2">
                          <span className="rounded-md bg-accent/10 px-2 py-0.5 text-xs font-semibold text-accent">{note.subject}</span>
                          <span className={`text-[11px] font-semibold px-2 py-0.5 rounded-full ${badgeStyle}`}>
                            {status}
                          </span>
                        </div>
                        <h4 className="font-heading font-bold text-foreground text-sm line-clamp-2">{note.title}</h4>
                        <p className="text-xs text-muted-foreground mt-1">{note.chapter}</p>
                        {note.ai_review_reason && (status === "Rejected" || status === "Duplicate Detected") && (
                          <p className="mt-2 text-[11px] text-destructive bg-destructive/5 border border-destructive/15 rounded-lg p-2">
                            {note.ai_review_reason}
                          </p>
                        )}
                      </div>
                      {note.file_url && (
                        <div className="mt-4 pt-3 border-t border-border flex gap-2">
                          <Button
                            size="sm"
                            variant="outline"
                            className="flex-1 text-xs h-8"
                            onClick={() => {
                              incrementNoteView(note.id);
                              downloadNoteDocument(note.file_url!, note.file_name || `${note.title}.pdf`);
                              recordNoteDownload(note, user?.id);
                            }}
                          >
                            <Download className="h-3.5 w-3.5 mr-1" /> Download PDF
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

        {/* Tab 3: Saved Favorites */}
        {activeTab === "favorites" && (
          <div className="space-y-4">
            {myFavorites.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-border bg-card/50 p-10 text-center">
                <Heart className="mx-auto mb-2 h-10 w-10 text-muted-foreground opacity-60" />
                <p className="font-bold text-foreground text-sm">No saved notes</p>
                <p className="text-xs text-muted-foreground mt-1 mb-4">Click the heart icon on any subject note to save it here.</p>
                <Button onClick={() => navigate("/")} size="sm" variant="outline" className="text-xs">
                  Browse Subjects
                </Button>
              </div>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {myFavorites.map((note) => (
                  <div key={note.id} className="rounded-2xl border border-border bg-card p-5 shadow-sm flex flex-col justify-between">
                    <div>
                      <span className="rounded-md bg-accent/10 px-2 py-0.5 text-xs font-semibold text-accent">{note.subject}</span>
                      <h4 className="font-heading font-bold text-foreground text-sm mt-2 line-clamp-2">{note.title}</h4>
                      <p className="text-xs text-muted-foreground mt-1">{note.chapter}</p>
                    </div>
                    {note.file_url && (
                      <div className="mt-4 pt-3 border-t border-border flex gap-2">
                        <Button
                          size="sm"
                          variant="outline"
                          className="flex-1 text-xs h-8"
                          onClick={() => {
                            incrementNoteView(note.id);
                            setViewingNote(note);
                          }}
                        >
                          View Document
                        </Button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Tab 4: Warnings & Notices */}
        {activeTab === "warnings" && (
          <div className="space-y-3">
            {warnings.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-border bg-card/50 p-8 text-center text-sm text-muted-foreground">
                <Check className="mx-auto mb-2 h-8 w-8 text-green-500" />
                No account warnings or notices. Your account is in good standing!
              </div>
            ) : (
              warnings.map((w) => (
                <div key={w.id} className="rounded-2xl border border-border bg-card p-5 shadow-sm">
                  <div className="flex items-center gap-2 mb-2">
                    <AlertTriangle className="h-4 w-4 text-amber-500" />
                    <span className="text-xs font-bold text-foreground uppercase tracking-wider">{w.type}</span>
                    <span className="text-[10px] text-muted-foreground ml-auto">{new Date(w.created_at).toLocaleDateString()}</span>
                  </div>
                  <p className="text-sm text-foreground">{w.message}</p>
                </div>
              ))
            )}
          </div>
        )}

        {/* Tab 5: Activity & Requests */}
        {activeTab === "activity" && (
          <div className="space-y-4">
            {pendingRequests.length > 0 && (
              <div className="space-y-3">
                <h3 className="font-heading text-sm font-bold text-foreground">Pending Chat Requests</h3>
                {pendingRequests.map((req) => (
                  <div key={req.id} className="flex items-center justify-between rounded-xl border border-border bg-card p-4">
                    <div>
                      <p className="text-sm font-semibold text-foreground">
                        {getUserName(req.sender_id)} wants to connect for study discussions
                      </p>
                      <p className="text-xs text-muted-foreground">{new Date(req.created_at).toLocaleDateString()}</p>
                    </div>
                    <div className="flex gap-2">
                      <Button size="sm" variant="outline" className="text-xs h-8" onClick={() => handleRejectRequest(req.id)}>
                        Decline
                      </Button>
                      <Button size="sm" className="gradient-spark text-spark-foreground border-0 text-xs h-8" onClick={() => handleAcceptRequest(req.id, req.sender_id)}>
                        Accept & Chat
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <div className="rounded-2xl border border-border bg-card p-6 shadow-sm">
              <h3 className="font-heading text-sm font-bold text-foreground mb-3">Account Activity Feed</h3>
              <div className="space-y-3 text-xs text-muted-foreground">
                <div className="flex items-center gap-2">
                  <Sparkles className="h-4 w-4 text-accent" />
                  <span>Account registered with email: <strong className="text-foreground">{user?.email}</strong></span>
                </div>
                <div className="flex items-center gap-2">
                  <FileText className="h-4 w-4 text-accent" />
                  <span>Total uploaded notes: <strong className="text-foreground">{myNotes.length}</strong></span>
                </div>
                <div className="flex items-center gap-2">
                  <Heart className="h-4 w-4 text-accent" />
                  <span>Saved favorite notes: <strong className="text-foreground">{myFavorites.length}</strong></span>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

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

export default Profile;
