import { useState, useRef } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import {
  Cloud,
  Upload,
  FolderOpen,
  Search,
  Lock,
  Globe,
  Eye,
  Download,
  Trash2,
  Edit3,
  Check,
  X,
  FileText,
  AlertTriangle,
  HardDrive,
  RefreshCw,
  Loader2,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import {
  listStudyFiles,
  uploadFileToR2,
  updateStudyFileMetadata,
  deleteStudyFile,
  formatStorageBytes,
} from "@/utils/r2Storage";
import { downloadNoteDocument } from "@/utils/fileUtils";
import { DocumentViewerModal } from "@/components/DocumentViewerModal";
import type { FileVisibility, NoteItem, StudyFileItem } from "@/integrations/supabase/domainTypes";

const SUBJECT_OPTIONS = [
  "General",
  "Physics",
  "Chemistry",
  "Mathematics",
  "Biology",
  "Computer Science",
  "English",
  "Nepali",
  "Economics",
  "Accountancy",
  "Other",
];

const CATEGORY_OPTIONS = ["Notes", "Assignment", "Lab Manual", "Past Paper", "Reference"];

export function StudentFileVault() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [scope, setScope] = useState<"mine" | "public">("mine");
  const [search, setSearch] = useState("");
  const [filterSubject, setFilterSubject] = useState("All");
  const [filterCategory, setFilterCategory] = useState("All");
  const [filterFolder, setFilterFolder] = useState("All");
  const [filterVisibility, setFilterVisibility] = useState("all");
  const [page, setPage] = useState(1);

  // Upload states
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [displayName, setDisplayName] = useState("");
  const [subject, setSubject] = useState("Physics");
  const [category, setCategory] = useState("Notes");
  const [folderName, setFolderName] = useState("Root");
  const [description, setDescription] = useState("");
  const [visibility, setVisibility] = useState<FileVisibility>("private");
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [isDragging, setIsDragging] = useState(false);

  // Edit/Preview/Delete states
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
  const [editFolder, setEditFolder] = useState("Root");
  const [editSubject, setEditSubject] = useState("General");
  const [editVisibility, setEditVisibility] = useState<FileVisibility>("private");
  const [savingEdit, setSavingEdit] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [previewNote, setPreviewNote] = useState<NoteItem | null>(null);

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: [
      "student-r2-files",
      scope,
      search,
      filterSubject,
      filterCategory,
      filterFolder,
      filterVisibility,
      page,
    ],
    queryFn: () =>
      listStudyFiles({
        scope,
        search: search.trim() || undefined,
        subject: filterSubject !== "All" ? filterSubject : undefined,
        category: filterCategory !== "All" ? filterCategory : undefined,
        folder: filterFolder !== "All" ? filterFolder : undefined,
        visibility: filterVisibility !== "all" ? filterVisibility : undefined,
        page,
        limit: 12,
      }),
  });

  const files = data?.files || [];
  const total = data?.total || 0;
  const folders = data?.folders || ["Root"];
  const quota = data?.quota;
  const totalPages = Math.max(1, Math.ceil(total / 12));

  const usedPercent = quota
    ? Math.min(100, Math.round((quota.usedBytes / Math.max(1, quota.quotaBytes)) * 100))
    : 0;
  const isNearQuota = usedPercent >= 80 && usedPercent < 100;
  const isQuotaFull = Boolean(quota && quota.remainingBytes <= 0);

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedFile) {
      toast({ variant: "destructive", title: "Select a file first" });
      return;
    }
    if (quota && selectedFile.size > quota.maxFileSizeBytes) {
      toast({
        variant: "destructive",
        title: "File exceeds max upload limit",
        description: `Max file size is ${formatStorageBytes(quota.maxFileSizeBytes)}.`,
      });
      return;
    }
    if (quota && selectedFile.size > quota.remainingBytes) {
      toast({
        variant: "destructive",
        title: "Storage quota exceeded",
        description: `Only ${formatStorageBytes(quota.remainingBytes)} remaining in your vault.`,
      });
      return;
    }

    setUploading(true);
    setUploadProgress(5);
    try {
      await uploadFileToR2(
        selectedFile,
        {
          displayName: displayName.trim() || selectedFile.name,
          subject,
          category,
          folderName: folderName.trim() || "Root",
          description: description.trim(),
          visibility,
        },
        (pct) => setUploadProgress(pct)
      );
      toast({
        title: "Uploaded to StudySpark R2 Vault",
        description: `${displayName.trim() || selectedFile.name} stored securely (${visibility}).`,
      });
      setSelectedFile(null);
      setDisplayName("");
      setDescription("");
      setUploadProgress(0);
      if (fileInputRef.current) fileInputRef.current.value = "";
      queryClient.invalidateQueries({ queryKey: ["student-r2-files"] });
    } catch (err: any) {
      toast({
        variant: "destructive",
        title: "Upload failed",
        description: err?.message || "Could not upload file to Cloudflare R2.",
      });
    } finally {
      setUploading(false);
    }
  };

  const openPreview = (f: StudyFileItem) => {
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
      uploader_name: f.owner_name || "StudySpark Student",
      is_approved: f.visibility === "public",
      created_at: f.created_at,
    });
  };

  const startEditing = (f: StudyFileItem) => {
    setEditingId(f.id);
    setEditName(f.display_name);
    setEditFolder(f.folder_name || "Root");
    setEditSubject(f.subject || "General");
    setEditVisibility(f.visibility);
  };

  const handleSaveEdit = async (fileId: string) => {
    if (!editName.trim()) return;
    setSavingEdit(true);
    try {
      await updateStudyFileMetadata(fileId, {
        display_name: editName.trim(),
        folder_name: editFolder.trim() || "Root",
        subject: editSubject,
        visibility: editVisibility,
      });
      toast({ title: "File details updated" });
      setEditingId(null);
      queryClient.invalidateQueries({ queryKey: ["student-r2-files"] });
    } catch (err: any) {
      toast({ variant: "destructive", title: "Update failed", description: err.message });
    } finally {
      setSavingEdit(false);
    }
  };

  const handleToggleVisibility = async (f: StudyFileItem) => {
    const nextVis: FileVisibility = f.visibility === "public" ? "private" : "public";
    try {
      await updateStudyFileMetadata(f.id, { visibility: nextVis });
      toast({
        title: `File is now ${nextVis === "public" ? "Public" : "Private"}`,
        description:
          nextVis === "public"
            ? "Verified students can preview & download this file."
            : "Only you and admins can access this file.",
      });
      queryClient.invalidateQueries({ queryKey: ["student-r2-files"] });
    } catch (err: any) {
      toast({ variant: "destructive", title: "Could not change visibility", description: err.message });
    }
  };

  const handleDelete = async (f: StudyFileItem) => {
    setDeletingId(f.id);
    try {
      await deleteStudyFile(f.id);
      toast({ title: "File deleted from Cloudflare R2", description: f.display_name });
      queryClient.invalidateQueries({ queryKey: ["student-r2-files"] });
    } catch (err: any) {
      toast({ variant: "destructive", title: "Delete failed", description: err.message });
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header + Quota Meter */}
      <div className="rounded-2xl border border-border bg-card p-5 sm:p-6 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <Cloud className="h-5 w-5 text-accent" />
              <h2 className="font-heading text-xl font-bold text-foreground">
                Study Files Vault
              </h2>
            </div>
            <p className="text-xs text-muted-foreground mt-0.5">
              Encrypted private storage &amp; public study resource sharing powered by Cloudflare R2.
            </p>
          </div>
          <Button
            size="sm"
            variant="outline"
            onClick={() => refetch()}
            className="h-8 text-xs gap-1.5 self-start sm:self-auto"
          >
            <RefreshCw className="h-3.5 w-3.5" /> Refresh
          </Button>
        </div>

        {/* Live Storage Quota Meter */}
        <div className="rounded-xl border border-border bg-secondary/35 p-4 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2 font-semibold text-foreground">
              <HardDrive className="h-4 w-4 text-accent" />
              <span>Personal R2 Quota Usage</span>
            </div>
            <span className="font-mono font-bold text-foreground tabular-nums">
              {quota
                ? `${formatStorageBytes(quota.usedBytes)} / ${formatStorageBytes(quota.quotaBytes)} (${usedPercent}%)`
                : "Loading quota..."}
            </span>
          </div>

          <div className="h-2.5 w-full rounded-full bg-secondary overflow-hidden border border-border/60">
            <div
              className={`h-full rounded-full transition-all duration-300 ${
                isQuotaFull
                  ? "bg-destructive"
                  : isNearQuota
                  ? "bg-amber-500"
                  : "bg-accent"
              }`}
              style={{ width: `${usedPercent}%` }}
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-muted-foreground">
            <span>
              Remaining:{" "}
              <strong className="text-foreground tabular-nums">
                {quota ? formatStorageBytes(quota.remainingBytes) : "—"}
              </strong>
            </span>
            <span>
              Max per file:{" "}
              <strong className="text-foreground tabular-nums">
                {quota ? formatStorageBytes(quota.maxFileSizeBytes) : "25 MB"}
              </strong>{" "}
              • Allowed: PDF, DOC/DOCX, PPT/PPTX, JPG, PNG, WebP, GIF
            </span>
          </div>

          {(isNearQuota || isQuotaFull) && (
            <div
              className={`flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium ${
                isQuotaFull
                  ? "bg-destructive/10 text-destructive border border-destructive/20"
                  : "bg-amber-500/10 text-amber-600 border border-amber-500/20"
              }`}
            >
              <AlertTriangle className="h-4 w-4 shrink-0" />
              <span>
                {isQuotaFull
                  ? "Your storage quota is full. Delete older files or ask an admin to raise your quota."
                  : "You have used over 80% of your personal R2 storage quota."}
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Upload Form */}
      <form
        onSubmit={handleUpload}
        className="rounded-2xl border border-border bg-card p-5 sm:p-6 shadow-xs space-y-4"
      >
        <div className="flex items-center justify-between border-b border-border pb-3">
          <h3 className="font-heading text-sm font-bold text-foreground flex items-center gap-2">
            <Upload className="h-4 w-4 text-accent" /> Upload Document to R2 Vault
          </h3>
          <span className="text-[11px] text-muted-foreground">
            Private by default • Switchable anytime
          </span>
        </div>

        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setIsDragging(false);
            const dropped = e.dataTransfer.files?.[0];
            if (dropped) {
              setSelectedFile(dropped);
              if (!displayName) setDisplayName(dropped.name.replace(/\.[^.]+$/, ""));
            }
          }}
          onClick={() => !uploading && fileInputRef.current?.click()}
          className={`rounded-xl border-2 border-dashed p-5 text-center cursor-pointer transition-colors ${
            isDragging
              ? "border-accent bg-accent/10"
              : "border-border hover:border-accent/50 hover:bg-secondary/30"
          }`}
        >
          <input
            ref={fileInputRef}
            type="file"
            disabled={uploading}
            accept=".pdf,.doc,.docx,.ppt,.pptx,.jpg,.jpeg,.png,.webp,.gif"
            onChange={(e) => {
              const chosen = e.target.files?.[0] || null;
              setSelectedFile(chosen);
              if (chosen && !displayName) {
                setDisplayName(chosen.name.replace(/\.[^.]+$/, ""));
              }
            }}
            className="hidden"
          />
          {selectedFile ? (
            <div className="flex items-center justify-center gap-3 text-xs">
              <FileText className="h-5 w-5 text-accent shrink-0" />
              <div className="text-left">
                <p className="font-bold text-foreground">{selectedFile.name}</p>
                <p className="text-muted-foreground tabular-nums">
                  {formatStorageBytes(selectedFile.size)}
                </p>
              </div>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setSelectedFile(null);
                }}
                className="p-1 rounded-lg hover:bg-destructive/10 text-muted-foreground hover:text-destructive"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          ) : (
            <div className="space-y-1">
              <Upload className="h-6 w-6 text-accent mx-auto" />
              <p className="text-xs font-semibold text-foreground">
                Drop a file here or click to browse
              </p>
              <p className="text-[11px] text-muted-foreground">
                PDF, Word, PowerPoint, and study note images up to{" "}
                {quota ? formatStorageBytes(quota.maxFileSizeBytes) : "25 MB"}
              </p>
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div>
            <label className="mb-1 block text-[11px] font-semibold text-foreground">
              Display Name
            </label>
            <input
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder="e.g. Wave Optics Summary"
              className="h-9 w-full rounded-lg border border-input bg-background px-3 text-xs text-foreground"
            />
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-semibold text-foreground">
              Subject
            </label>
            <select
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              className="h-9 w-full rounded-lg border border-input bg-background px-2.5 text-xs text-foreground"
            >
              {SUBJECT_OPTIONS.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-semibold text-foreground">
              Category &amp; Folder
            </label>
            <div className="flex gap-1.5">
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="h-9 w-1/2 rounded-lg border border-input bg-background px-2 text-xs text-foreground"
              >
                {CATEGORY_OPTIONS.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
              <input
                value={folderName}
                onChange={(e) => setFolderName(e.target.value)}
                placeholder="Folder"
                className="h-9 w-1/2 rounded-lg border border-input bg-background px-2.5 text-xs text-foreground"
              />
            </div>
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-semibold text-foreground">
              Access Visibility
            </label>
            <select
              value={visibility}
              onChange={(e) => setVisibility(e.target.value as FileVisibility)}
              className="h-9 w-full rounded-lg border border-input bg-background px-2.5 text-xs text-foreground"
            >
              <option value="private">Private (Only Me)</option>
              <option value="public">Public (StudySpark Peers)</option>
            </select>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
          <input
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Optional description or chapter tags..."
            className="flex-1 h-9 rounded-lg border border-input bg-background px-3 text-xs text-foreground"
          />
          <Button
            type="submit"
            disabled={uploading || !selectedFile || isQuotaFull}
            className="gradient-spark text-spark-foreground border-0 h-9 text-xs font-semibold px-5 gap-1.5"
          >
            {uploading ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                Uploading {uploadProgress}%
              </>
            ) : (
              <>
                <Upload className="h-3.5 w-3.5" />
                Upload to R2
              </>
            )}
          </Button>
        </div>
      </form>

      {/* Filters + Scope Toggle */}
      <div className="rounded-2xl border border-border bg-card p-5 shadow-xs space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="inline-flex rounded-xl bg-secondary p-1 self-start">
            <button
              type="button"
              onClick={() => {
                setScope("mine");
                setPage(1);
              }}
              className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                scope === "mine"
                  ? "bg-card text-foreground shadow-xs"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              My Vault Files
            </button>
            <button
              type="button"
              onClick={() => {
                setScope("public");
                setPage(1);
              }}
              className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                scope === "public"
                  ? "bg-card text-foreground shadow-xs"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              Shared Public Library
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2 flex-1 lg:max-w-3xl">
            <div className="relative">
              <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
              <input
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="Search file name..."
                className="h-9 w-full rounded-lg border border-input bg-background pl-8 pr-2.5 text-xs text-foreground"
              />
            </div>

            <select
              value={filterSubject}
              onChange={(e) => {
                setFilterSubject(e.target.value);
                setPage(1);
              }}
              className="h-9 rounded-lg border border-input bg-background px-2.5 text-xs text-foreground"
            >
              <option value="All">All Subjects</option>
              {SUBJECT_OPTIONS.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>

            <select
              value={filterFolder}
              onChange={(e) => {
                setFilterFolder(e.target.value);
                setPage(1);
              }}
              className="h-9 rounded-lg border border-input bg-background px-2.5 text-xs text-foreground"
            >
              <option value="All">All Folders</option>
              {folders.map((folder) => (
                <option key={folder} value={folder}>
                  {folder}
                </option>
              ))}
            </select>

            <select
              value={filterVisibility}
              onChange={(e) => {
                setFilterVisibility(e.target.value);
                setPage(1);
              }}
              disabled={scope === "public"}
              className="h-9 rounded-lg border border-input bg-background px-2.5 text-xs text-foreground disabled:opacity-50"
            >
              <option value="all">All Visibility</option>
              <option value="private">Private Only</option>
              <option value="public">Public Only</option>
            </select>
          </div>
        </div>

        {/* File List */}
        {isLoading ? (
          <div className="py-12 text-center text-xs text-muted-foreground flex flex-col items-center gap-2">
            <Loader2 className="h-6 w-6 animate-spin text-accent" />
            <span>Loading StudySpark R2 vault...</span>
          </div>
        ) : isError ? (
          <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-5 text-xs text-foreground space-y-1">
            <p className="font-bold">R2 Storage Endpoint Notice</p>
            <p className="text-muted-foreground">
              {(error as Error)?.message ||
                "File vault endpoints require Cloudflare Workers R2 (NOTES_BUCKET) binding."}
            </p>
          </div>
        ) : files.length === 0 ? (
          <div className="rounded-xl border border-dashed border-border p-10 text-center text-xs text-muted-foreground space-y-2">
            <FolderOpen className="h-9 w-9 mx-auto text-muted-foreground opacity-50" />
            <p className="font-semibold text-foreground">
              No files found in {scope === "mine" ? "your vault" : "public shared files"}
            </p>
            <p>Upload a document above or adjust your search and folder filters.</p>
          </div>
        ) : (
          <div className="grid gap-3 md:grid-cols-2">
            {files.map((f) => {
              const isEditing = editingId === f.id;
              const isOwner = scope === "mine";
              return (
                <div
                  key={f.id}
                  className="rounded-xl border border-border bg-secondary/20 p-4 flex flex-col justify-between gap-3"
                >
                  {isEditing ? (
                    <div className="space-y-2 text-xs">
                      <input
                        value={editName}
                        onChange={(e) => setEditName(e.target.value)}
                        className="h-8 w-full rounded-lg border border-input bg-background px-2.5 text-xs text-foreground"
                        placeholder="Display name"
                      />
                      <div className="grid grid-cols-3 gap-2">
                        <select
                          value={editSubject}
                          onChange={(e) => setEditSubject(e.target.value)}
                          className="h-8 rounded-lg border border-input bg-background px-2 text-xs"
                        >
                          {SUBJECT_OPTIONS.map((s) => (
                            <option key={s} value={s}>
                              {s}
                            </option>
                          ))}
                        </select>
                        <input
                          value={editFolder}
                          onChange={(e) => setEditFolder(e.target.value)}
                          placeholder="Folder"
                          className="h-8 rounded-lg border border-input bg-background px-2 text-xs"
                        />
                        <select
                          value={editVisibility}
                          onChange={(e) => setEditVisibility(e.target.value as FileVisibility)}
                          className="h-8 rounded-lg border border-input bg-background px-2 text-xs"
                        >
                          <option value="private">Private</option>
                          <option value="public">Public</option>
                        </select>
                      </div>
                      <div className="flex justify-end gap-2 pt-1">
                        <Button
                          size="sm"
                          variant="ghost"
                          className="h-7 text-xs"
                          onClick={() => setEditingId(null)}
                        >
                          Cancel
                        </Button>
                        <Button
                          size="sm"
                          disabled={savingEdit}
                          className="h-7 text-xs gradient-spark text-spark-foreground border-0"
                          onClick={() => handleSaveEdit(f.id)}
                        >
                          <Check className="h-3 w-3 mr-1" /> Save
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <>
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5 mb-1">
                            <span className="rounded bg-accent/10 px-2 py-0.5 text-[10px] font-bold text-accent">
                              {f.subject}
                            </span>
                            <span className="rounded bg-secondary px-2 py-0.5 text-[10px] font-medium text-muted-foreground">
                              {f.folder_name}
                            </span>
                            <span
                              className={`inline-flex items-center gap-1 rounded px-2 py-0.5 text-[10px] font-semibold ${
                                f.visibility === "public"
                                  ? "bg-emerald-500/10 text-emerald-600"
                                  : "bg-slate-500/10 text-muted-foreground"
                              }`}
                            >
                              {f.visibility === "public" ? (
                                <Globe className="h-2.5 w-2.5" />
                              ) : (
                                <Lock className="h-2.5 w-2.5" />
                              )}
                              {f.visibility === "public" ? "Public" : "Private"}
                            </span>
                          </div>
                          <h4 className="font-heading font-bold text-sm text-foreground truncate">
                            {f.display_name}
                          </h4>
                          <p className="text-[11px] text-muted-foreground truncate mt-0.5">
                            {f.original_filename} •{" "}
                            <span className="tabular-nums">
                              {formatStorageBytes(f.size_bytes)}
                            </span>{" "}
                            • {new Date(f.created_at).toLocaleDateString()}
                          </p>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-border/70">
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-7 text-[11px] px-2.5 gap-1"
                          onClick={() => openPreview(f)}
                        >
                          <Eye className="h-3 w-3 text-accent" /> Preview
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-7 text-[11px] px-2.5 gap-1"
                          onClick={() =>
                            downloadNoteDocument(
                              `/api/files/${f.id}/content`,
                              f.original_filename,
                              f.display_name
                            )
                          }
                        >
                          <Download className="h-3 w-3" /> Download
                        </Button>

                        {isOwner && (
                          <>
                            <Button
                              size="sm"
                              variant="ghost"
                              className="h-7 text-[11px] px-2 gap-1"
                              onClick={() => handleToggleVisibility(f)}
                              title="Toggle Public / Private"
                            >
                              {f.visibility === "public" ? (
                                <>
                                  <Lock className="h-3 w-3" /> Make Private
                                </>
                              ) : (
                                <>
                                  <Globe className="h-3 w-3" /> Share Publicly
                                </>
                              )}
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              className="h-7 text-[11px] px-2"
                              onClick={() => startEditing(f)}
                              title="Rename / Move Folder"
                            >
                              <Edit3 className="h-3 w-3" />
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              disabled={deletingId === f.id}
                              className="h-7 text-[11px] px-2 text-destructive hover:bg-destructive/10 ml-auto"
                              onClick={() => handleDelete(f)}
                              title="Delete File"
                            >
                              {deletingId === f.id ? (
                                <Loader2 className="h-3 w-3 animate-spin" />
                              ) : (
                                <Trash2 className="h-3 w-3" />
                              )}
                            </Button>
                          </>
                        )}
                      </div>
                    </>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="flex items-center justify-between pt-2 border-t border-border text-xs text-muted-foreground">
            <span className="tabular-nums">
              Page {page} of {totalPages} ({total} files)
            </span>
            <div className="flex gap-1.5">
              <Button
                size="sm"
                variant="outline"
                className="h-7 px-2"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                <ChevronLeft className="h-3.5 w-3.5" />
              </Button>
              <Button
                size="sm"
                variant="outline"
                className="h-7 px-2"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              >
                <ChevronRight className="h-3.5 w-3.5" />
              </Button>
            </div>
          </div>
        )}
      </div>

      <DocumentViewerModal
        note={previewNote}
        isOpen={!!previewNote}
        onClose={() => setPreviewNote(null)}
      />
    </div>
  );
}
