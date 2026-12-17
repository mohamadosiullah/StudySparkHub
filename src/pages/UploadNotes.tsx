import { useState, useRef } from "react";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import {
  Upload,
  FileText,
  CheckCircle2,
  ArrowLeft,
  GraduationCap,
  AlertCircle,
  Loader2,
  X,
  FileCheck,
  Sparkles,
  RefreshCw,
  BookOpen,
  ShieldAlert,
  CopyX,
  Clock,
} from "lucide-react";
import { useNavigate, Link } from "react-router-dom";
import {
  addNote,
  addAdminNotification,
  awardNoteApprovedPoints,
  getNotesForDuplicateCheck,
} from "@/integrations/supabase/db";
import { EDUCATION_CLASSES, type NoteAiStatus } from "@/integrations/supabase/domainTypes";
import { motion, AnimatePresence } from "framer-motion";
import { uploadDocumentToStorage } from "@/utils/fileStorage";
import {
  analyzeNoteSubmission,
  type AnalyzeNoteResponse,
} from "@/utils/noteAnalysis";

const SUBJECTS = [
  "Physics",
  "Computer Science",
  "English",
  "Mathematics",
  "Chemistry",
  "Nepali",
  "Chemistry Lab",
  "Physics Lab",
  "Biology",
  "Botany",
  "Zoology",
  "Accountancy",
  "Economics",
  "Social Studies",
  "Other"
];

type UploadPhase =
  | "idle"
  | "analyzing"
  | "uploading"
  | "saving"
  | "success"
  | "rejected"
  | "duplicate"
  | "error";

