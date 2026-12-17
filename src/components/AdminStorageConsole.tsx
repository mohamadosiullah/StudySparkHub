import { useState, useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import {
  HardDrive,
  Database,
  Users,
  FileText,
  Globe,
  Lock,
  Search,
  RefreshCw,
  Trash2,
  Eye,
  Download,
  ShieldCheck,
  Save,
  RotateCcw,
  Loader2,
  History,
  CheckCircle2,
  AlertTriangle,
} from "lucide-react";
import {
  getAdminStorageOverview,
  updateAdminStorageSettings,
  updateAdminUserQuota,
  getStudyFileMetadata,
  updateStudyFileMetadata,
  deleteStudyFile,
  formatStorageBytes,
} from "@/utils/r2Storage";
import { downloadNoteDocument } from "@/utils/fileUtils";
import { DocumentViewerModal } from "@/components/DocumentViewerModal";
import type { FileVisibility, NoteItem, StudyFileItem } from "@/integrations/supabase/domainTypes";

type ConsoleSubTab = "students" | "files" | "logs";

export function AdminStorageConsole() {
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const [subTab, setSubTab] = useState<ConsoleSubTab>("students");
  const [studentSearch, setStudentSearch] = useState("");
  const [fileSearch, setFileSearch] = useState("");
  const [fileVisibilityFilter, setFileVisibilityFilter] = useState<"all" | "private" | "public">("all");

  // Global limits form state (MB / GB)
  const [maxFileMb, setMaxFileMb] = useState("25");
  const [defaultQuotaMb, setDefaultQuotaMb] = useState("500");
  const [platformLimitGb, setPlatformLimitGb] = useState("20");
  const [savingLimits, setSavingLimits] = useState(false);

  // Per-student quota override drafts
  const [quotaDraftsMb, setQuotaDraftsMb] = useState<Record<string, string>>({});
  const [savingQuotaUser, setSavingQuotaUser] = useState<string | null>(null);

  // File actions & R2 head check
  const [headResults, setHeadResults] = useState<Record<string, boolean | null>>({});
  const [checkingHeadId, setCheckingHeadId] = useState<string | null>(null);
  const [deletingFileId, setDeletingFileId] = useState<string | null>(null);
  const [previewNote, setPreviewNote] = useState<NoteItem | null>(null);

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ["admin-r2-overview"],
    queryFn: getAdminStorageOverview,
  });

  useEffect(() => {
    if (data?.settings) {
      setMaxFileMb(String(Math.round(data.settings.max_file_size_bytes / (1024 * 1024))));
      setDefaultQuotaMb(String(Math.round(data.settings.default_user_quota_bytes / (1024 * 1024))));
      setPlatformLimitGb(String(Math.round(data.settings.platform_quota_bytes / (1024 * 1024 * 1024))));
    }
  }, [data?.settings]);

  const handleSaveGlobalLimits = async (e: React.FormEvent) => {
    e.preventDefault();
    const maxFileBytes = Math.max(1, Number(maxFileMb) || 25) * 1024 * 1024;
    const defaultQuotaBytes = Math.max(10, Number(defaultQuotaMb) || 500) * 1024 * 1024;
    const platformBytes = Math.max(1, Number(platformLimitGb) || 20) * 1024 * 1024 * 1024;

    setSavingLimits(true);
    try {
      await updateAdminStorageSettings({
        max_file_size_bytes: maxFileBytes,
        default_user_quota_bytes: defaultQuotaBytes,
        platform_quota_bytes: platformBytes,
      });
      toast({
        title: "R2 Storage Limits Updated",
        description: `Max upload: ${maxFileMb} MB • Default student quota: ${defaultQuotaMb} MB`,
      });
      queryClient.invalidateQueries({ queryKey: ["admin-r2-overview"] });
    } catch (err: any) {
      toast({
        variant: "destructive",
        title: "Failed to save limits",
        description: err.message,
      });
    } finally {
      setSavingLimits(false);
    }
  };

  const handleSaveUserQuota = async (userId: string, reset = false) => {
    setSavingQuotaUser(userId);
    try {
      if (reset) {
        await updateAdminUserQuota(userId, { reset: true });
        setQuotaDraftsMb((prev) => {
          const next = { ...prev };
          delete next[userId];
          return next;
        });
        toast({ title: "Student quota reset to platform default" });
      } else {
        const draftMb = Number(quotaDraftsMb[userId]);
        if (!Number.isFinite(draftMb) || draftMb < 5) {
          throw new Error("Enter a quota of at least 5 MB.");
        }
        await updateAdminUserQuota(userId, { quota_bytes: Math.round(draftMb * 1024 * 1024) });
        toast({ title: "Custom student quota saved", description: `${draftMb} MB assigned` });
      }
      queryClient.invalidateQueries({ queryKey: ["admin-r2-overview"] });
    } catch (err: any) {
      toast({ variant: "destructive", title: "Quota update failed", description: err.message });
    } finally {
      setSavingQuotaUser(null);
    }
  };

  const handleVerifyR2Object = async (fileId: string) => {
    setCheckingHeadId(fileId);
    try {
      const res = await getStudyFileMetadata(fileId);
      setHeadResults((prev) => ({ ...prev, [fileId]: res.existsInR2 }));
      toast({
        title: res.existsInR2 ? "R2 Object Verified" : "Object Missing in R2",
        description: res.existsInR2
          ? `Confirmed in bucket ${data?.bucketName || "studyspark-notes"}.`
          : "Metadata exists in Supabase, but R2 head() returned null.",
        variant: res.existsInR2 ? "default" : "destructive",
      });
    } catch (err: any) {
      toast({ variant: "destructive", title: "Verification failed", description: err.message });
    } finally {
      setCheckingHeadId(null);
    }
  };

  const handleToggleFileVisibility = async (f: StudyFileItem) => {
    const nextVis: FileVisibility = f.visibility === "public" ? "private" : "public";
    try {
      await updateStudyFileMetadata(f.id, { visibility: nextVis });
      toast({ title: `Updated visibility to ${nextVis}` });
      queryClient.invalidateQueries({ queryKey: ["admin-r2-overview"] });
    } catch (err: any) {
      toast({ variant: "destructive", title: "Visibility update failed", description: err.message });
    }
  };

  const handleAdminDeleteFile = async (f: StudyFileItem) => {
    setDeletingFileId(f.id);
    try {
      await deleteStudyFile(f.id);
      toast({ title: "Deleted from R2 & Supabase", description: f.display_name });
      queryClient.invalidateQueries({ queryKey: ["admin-r2-overview"] });
    } catch (err: any) {
      toast({ variant: "destructive", title: "Delete failed", description: err.message });
    } finally {
      setDeletingFileId(null);
    }
  };

  const openFilePreview = (f: StudyFileItem) => {
    setPreviewNote({
      id: f.id,
      user_id: f.user_id,
      subject: f.subject || "General",
      chapter: f.folder_name || "Root",
      title: f.display_name,
      description: f.description || `${f.category} • ${formatStorageBytes(f.size_bytes)}`,
      file_url: `/api/files/${f.id}/content`,
      file_id: f.id,
      storage_key: f.storage_key,
      visibility: f.visibility,
      file_name: f.original_filename,
      file_size: f.size_bytes,
      uploader_name: f.owner_name || "Student",
      is_approved: f.visibility === "public",
      created_at: f.created_at,
    });
  };

  const filteredStudents = (data?.users || []).filter((s) => {
    const q = studentSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      (s.full_name || "").toLowerCase().includes(q) ||
      (s.email || "").toLowerCase().includes(q) ||
      (s.ssid || "").toLowerCase().includes(q)
    );
  });

  const filteredFiles = (data?.files || []).filter((f) => {
    const q = fileSearch.trim().toLowerCase();
    const matchesSearch =
      !q ||
      f.display_name.toLowerCase().includes(q) ||
      f.original_filename.toLowerCase().includes(q) ||
      (f.owner_name || "").toLowerCase().includes(q) ||
      (f.subject || "").toLowerCase().includes(q);
    const matchesVis =
      fileVisibilityFilter === "all" || f.visibility === fileVisibilityFilter;
    return matchesSearch && matchesVis;
  });

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-border pb-4">
        <div>
          <div className="flex items-center gap-2">
            <HardDrive className="h-5 w-5 text-accent" />
            <h2 className="font-heading text-xl font-bold text-foreground">
              Cloudflare R2 Storage Console
            </h2>
          </div>
          <p className="text-xs text-muted-foreground mt-0.5">
            Bucket binding: <code className="font-mono text-foreground">NOTES_BUCKET</code> →{" "}
            <strong className="text-foreground">{data?.bucketName || "studyspark-notes"}</strong>
          </p>
        </div>
        <Button size="sm" variant="outline" onClick={() => refetch()} className="h-8 text-xs gap-1.5">
          <RefreshCw className="h-3.5 w-3.5" /> Refresh Telemetry
        </Button>
      </div>

      {isLoading ? (
        <div className="py-16 flex flex-col items-center justify-center gap-2 text-xs text-muted-foreground">
          <Loader2 className="h-6 w-6 animate-spin text-accent" />
          <span>Loading Cloudflare R2 analytics &amp; quotas...</span>
        </div>
      ) : isError ? (
        <div className="rounded-2xl border border-amber-500/30 bg-amber-500/10 p-5 text-xs space-y-1.5">
          <div className="flex items-center gap-2 font-bold text-foreground">
            <AlertTriangle className="h-4 w-4 text-amber-500" />
            <span>Worker R2 Storage Endpoint Required</span>
          </div>
          <p className="text-muted-foreground">
            {(error as Error)?.message ||
              "Admin storage console queries /api/admin/storage/overview on your Cloudflare Worker."}
          </p>
        </div>
      ) : data ? (
        <>
          {/* KPI Summary Cards */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="rounded-2xl border border-border bg-card p-5 shadow-xs">
              <p className="text-xs text-muted-foreground font-semibold">Total R2 Storage Used</p>
              <p className="font-heading text-2xl font-bold text-foreground mt-1 tabular-nums">
                {formatStorageBytes(data.totalUsedBytes)}
              </p>
              <p className="text-[11px] text-muted-foreground mt-1.5 tabular-nums">
                Limit: {formatStorageBytes(data.settings.platform_quota_bytes)}
              </p>
            </div>
            <div className="rounded-2xl border border-border bg-card p-5 shadow-xs">
              <p className="text-xs text-muted-foreground font-semibold">Stored R2 Objects</p>
              <p className="font-heading text-2xl font-bold text-foreground mt-1 tabular-nums">
                {data.totalFilesCount}
              </p>
              <p className="text-[11px] text-muted-foreground mt-1.5 tabular-nums">
                {data.publicFilesCount} public • {data.privateFilesCount} private
              </p>
            </div>
            <div className="rounded-2xl border border-border bg-card p-5 shadow-xs">
              <p className="text-xs text-muted-foreground font-semibold">Active Uploaders</p>
              <p className="font-heading text-2xl font-bold text-foreground mt-1 tabular-nums">
                {data.activeUploadersCount}
              </p>
              <p className="text-[11px] text-accent mt-1.5">Students with R2 files</p>
            </div>
            <div className="rounded-2xl border border-border bg-card p-5 shadow-xs">
              <p className="text-xs text-muted-foreground font-semibold">Default Limits</p>
              <p className="font-heading text-2xl font-bold text-accent mt-1 tabular-nums">
                {formatStorageBytes(data.settings.max_file_size_bytes)}
              </p>
              <p className="text-[11px] text-muted-foreground mt-1.5 tabular-nums">
                Student cap: {formatStorageBytes(data.settings.default_user_quota_bytes)}
              </p>
            </div>
          </div>

          {/* Global Limits Form */}
          <form
            onSubmit={handleSaveGlobalLimits}
            className="rounded-2xl border border-border bg-card p-5 shadow-xs space-y-4"
          >
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-heading text-sm font-bold text-foreground flex items-center gap-2">
                  <Database className="h-4 w-4 text-accent" /> Global Upload &amp; Quota Policies
                </h3>
                <p className="text-[11px] text-muted-foreground">
                  Enforced server-side by Cloudflare Worker before writing to <code className="font-mono">studyspark-notes</code>.
                </p>
              </div>
              <Button
                type="submit"
                size="sm"
                disabled={savingLimits}
                className="gradient-spark text-spark-foreground border-0 text-xs h-8 gap-1.5"
              >
                <Save className="h-3.5 w-3.5" />
                {savingLimits ? "Saving..." : "Save Policy"}
              </Button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-foreground">
                  Max File Upload Size (MB)
                </label>
                <input
                  type="number"
                  min={1}
                  max={500}
                  value={maxFileMb}
                  onChange={(e) => setMaxFileMb(e.target.value)}
                  className="h-9 w-full rounded-lg border border-input bg-background px-3 text-xs tabular-nums text-foreground"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-foreground">
                  Default Student Quota (MB)
                </label>
                <input
                  type="number"
                  min={10}
                  max={50000}
                  value={defaultQuotaMb}
                  onChange={(e) => setDefaultQuotaMb(e.target.value)}
                  className="h-9 w-full rounded-lg border border-input bg-background px-3 text-xs tabular-nums text-foreground"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-foreground">
                  Platform Storage Target (GB)
                </label>
                <input
                  type="number"
                  min={1}
                  max={10000}
                  value={platformLimitGb}
                  onChange={(e) => setPlatformLimitGb(e.target.value)}
                  className="h-9 w-full rounded-lg border border-input bg-background px-3 text-xs tabular-nums text-foreground"
                />
              </div>
            </div>
          </form>

          {/* Sub-Tabs */}
          <div className="inline-flex rounded-xl bg-secondary p-1">
            <button
              type="button"
              onClick={() => setSubTab("students")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold cursor-pointer ${
                subTab === "students" ? "bg-card text-foreground shadow-xs" : "text-muted-foreground"
              }`}
            >
              <Users className="h-3.5 w-3.5" /> Students &amp; Quotas ({data.users.length})
            </button>
            <button
              type="button"
              onClick={() => setSubTab("files")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold cursor-pointer ${
                subTab === "files" ? "bg-card text-foreground shadow-xs" : "text-muted-foreground"
              }`}
            >
              <FileText className="h-3.5 w-3.5" /> All &amp; Largest Files ({data.files.length})
            </button>
            <button
              type="button"
              onClick={() => setSubTab("logs")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold cursor-pointer ${
                subTab === "logs" ? "bg-card text-foreground shadow-xs" : "text-muted-foreground"
              }`}
            >
              <History className="h-3.5 w-3.5" /> Audit Logs ({data.auditLogs.length})
            </button>
          </div>

          {/* Sub-tab 1: Students & Quotas */}
          {subTab === "students" && (
            <div className="rounded-2xl border border-border bg-card p-5 shadow-xs space-y-4">
              <div className="relative max-w-md">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
                <input
                  value={studentSearch}
                  onChange={(e) => setStudentSearch(e.target.value)}
                  placeholder="Filter student by name, email, or SSID..."
                  className="h-9 w-full rounded-lg border border-input bg-background pl-8 pr-3 text-xs text-foreground"
                />
              </div>

              <div className="space-y-2.5">
                {filteredStudents.map((s) => {
                  const pct = Math.min(100, Math.round((s.used_bytes / Math.max(1, s.quota_bytes)) * 100));
                  const defaultMbStr = String(Math.round(s.quota_bytes / (1024 * 1024)));
                  const draftVal = quotaDraftsMb[s.user_id] ?? defaultMbStr;

                  return (
                    <div
                      key={s.user_id}
                      className="rounded-xl border border-border bg-secondary/20 p-3.5 flex flex-col lg:flex-row lg:items-center justify-between gap-3 text-xs"
                    >
                      <div className="min-w-0 flex-1 space-y-1.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-bold text-foreground">{s.full_name}</span>
                          {s.ssid && (
                            <span className="rounded bg-secondary px-1.5 py-0.5 font-mono text-[10px] font-bold text-foreground">
                              {s.ssid}
                            </span>
                          )}
                          {s.has_custom_quota && (
                            <span className="rounded bg-accent/10 px-1.5 py-0.5 text-[10px] font-semibold text-accent">
                              Custom Override
                            </span>
                          )}
                          <span className="text-muted-foreground truncate">{s.email}</span>
                        </div>
                        <div className="flex items-center gap-3">
                          <div className="h-2 flex-1 max-w-xs rounded-full bg-secondary overflow-hidden">
                            <div
                              className={`h-full rounded-full ${pct >= 90 ? "bg-destructive" : "bg-accent"}`}
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                          <span className="font-mono text-[11px] text-muted-foreground tabular-nums">
                            {formatStorageBytes(s.used_bytes)} / {formatStorageBytes(s.quota_bytes)} • {s.file_count} files
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <input
                          type="number"
                          min={5}
                          value={draftVal}
                          onChange={(e) =>
                            setQuotaDraftsMb((prev) => ({ ...prev, [s.user_id]: e.target.value }))
                          }
                          className="h-8 w-24 rounded-lg border border-input bg-background px-2 text-xs tabular-nums"
                          title="Quota in MB"
                        />
                        <span className="text-[11px] text-muted-foreground">MB</span>
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={savingQuotaUser === s.user_id}
                          onClick={() => handleSaveUserQuota(s.user_id, false)}
                          className="h-8 text-xs"
                        >
                          Set
                        </Button>
                        {s.has_custom_quota && (
                          <Button
                            size="sm"
                            variant="ghost"
                            disabled={savingQuotaUser === s.user_id}
                            onClick={() => handleSaveUserQuota(s.user_id, true)}
                            className="h-8 text-xs text-muted-foreground"
                            title="Reset to default quota"
                          >
                            <RotateCcw className="h-3.5 w-3.5" />
                          </Button>
                        )}
                      </div>
                    </div>
                  );
                })}
                {filteredStudents.length === 0 && (
                  <p className="text-xs text-muted-foreground text-center py-8">
                    No matching students found.
                  </p>
                )}
              </div>
            </div>
          )}

          {/* Sub-tab 2: All & Largest Files */}
          {subTab === "files" && (
            <div className="space-y-4">
              {data.largestFiles.length > 0 && (
                <div className="rounded-2xl border border-border bg-card p-5 shadow-xs space-y-2.5">
                  <h3 className="font-heading text-xs font-bold uppercase tracking-wider text-muted-foreground">
                    Largest Files in studyspark-notes
                  </h3>
                  <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                    {data.largestFiles.slice(0, 6).map((f) => (
                      <div
                        key={f.id}
                        className="rounded-xl border border-border bg-secondary/25 p-3 text-xs flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <p className="font-semibold text-foreground truncate">{f.display_name}</p>
                          <p className="text-[11px] text-muted-foreground truncate">
                            {f.owner_name || f.user_id}
                          </p>
                        </div>
                        <span className="shrink-0 font-mono font-bold text-accent tabular-nums">
                          {formatStorageBytes(f.size_bytes)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="rounded-2xl border border-border bg-card p-5 shadow-xs space-y-4">
                <div className="flex flex-col sm:flex-row gap-2 justify-between">
                  <div className="relative flex-1 max-w-md">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
                    <input
                      value={fileSearch}
                      onChange={(e) => setFileSearch(e.target.value)}
                      placeholder="Search by file name, uploader, or subject..."
                      className="h-9 w-full rounded-lg border border-input bg-background pl-8 pr-3 text-xs text-foreground"
                    />
                  </div>
                  <select
                    value={fileVisibilityFilter}
                    onChange={(e) => setFileVisibilityFilter(e.target.value as any)}
                    className="h-9 rounded-lg border border-input bg-background px-3 text-xs text-foreground"
                  >
                    <option value="all">All Visibility</option>
                    <option value="private">Private Only</option>
                    <option value="public">Public Only</option>
                  </select>
                </div>

                <div className="space-y-2">
                  {filteredFiles.map((f) => {
                    const verified = headResults[f.id];
                    return (
                      <div
                        key={f.id}
                        className="rounded-xl border border-border bg-secondary/20 p-3.5 flex flex-col lg:flex-row lg:items-center justify-between gap-3 text-xs"
                      >
                        <div className="min-w-0 space-y-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="font-bold text-foreground truncate">{f.display_name}</span>
                            <span className="rounded bg-accent/10 px-1.5 py-0.5 text-[10px] font-semibold text-accent">
                              {f.subject}
                            </span>
                            <span className="rounded bg-secondary px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground">
                              {f.visibility}
                            </span>
                            {verified === true && (
                              <span className="inline-flex items-center gap-1 rounded bg-emerald-500/10 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-600">
                                <CheckCircle2 className="h-3 w-3" /> In R2
                              </span>
                            )}
                            {verified === false && (
                              <span className="inline-flex items-center gap-1 rounded bg-destructive/10 px-1.5 py-0.5 text-[10px] font-semibold text-destructive">
                                <AlertTriangle className="h-3 w-3" /> Missing in R2
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] text-muted-foreground truncate">
                            {f.original_filename} •{" "}
                            <span className="tabular-nums">{formatStorageBytes(f.size_bytes)}</span> •
                            Owner: {f.owner_name || f.user_id} • Key:{" "}
                            <code className="font-mono text-[10px]">{f.storage_key}</code>
                          </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                          <Button
                            size="sm"
                            variant="outline"
                            className="h-7 text-[11px] gap-1"
                            disabled={checkingHeadId === f.id}
                            onClick={() => handleVerifyR2Object(f.id)}
                          >
                            <ShieldCheck className="h-3 w-3 text-accent" />
                            {checkingHeadId === f.id ? "Checking..." : "Verify R2"}
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            className="h-7 text-[11px] gap-1"
                            onClick={() => openFilePreview(f)}
                          >
                            <Eye className="h-3 w-3" /> Preview
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            className="h-7 text-[11px] gap-1"
                            onClick={() =>
                              downloadNoteDocument(
                                `/api/files/${f.id}/content`,
                                f.original_filename,
                                f.display_name
                              )
                            }
                          >
                            <Download className="h-3 w-3" />
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            className="h-7 text-[11px] gap-1"
                            onClick={() => handleToggleFileVisibility(f)}
                          >
                            {f.visibility === "public" ? (
                              <Lock className="h-3 w-3" />
                            ) : (
                              <Globe className="h-3 w-3" />
                            )}
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            disabled={deletingFileId === f.id}
                            className="h-7 text-[11px] text-destructive hover:bg-destructive/10"
                            onClick={() => handleAdminDeleteFile(f)}
                          >
                            <Trash2 className="h-3 w-3" />
                          </Button>
                        </div>
                      </div>
                    );
                  })}
                  {filteredFiles.length === 0 && (
                    <p className="text-xs text-muted-foreground text-center py-8">
                      No stored files match your filters.
                    </p>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Sub-tab 3: Audit Logs */}
          {subTab === "logs" && (
            <div className="rounded-2xl border border-border bg-card p-5 shadow-xs space-y-2.5">
              {data.auditLogs.length === 0 ? (
                <p className="text-xs text-muted-foreground text-center py-8">
                  No storage audit events recorded yet.
                </p>
              ) : (
                data.auditLogs.map((log) => {
                  const details = (log.details || {}) as Record<string, unknown>;
                  const fileName =
                    typeof details.display_name === "string"
                      ? details.display_name
                      : log.file_id || "Storage Policy";
                  const fileSizeBytes =
                    typeof details.size_bytes === "number" ? details.size_bytes : undefined;
                  return (
                    <div
                      key={log.id}
                      className="rounded-xl border border-border bg-secondary/20 px-3.5 py-2.5 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <span className="inline-block rounded bg-accent/10 px-1.5 py-0.5 font-mono text-[10px] font-bold uppercase text-accent mr-2">
                          {log.action}
                        </span>
                        <span className="font-semibold text-foreground">{fileName}</span>
                        {typeof fileSizeBytes === "number" && (
                          <span className="text-muted-foreground ml-2 tabular-nums">
                            ({formatStorageBytes(fileSizeBytes)})
                          </span>
                        )}
                        {log.storage_key && (
                          <p className="text-[10px] font-mono text-muted-foreground truncate mt-0.5">
                            {log.storage_key} • Actor: {log.actor_user_id || "system"}
                          </p>
                        )}
                      </div>
                      <span className="text-[11px] text-muted-foreground shrink-0">
                        {new Date(log.created_at).toLocaleString()}
                      </span>
                    </div>
                  );
                })
              )}
            </div>
          )}
        </>
      ) : null}

      <DocumentViewerModal
        note={previewNote}
        isOpen={!!previewNote}
        onClose={() => setPreviewNote(null)}
      />
    </div>
  );
}