const UploadNotes = () => {
  const { user, profile, isAdmin } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();

  const [subject, setSubject] = useState(SUBJECTS[0]);
  const [customSubject, setCustomSubject] = useState("");
  const [classLevel, setClassLevel] = useState(EDUCATION_CLASSES[10]);
  const [customClass, setCustomClass] = useState("");
  const [chapter, setChapter] = useState("");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [fileUrlInput, setFileUrlInput] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [visibility, setVisibility] = useState<"public" | "private">("public");
  const [category, setCategory] = useState("Notes");
  const [folderName, setFolderName] = useState("Root");

  const [uploadPhase, setUploadPhase] = useState<UploadPhase>("idle");
  const [uploadProgress, setUploadProgress] = useState(0);
  const [statusMessage, setStatusMessage] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const [analysisReport, setAnalysisReport] = useState<AnalyzeNoteResponse | null>(null);
  const [pointsAwarded, setPointsAwarded] = useState(false);
  const [createdNoteInfo, setCreatedNoteInfo] = useState<{
    id: string;
    title: string;
    subject: string;
    classLevel: string;
    aiStatus: NoteAiStatus;
  } | null>(null);

  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const isProcessing =
    uploadPhase === "analyzing" || uploadPhase === "uploading" || uploadPhase === "saving";

  if (!user) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4">
        <div className="text-center max-w-sm rounded-2xl border border-border bg-card p-8 shadow-sm">
          <FileText className="mx-auto mb-4 h-12 w-12 text-accent" />
          <h2 className="font-heading text-xl font-bold text-foreground mb-2">
            Authentication Required
          </h2>
          <p className="text-muted-foreground text-sm mb-6">
            Please log in or create a student account to upload and contribute subject notes.
          </p>
          <Button
            onClick={() => navigate("/auth")}
            className="w-full gradient-spark text-spark-foreground border-0 font-semibold"
          >
            Log In / Sign Up
          </Button>
        </div>
      </div>
    );
  }

  const finalSubject = subject === "Other" ? customSubject : subject;
  const finalClass =
    classLevel === "Other Higher Education" && customClass.trim()
      ? customClass.trim()
      : classLevel;

  const handleFileDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    if (isProcessing) return;
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      const droppedFile = e.dataTransfer.files[0];
      setFile(droppedFile);
      setFileUrlInput("");
    }
  };

  const formatFileSize = (bytes: number) => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  };

  const persistNoteSubmission = async (
    aiResult: AnalyzeNoteResponse | null,
    forcedAiStatus?: NoteAiStatus,
    forcedReason?: string
  ) => {
    let finalFileUrl = fileUrlInput.trim();
    let r2FileId: string | undefined;
    let r2StorageKey: string | undefined;
    const fileName = file ? file.name : "Document.pdf";

    if (file) {
      setUploadPhase("uploading");
      setUploadProgress(45);
      setStatusMessage("Uploading verified note document to Cloudflare R2...");
      const uploaded = await uploadDocumentToStorage(
        file,
        user.id,
        (percent, msg) => {
          setUploadProgress(Math.max(45, percent));
          setStatusMessage(msg);
        },
        {
          displayName: title.trim() || file.name,
          subject: finalSubject.trim(),
          category,
          folderName: folderName.trim() || "Root",
          description: description.trim() || aiResult?.extractedSummary || "",
          visibility,
        }
      );
      finalFileUrl = uploaded.fileUrl;
      r2FileId = uploaded.fileId;
      r2StorageKey = uploaded.storageKey;
    }

    setUploadPhase("saving");
    setUploadProgress(90);
    setStatusMessage("Saving note and updating reward ledger...");

    const resolvedStatus: NoteAiStatus =
      forcedAiStatus ||
      (aiResult?.verdict === "Approved"
        ? "Approved"
        : aiResult?.verdict === "Under AI Review"
        ? "Under AI Review"
        : isAdmin
        ? "Approved"
        : "Under AI Review");

    const isApproved = visibility === "public" && resolvedStatus === "Approved";
    const uploaderDisplayName =
      profile?.full_name ||
      (typeof user.user_metadata?.full_name === "string" ? user.user_metadata.full_name : "") ||
      user.email?.split("@")[0] ||
      "Student Contributor";

    const notePayload = {
      user_id: user.id,
      subject: finalSubject.trim(),
      chapter: chapter.trim() || aiResult?.detectedChapter || "General",
      title: title.trim(),
      class_level: finalClass,
      description: description.trim() || aiResult?.extractedSummary || "",
      file_url: finalFileUrl,
      ...(r2FileId ? { file_id: r2FileId } : {}),
      ...(r2StorageKey ? { storage_key: r2StorageKey } : {}),
      visibility,
      file_name: fileName,
      ...(file ? { file_size: file.size } : {}),
      uploader_name: uploaderDisplayName,
      is_approved: isApproved,
      ai_status: resolvedStatus,
      ...(aiResult?.fileHash ? { file_hash: aiResult.fileHash } : {}),
      ...(aiResult?.textFingerprint ? { text_fingerprint: aiResult.textFingerprint } : {}),
      ...(aiResult?.extractedSummary ? { extracted_summary: aiResult.extractedSummary } : {}),
      ...(aiResult?.detectedSubject ? { detected_subject: aiResult.detectedSubject } : {}),
      ...(aiResult?.detectedTopic ? { detected_topic: aiResult.detectedTopic } : {}),
      ai_review_reason:
        forcedReason || aiResult?.reason || "Queued for manual administrator verification.",
      ...(aiResult?.matchedNoteId ? { matched_note_id: aiResult.matchedNoteId } : {}),
      ...(aiResult?.matchedNoteTitle ? { matched_note_title: aiResult.matchedNoteTitle } : {}),
      ...(typeof aiResult?.similarityScore === "number"
        ? { similarity_score: aiResult.similarityScore }
        : {}),
      ...(typeof aiResult?.qualityScore === "number"
        ? { quality_score: aiResult.qualityScore }
        : {}),
      ...(aiResult?.ocrPreview ? { ocr_preview: aiResult.ocrPreview } : {}),
      created_at: new Date().toISOString(),
    };

    const newNoteId = await addNote(notePayload);

    let earned = false;
    if (isApproved) {
      earned = await awardNoteApprovedPoints({
        id: newNoteId,
        ...notePayload,
      });
    }
    setPointsAwarded(earned);

    try {
      await addAdminNotification({
        type: "note",
        message: `New note (${resolvedStatus}): "${title.trim()}" (${finalClass}) by ${uploaderDisplayName}`,
        user_name: uploaderDisplayName,
        user_id: user.id,
      });
    } catch (notifErr) {
      console.warn("Could not dispatch admin notification:", notifErr);
    }

    setUploadProgress(100);
    setUploadPhase("success");
    setStatusMessage("Submission Complete!");
    setCreatedNoteInfo({
      id: newNoteId,
      title: title.trim(),
      subject: finalSubject.trim(),
      classLevel: finalClass,
      aiStatus: resolvedStatus,
    });

    toast({
      title: isApproved ? "Note Approved & Published!" : "Submitted for Review",
      description: isApproved
        ? `"${title.trim()}" is live in ${finalSubject.trim()}${earned ? " and reward points have been added!" : "."}`
        : `"${title.trim()}" is Under AI Review by an administrator.`,
    });

    setChapter("");
    setTitle("");
    setDescription("");
    setCustomClass("");
    setFile(null);
    setFileUrlInput("");
    setCustomSubject("");
  };

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isProcessing) return;

    if (!finalSubject.trim()) {
      toast({
        variant: "destructive",
        title: "Subject Required",
        description: "Please select or specify a subject name.",
      });
      return;
    }
    if (!title.trim()) {
      toast({
        variant: "destructive",
        title: "Title Required",
        description: "Please provide a title for your notes.",
      });
      return;
    }
    if (!file && !fileUrlInput.trim()) {
      toast({
        variant: "destructive",
        title: "Document Required",
        description: "Please choose a document file or enter a direct PDF link.",
      });
      return;
    }

    setUploadPhase("analyzing");
    setUploadProgress(15);
    setStatusMessage("Pending Analysis: Extracting text & running duplicate fingerprint check...");
    setErrorMessage("");
    setAnalysisReport(null);

    try {
      const existingNotes = await getNotesForDuplicateCheck(user.id);
      setUploadProgress(28);
      setStatusMessage("Under AI Review: Scanning content, OCR, and originality...");

      const analysis = await analyzeNoteSubmission({
        title: title.trim(),
        subject: finalSubject.trim(),
        chapter: chapter.trim() || "General",
        classLevel: finalClass,
        description: description.trim(),
        file,
        fileUrl: fileUrlInput.trim(),
        existingNotes,
      });

      setAnalysisReport(analysis);

      if (analysis.verdict === "Duplicate Detected" && !isAdmin) {
        setUploadPhase("duplicate");
        setUploadProgress(0);
        toast({
          variant: "destructive",
          title: "Duplicate Note Detected",
          description: analysis.reason,
        });
        return;
      }

      if (analysis.verdict === "Rejected" && !isAdmin) {
        setUploadPhase("rejected");
        setUploadProgress(0);
        toast({
          variant: "destructive",
          title: "Note Rejected by Quality Check",
          description: analysis.reason,
        });
        return;
      }

      await persistNoteSubmission(analysis);
    } catch (err: any) {
      console.error("Upload/analysis error:", err);
      setUploadPhase("error");
      setErrorMessage(
        err?.message || "Failed to complete AI analysis. Please check your connection or retry."
      );
      toast({
        variant: "destructive",
        title: "Verification Interrupted",
        description: err?.message || "Could not complete AI verification.",
      });
    }
  };

  const handleManualReviewFallback = async () => {
    try {
      await persistNoteSubmission(
        analysisReport,
        "Under AI Review",
        `Submitted for Admin review (${errorMessage || "AI service unavailable"}).`
      );
    } catch (err: any) {
      setErrorMessage(err?.message || "Failed to queue note for review.");
    }
  };

  const handleReset = () => {
    setUploadPhase("idle");
    setUploadProgress(0);
    setErrorMessage("");
    setStatusMessage("");
  };

  return (
    <div className="min-h-screen py-10">
      <div className="section-container">
        <Link
          to="/"
          className="mb-6 inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground transition-colors"
        >
          <ArrowLeft className="h-4 w-4" /> Back to Home
        </Link>

        <div className="mb-8 text-center">
          <div className="inline-flex items-center gap-2 rounded-full border border-accent/20 bg-accent/5 px-3.5 py-1 text-xs font-semibold text-accent mb-3">
            <Sparkles className="h-3.5 w-3.5" /> AI-Verified Note Sharing Portal
          </div>
          <h1 className="mb-2 font-heading text-3xl font-bold text-foreground md:text-4xl">
            Upload <span className="text-gradient">Subject Notes</span>
          </h1>
          <p className="text-muted-foreground text-sm max-w-lg mx-auto">
            Every note undergoes automatic OCR, content verification, and duplicate screening before earning reward points.
          </p>
        </div>

        {/* Success Confirmation Card */}
        <AnimatePresence>
          {uploadPhase === "success" && createdNoteInfo && (
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96 }}
              className="mx-auto max-w-xl mb-8 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-6 md:p-8 text-center shadow-lg"
            >
              <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 ring-4 ring-emerald-500/20">
                {createdNoteInfo.aiStatus === "Approved" ? (
                  <CheckCircle2 className="h-8 w-8" />
                ) : (
                  <Clock className="h-8 w-8" />
                )}
              </div>
              <h3 className="font-heading text-xl font-bold text-foreground mb-1">
                {createdNoteInfo.aiStatus === "Approved"
                  ? "Note Verified & Published!"
                  : "Submitted for Review"}
              </h3>
              <p className="text-sm text-muted-foreground mb-4">
                {createdNoteInfo.aiStatus === "Approved"
                  ? `"${createdNoteInfo.title}" passed AI verification and is now live in ${createdNoteInfo.subject}.`
                  : `"${createdNoteInfo.title}" is marked Under AI Review for administrator confirmation.`}
              </p>

              <div className="rounded-xl bg-card border border-border p-4 mb-6 text-left max-w-md mx-auto text-xs space-y-2">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Subject:</span>
                  <span className="font-semibold text-foreground">{createdNoteInfo.subject}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Class / Level:</span>
                  <span className="font-semibold text-foreground">{createdNoteInfo.classLevel}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Verification Status:</span>
                  <span
                    className={`font-semibold ${
                      createdNoteInfo.aiStatus === "Approved"
                        ? "text-emerald-600 dark:text-emerald-400"
                        : "text-amber-600 dark:text-amber-400"
                    }`}
                  >
                    {createdNoteInfo.aiStatus}
                  </span>
                </div>
                {pointsAwarded && (
                  <div className="flex justify-between pt-1 border-t border-border">
                    <span className="text-muted-foreground">Reward Points:</span>
                    <span className="font-bold text-accent">+Credited to your account</span>
                  </div>
                )}
                {analysisReport?.reason && (
                  <p className="text-[11px] text-muted-foreground pt-1 border-t border-border">
                    {analysisReport.reason}
                  </p>
                )}
              </div>

              <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
                <Button
                  onClick={() =>
                    navigate(
                      `/subjects/${encodeURIComponent(createdNoteInfo.subject.toLowerCase())}`
                    )
                  }
                  className="w-full sm:w-auto gradient-spark text-spark-foreground font-semibold border-0 gap-2"
                >
                  <BookOpen className="h-4 w-4" /> Open Subject Library
                </Button>
                <Button
                  variant="outline"
                  onClick={handleReset}
                  className="w-full sm:w-auto"
                >
                  Upload Another Note
                </Button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Form Container */}
        {uploadPhase !== "success" && (
          <form
            onSubmit={handleUpload}
            className="mx-auto max-w-xl space-y-4 rounded-2xl border border-border bg-card p-6 md:p-8 shadow-sm relative overflow-hidden"
          >
            {/* Active Analyzing / Uploading Overlay */}
            <AnimatePresence>
              {isProcessing && (
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="absolute inset-0 z-30 bg-card/92 backdrop-blur-md p-6 flex flex-col items-center justify-center text-center"
                >
                  <div className="relative mb-5 flex items-center justify-center">
                    <div className="h-16 w-16 rounded-full border-4 border-accent/20 border-t-accent animate-spin" />
                    <Sparkles className="h-7 w-7 text-accent absolute" />
                  </div>

                  <h3 className="font-heading text-lg font-bold text-foreground mb-1">
                    {uploadPhase === "analyzing"
                      ? "AI Content & Duplicate Analysis"
                      : uploadPhase === "uploading"
                      ? "Uploading Document"
                      : "Publishing Note"}
                  </h3>
                  <p className="text-xs text-muted-foreground mb-4 max-w-xs">{statusMessage}</p>

                  <div className="w-full max-w-xs bg-secondary rounded-full h-3 overflow-hidden border border-border/80 mb-2">
                    <div
                      className="bg-accent h-full rounded-full transition-all duration-300"
                      style={{ width: `${uploadProgress}%` }}
                    />
                  </div>
                  <span className="text-xs font-bold text-accent tabular-nums">
                    {uploadProgress}% Completed
                  </span>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Duplicate Detected Banner */}
            {uploadPhase === "duplicate" && (
              <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-4 text-xs flex items-start gap-3">
                <CopyX className="h-5 w-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                <div className="flex-1 space-y-1.5">
                  <p className="font-bold text-sm text-foreground">
                    Duplicate Detected — Upload Blocked
                  </p>
                  <p className="text-muted-foreground leading-relaxed">
                    {analysisReport?.reason ||
                      "This document substantially matches an existing note in StudySpark. Duplicate submissions do not earn reward points."}
                  </p>
                  {analysisReport?.matchedNoteTitle && (
                    <p className="font-semibold text-foreground">
                      Matched Note: {analysisReport.matchedNoteTitle} (
                      {Math.round(analysisReport.similarityScore)}% similarity)
                    </p>
                  )}
                  <div className="pt-1 flex flex-wrap gap-2">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={handleReset}
                      className="h-8 text-xs"
                    >
                      Choose Different File
                    </Button>
                  </div>
                </div>
              </div>
            )}

            {/* Rejected Banner */}
            {uploadPhase === "rejected" && (
              <div className="rounded-xl border border-destructive/40 bg-destructive/10 p-4 text-xs flex items-start gap-3">
                <ShieldAlert className="h-5 w-5 text-destructive shrink-0 mt-0.5" />
                <div className="flex-1 space-y-1.5">
                  <p className="font-bold text-sm text-destructive">
                    Submission Rejected
                  </p>
                  <p className="text-muted-foreground leading-relaxed">
                    {analysisReport?.reason ||
                      "The uploaded file appears empty, unreadable, or unrelated to academic study material."}
                  </p>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={handleReset}
                    className="h-8 text-xs border-destructive/40 text-destructive"
                  >
                    Revise &amp; Try Again
                  </Button>
                </div>
              </div>
            )}

            {/* Error Banner */}
            {uploadPhase === "error" && (
              <div className="rounded-xl border border-destructive/30 bg-destructive/10 p-4 text-xs text-destructive flex items-start gap-3">
                <AlertCircle className="h-5 w-5 shrink-0 mt-0.5" />
                <div className="flex-1 space-y-2">
                  <p className="font-semibold text-sm">AI Verification Service Notice</p>
                  <p className="text-muted-foreground">{errorMessage}</p>
                  <div className="flex flex-wrap gap-2">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={handleReset}
                      className="h-8 text-xs gap-1.5 border-destructive/40 text-destructive hover:bg-destructive/15"
                    >
                      <RefreshCw className="h-3 w-3" /> Try Again
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="secondary"
                      onClick={() => void handleManualReviewFallback()}
                      className="h-8 text-xs"
                    >
                      Submit for Manual Admin Review
                    </Button>
                  </div>
                </div>
              </div>
            )}

            <div className="flex items-center justify-between border-b border-border pb-3">
              <span className="text-xs font-semibold text-foreground">Note Metadata</span>
              <span className="text-xs text-muted-foreground font-medium">
                {isAdmin ? "Super Admin" : "AI Auto-Verification Active"}
              </span>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-foreground">
                Subject *
              </label>
              <select
                disabled={isProcessing}
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                className="h-11 w-full rounded-lg border border-input bg-background px-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring disabled:opacity-60"
              >
                {SUBJECTS.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>

            {subject === "Other" && (
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-foreground">
                  Custom Subject Name *
                </label>
                <input
                  required
                  disabled={isProcessing}
                  value={customSubject}
                  onChange={(e) => setCustomSubject(e.target.value)}
                  placeholder="e.g. Accountancy, Economics, Social Studies"
                  className="h-11 w-full rounded-lg border border-input bg-background px-3 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring disabled:opacity-60"
                />
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-foreground">
                  <GraduationCap className="h-3.5 w-3.5 text-accent" /> Class / Standard *
                </label>
                <select
                  disabled={isProcessing}
                  value={classLevel}
                  onChange={(e) => setClassLevel(e.target.value)}
                  className="h-11 w-full rounded-lg border border-input bg-background px-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring disabled:opacity-60"
                >
                  <optgroup label="Primary School">
                    <option value="Class 1">Class 1</option>
                    <option value="Class 2">Class 2</option>
                    <option value="Class 3">Class 3</option>
                    <option value="Class 4">Class 4</option>
                    <option value="Class 5">Class 5</option>
                  </optgroup>
                  <optgroup label="Middle School (Lower Secondary)">
                    <option value="Class 6">Class 6</option>
                    <option value="Class 7">Class 7</option>
                    <option value="Class 8">Class 8</option>
                  </optgroup>
                  <optgroup label="Secondary School (Matric / SEE)">
                    <option value="Class 9">Class 9</option>
                    <option value="Class 10 (SEE / Matric)">Class 10 (SEE / Matric)</option>
                  </optgroup>
                  <optgroup label="Higher Secondary (+2 / Intermediate)">
                    <option value="Class 11 (+2 / Intermediate)">Class 11 (+2 / Intermediate)</option>
                    <option value="Class 12 (+2 / Higher Secondary)">Class 12 (+2 / Higher Secondary)</option>
                  </optgroup>
                  <optgroup label="Higher Education & Competitive">
                    <option value="Bachelor / Undergraduate (B.Tech / B.Sc / B.Com / B.A / BCA / MBBS)">
                      Bachelor / Undergraduate
                    </option>
                    <option value="Master / Postgraduate (M.Tech / M.Sc / M.Com / M.A / MBA / MCA)">
                      Master / Postgraduate
                    </option>
                    <option value="Competitive Exams (JEE / NEET / UPSC / GATE / IOE / CEE / Loksewa)">
                      Competitive Exams (JEE / NEET / UPSC / GATE)
                    </option>
                    <option value="Other Higher Education">Other Higher Education / Custom</option>
                  </optgroup>
                </select>
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-foreground">
                  Chapter / Unit *
                </label>
                <input
                  required
                  disabled={isProcessing}
                  value={chapter}
                  onChange={(e) => setChapter(e.target.value)}
                  placeholder="e.g. Chapter 2 - Thermodynamics"
                  className="h-11 w-full rounded-lg border border-input bg-background px-3 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring disabled:opacity-60"
                />
              </div>
            </div>

            {classLevel === "Other Higher Education" && (
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-foreground">
                  Specify Class / Degree Name *
                </label>
                <input
                  required
                  disabled={isProcessing}
                  value={customClass}
                  onChange={(e) => setCustomClass(e.target.value)}
                  placeholder="e.g. Diploma 2nd Year, CA Foundation, LLB"
                  className="h-11 w-full rounded-lg border border-input bg-background px-3 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring disabled:opacity-60"
                />
              </div>
            )}

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-foreground">
                Note Title *
              </label>
              <input
                required
                disabled={isProcessing}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Complete Formula Derivations & Solved Questions"
                className="h-11 w-full rounded-lg border border-input bg-background px-3 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring disabled:opacity-60"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-foreground">
                Description &amp; Key Topics
              </label>
              <textarea
                disabled={isProcessing}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Brief overview of topics covered in this document..."
                rows={3}
                className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring resize-none disabled:opacity-60"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-foreground">
                  Category
                </label>
                <select
                  disabled={isProcessing}
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="h-10 w-full rounded-lg border border-input bg-background px-2.5 text-xs text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                >
                  <option value="Notes">Notes</option>
                  <option value="Assignment">Assignment</option>
                  <option value="Lab Manual">Lab Manual</option>
                  <option value="Past Paper">Past Paper</option>
                  <option value="Reference">Reference</option>
                </select>
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-foreground">
                  Vault Folder
                </label>
                <input
                  disabled={isProcessing}
                  value={folderName}
                  onChange={(e) => setFolderName(e.target.value)}
                  placeholder="Root or Exam Prep"
                  className="h-10 w-full rounded-lg border border-input bg-background px-3 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-foreground">
                  Sharing Visibility
                </label>
                <select
                  disabled={isProcessing}
                  value={visibility}
                  onChange={(e) => setVisibility(e.target.value as "public" | "private")}
                  className="h-10 w-full rounded-lg border border-input bg-background px-2.5 text-xs text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                >
                  <option value="public">Public (Share with Students)</option>
                  <option value="private">Private (My Vault Only)</option>
                </select>
              </div>
            </div>

            {/* Drag & Drop File Zone */}
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-foreground">
                Document File (PDF, DOC/DOCX, PPT/PPTX, JPG, PNG, WebP)
              </label>

              {!file ? (
                <div
                  onDragOver={(e) => {
                    e.preventDefault();
                    setIsDragging(true);
                  }}
                  onDragLeave={() => setIsDragging(false)}
                  onDrop={handleFileDrop}
                  onClick={() => !isProcessing && fileInputRef.current?.click()}
                  className={`border-2 border-dashed rounded-xl p-6 text-center cursor-pointer transition-all ${
                    isDragging
                      ? "border-accent bg-accent/10"
                      : "border-border hover:border-accent/50 hover:bg-secondary/40"
                  } ${isProcessing ? "opacity-50 cursor-not-allowed" : ""}`}
                >
                  <input
                    ref={fileInputRef}
                    type="file"
                    disabled={isProcessing}
                    accept=".pdf,.doc,.docx,.ppt,.pptx,.jpg,.jpeg,.png,.webp,.gif"
                    onChange={(e) => {
                      if (e.target.files?.[0]) {
                        setFile(e.target.files[0]);
                        setFileUrlInput("");
                      }
                    }}
                    className="hidden"
                  />
                  <div className="mx-auto mb-2 flex h-10 w-10 items-center justify-center rounded-full bg-accent/10 text-accent">
                    <Upload className="h-5 w-5" />
                  </div>
                  <p className="text-xs font-semibold text-foreground">
                    Click to browse or drag &amp; drop your PDF / Document / Photo Note
                  </p>
                  <p className="text-[11px] text-muted-foreground mt-0.5">
                    Supports PDF, DOCX, PPTX, TXT, and handwritten note images (OCR &amp; duplicate scan)
                  </p>
                </div>
              ) : (
                <div className="rounded-xl border border-accent/30 bg-accent/5 p-3.5 flex items-center justify-between">
                  <div className="flex items-center gap-3 overflow-hidden">
                    <div className="h-10 w-10 rounded-lg bg-accent/20 flex items-center justify-center text-accent shrink-0">
                      <FileCheck className="h-5 w-5" />
                    </div>
                    <div className="truncate">
                      <p className="text-xs font-bold text-foreground truncate">{file.name}</p>
                      <p className="text-[11px] text-muted-foreground tabular-nums">
                        {formatFileSize(file.size)} • Ready for AI verification
                      </p>
                    </div>
                  </div>
                  {!isProcessing && (
                    <button
                      type="button"
                      onClick={() => setFile(null)}
                      className="p-1.5 rounded-lg text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors"
                      title="Remove file"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  )}
                </div>
              )}
            </div>

            <div className="relative my-2">
              <div className="absolute inset-0 flex items-center">
                <span className="w-full border-t border-border" />
              </div>
              <div className="relative flex justify-center text-[10px] uppercase">
                <span className="bg-card px-2 text-muted-foreground">
                  Or provide Direct Link / PDF URL
                </span>
              </div>
            </div>

            <div>
              <input
                type="url"
                disabled={isProcessing}
                value={fileUrlInput}
                onChange={(e) => {
                  setFileUrlInput(e.target.value);
                  if (e.target.value.trim()) setFile(null);
                }}
                placeholder="https://drive.google.com/... or https://example.com/notes.pdf"
                className="h-10 w-full rounded-lg border border-input bg-background px-3 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring disabled:opacity-60"
              />
            </div>

            <Button
              type="submit"
              disabled={isProcessing}
              className="w-full gradient-spark text-spark-foreground font-semibold border-0 h-11 gap-2 relative overflow-hidden"
            >
              {isProcessing ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>{statusMessage || "Analyzing..."}</span>
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4" />
                  <span>Analyze &amp; Submit Note</span>
                </>
              )}
            </Button>

            <p className="text-xs text-muted-foreground text-center pt-1">
              Original approved notes automatically earn reward points. Duplicates &amp; invalid files are blocked.
            </p>
          </form>
        )}
      </div>
    </div>
  );
};

export default UploadNotes;
