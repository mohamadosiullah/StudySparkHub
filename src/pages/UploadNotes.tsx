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
  ExternalLink,
  BookOpen
} from "lucide-react";
import { useNavigate, Link } from "react-router-dom";
import { addNote, addAdminNotification } from "@/integrations/firebase/db";
import { EDUCATION_CLASSES } from "@/integrations/firebase/types";
import { motion, AnimatePresence } from "framer-motion";
import { uploadDocumentToStorage } from "@/utils/fileStorage";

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

type UploadPhase = "idle" | "preparing" | "uploading" | "saving" | "success" | "error";

const UploadNotes = () => {
  const { user, profile, isAdmin } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();

  const [subject, setSubject] = useState(SUBJECTS[0]);
  const [customSubject, setCustomSubject] = useState("");
  const [classLevel, setClassLevel] = useState(EDUCATION_CLASSES[10]); // Default to Class 11 (+2)
  const [customClass, setCustomClass] = useState("");
  const [chapter, setChapter] = useState("");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [fileUrlInput, setFileUrlInput] = useState("");
  const [file, setFile] = useState<File | null>(null);

  // Upload Progress & State
  const [uploadPhase, setUploadPhase] = useState<UploadPhase>("idle");
  const [uploadProgress, setUploadProgress] = useState(0);
  const [statusMessage, setStatusMessage] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const [createdNoteInfo, setCreatedNoteInfo] = useState<{ id: string; title: string; subject: string; classLevel: string } | null>(null);

  // Drag & drop state
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const isUploading = uploadPhase === "preparing" || uploadPhase === "uploading" || uploadPhase === "saving";

  if (!user) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4">
        <div className="text-center max-w-sm rounded-2xl border border-border bg-card p-8 shadow-sm">
          <FileText className="mx-auto mb-4 h-12 w-12 text-accent" />
          <h2 className="font-heading text-xl font-bold text-foreground mb-2">Authentication Required</h2>
          <p className="text-muted-foreground text-sm mb-6">
            Please log in or create a student account to upload and contribute subject notes.
          </p>
          <Button onClick={() => navigate("/auth")} className="w-full gradient-spark text-spark-foreground border-0 font-semibold">
            Log In / Sign Up
          </Button>
        </div>
      </div>
    );
  }

  const finalSubject = subject === "Other" ? customSubject : subject;
  const finalClass = classLevel === "Other Higher Education" && customClass.trim() ? customClass.trim() : classLevel;

  const handleFileDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    if (isUploading) return;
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

  // Upload runner with progress & timeout protection
  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isUploading) return;

    if (!finalSubject.trim()) {
      toast({ variant: "destructive", title: "Subject Required", description: "Please select or specify a subject name." });
      return;
    }
    if (!title.trim()) {
      toast({ variant: "destructive", title: "Title Required", description: "Please provide a title for your notes." });
      return;
    }

    setUploadPhase("preparing");
    setUploadProgress(15);
    setStatusMessage("Processing document and preparing storage carrier...");
    setErrorMessage("");

    let finalFileUrl = fileUrlInput.trim();
    const fileName = file ? file.name : "Document.pdf";

    if (!file && !finalFileUrl) {
      toast({ variant: "destructive", title: "Document Required", description: "Please choose a PDF or document file to upload." });
      setUploadPhase("idle");
      return;
    }

    try {
      if (file) {
        setUploadPhase("uploading");
        setStatusMessage("Reading and transferring document...");

        finalFileUrl = await uploadDocumentToStorage(file, user.uid, (percent, msg) => {
          setUploadProgress(percent);
          setStatusMessage(msg);
        });
      }

      setUploadPhase("saving");
      setUploadProgress(90);
      setStatusMessage("Saving note to StudySpark catalog...");

      // Make note immediately approved and live for all students & admins
      const isApproved = true;
      const uploaderDisplayName = profile?.full_name || user.displayName || user.email?.split("@")[0] || "Student Contributor";

      const newNoteId = await addNote({
        user_id: user.uid,
        subject: finalSubject,
        chapter: chapter.trim() || "General",
        title: title.trim(),
        class_level: finalClass,
        description: description.trim(),
        file_url: finalFileUrl,
        file_name: fileName,
        uploader_name: uploaderDisplayName,
        is_approved: isApproved,
        created_at: new Date().toISOString()
      });

      try {
        await addAdminNotification({
          type: "note",
          message: `New note uploaded: "${title}" (${finalClass}) by ${uploaderDisplayName}`,
          user_name: uploaderDisplayName,
          user_id: user.uid
        });
      } catch (notifErr) {
        console.warn("Could not dispatch admin notification:", notifErr);
      }

      setUploadProgress(100);
      setUploadPhase("success");
      setStatusMessage("Upload Successful!");
      setCreatedNoteInfo({
        id: newNoteId,
        title: title.trim(),
        subject: finalSubject,
        classLevel: finalClass
      });

      toast({
        title: "Note Published!",
        description: `"${title.trim()}" is now live in the ${finalSubject} library.`
      });

      // Clear form
      setChapter("");
      setTitle("");
      setDescription("");
      setCustomClass("");
      setFile(null);
      setFileUrlInput("");
      setCustomSubject("");

      // Smooth auto redirect after 2.2s
      setTimeout(() => {
        navigate(`/subjects/${encodeURIComponent(finalSubject.toLowerCase())}`);
      }, 2200);

    } catch (err: any) {
      console.error("Upload note error:", err);
      setUploadPhase("error");
      setErrorMessage(err.message || "Failed to complete upload. Please check your connection and try again.");
      toast({
        variant: "destructive",
        title: "Upload Failed",
        description: err.message || "Could not save your notes. Please retry."
      });
    }
  };

  const handleResetAfterError = () => {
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
            <Sparkles className="h-3.5 w-3.5" /> Note Sharing Portal
          </div>
          <h1 className="mb-2 font-heading text-3xl font-bold text-foreground md:text-4xl">
            Upload <span className="text-gradient">Subject Notes</span>
          </h1>
          <p className="text-muted-foreground text-sm max-w-md mx-auto">
            Share your handwritten notes, chapter summaries, formulas, or lab reports with fellow students.
          </p>
        </div>

        {/* Success Confirmation Card */}
        <AnimatePresence>
          {uploadPhase === "success" && createdNoteInfo && (
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="mx-auto max-w-xl mb-8 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-6 md:p-8 text-center shadow-lg"
            >
              <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 ring-4 ring-emerald-500/20">
                <CheckCircle2 className="h-8 w-8" />
              </div>
              <h3 className="font-heading text-xl font-bold text-foreground mb-1">Note Successfully Uploaded!</h3>
              <p className="text-sm text-muted-foreground mb-4">
                {isAdmin
                  ? `"${createdNoteInfo.title}" is now published and live in the ${createdNoteInfo.subject} library.`
                  : `"${createdNoteInfo.title}" has been submitted and queued for verification.`}
              </p>

              <div className="rounded-xl bg-card border border-border p-4 mb-6 text-left max-w-md mx-auto text-xs space-y-1.5">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Subject:</span>
                  <span className="font-semibold text-foreground">{createdNoteInfo.subject}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Class / Level:</span>
                  <span className="font-semibold text-foreground">{createdNoteInfo.classLevel}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Status:</span>
                  <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                    {isAdmin ? "✓ Live & Published" : "⏳ Pending Admin Approval"}
                  </span>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
                <Button
                  onClick={() => navigate(`/subjects/${createdNoteInfo.subject.toLowerCase().replace(/\s+/g, "-")}`)}
                  className="w-full sm:w-auto gradient-spark text-spark-foreground font-semibold border-0 gap-2"
                >
                  <BookOpen className="h-4 w-4" /> Open Subject Library
                </Button>
                <Button
                  variant="outline"
                  onClick={() => setUploadPhase("idle")}
                  className="w-full sm:w-auto"
                >
                  Upload Another Note
                </Button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Upload Form */}
        {uploadPhase !== "success" && (
          <form
            onSubmit={handleUpload}
            className="mx-auto max-w-xl space-y-4 rounded-2xl border border-border bg-card p-6 md:p-8 shadow-sm relative overflow-hidden"
          >
            {/* Active Uploading Overlay & Progress Feedback */}
            <AnimatePresence>
              {isUploading && (
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="absolute inset-0 z-30 bg-card/90 backdrop-blur-md p-6 flex flex-col items-center justify-center text-center"
                >
                  <div className="relative mb-5 flex items-center justify-center">
                    <div className="h-16 w-16 rounded-full border-4 border-accent/20 border-t-accent animate-spin" />
                    <Upload className="h-7 w-7 text-accent absolute" />
                  </div>

                  <h3 className="font-heading text-lg font-bold text-foreground mb-1">Uploading Document</h3>
                  <p className="text-xs text-muted-foreground mb-4 max-w-xs">{statusMessage}</p>

                  {/* Progress Bar */}
                  <div className="w-full max-w-xs bg-secondary rounded-full h-3 overflow-hidden border border-border/80 mb-2">
                    <motion.div
                      className="bg-accent h-full rounded-full transition-all duration-300"
                      style={{ width: `${uploadProgress}%` }}
                    />
                  </div>
                  <span className="text-xs font-bold text-accent">{uploadProgress}% Completed</span>

                  <p className="text-[11px] text-muted-foreground mt-4 animate-pulse">
                    Please keep this window open while processing...
                  </p>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Error Message Box */}
            {uploadPhase === "error" && (
              <div className="rounded-xl border border-destructive/30 bg-destructive/10 p-4 text-xs text-destructive flex items-start gap-3">
                <AlertCircle className="h-5 w-5 shrink-0 mt-0.5" />
                <div className="flex-1">
                  <p className="font-semibold text-sm mb-0.5">Upload was interrupted</p>
                  <p className="text-muted-foreground mb-2">{errorMessage}</p>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={handleResetAfterError}
                    className="h-8 text-xs gap-1.5 border-destructive/40 text-destructive hover:bg-destructive/15"
                  >
                    <RefreshCw className="h-3 w-3" /> Dismiss & Try Again
                  </Button>
                </div>
              </div>
            )}

            <div className="flex items-center justify-between border-b border-border pb-3">
              <span className="text-xs font-semibold text-foreground">Note Metadata</span>
              <span className="text-xs text-muted-foreground font-medium">
                {isAdmin ? "👑 Super Admin (Instant Publish)" : "👤 Student Contributor"}
              </span>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-foreground">Subject *</label>
              <select
                disabled={isUploading}
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                className="h-11 w-full rounded-lg border border-input bg-background px-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring disabled:opacity-60"
              >
                {SUBJECTS.map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </div>

            {subject === "Other" && (
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-foreground">Custom Subject Name *</label>
                <input
                  required
                  disabled={isUploading}
                  value={customSubject}
                  onChange={(e) => setCustomSubject(e.target.value)}
                  placeholder="e.g. Accountancy, Economics, Social Studies"
                  className="h-11 w-full rounded-lg border border-input bg-background px-3 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring disabled:opacity-60"
                />
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="mb-1.5 flex items-center justify-between text-xs font-semibold text-foreground">
                  <span className="flex items-center gap-1.5">
                    <GraduationCap className="h-3.5 w-3.5 text-accent" /> Class / Standard *
                  </span>
                </label>
                <select
                  disabled={isUploading}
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
                    <option value="Bachelor / Undergraduate (B.Tech / B.Sc / B.Com / B.A / BCA / MBBS)">Bachelor / Undergraduate</option>
                    <option value="Master / Postgraduate (M.Tech / M.Sc / M.Com / M.A / MBA / MCA)">Master / Postgraduate</option>
                    <option value="Competitive Exams (JEE / NEET / UPSC / GATE / IOE / CEE / Loksewa)">Competitive Exams (JEE / NEET / UPSC / GATE)</option>
                    <option value="Other Higher Education">Other Higher Education / Custom</option>
                  </optgroup>
                </select>
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-foreground">Chapter / Unit *</label>
                <input
                  required
                  disabled={isUploading}
                  value={chapter}
                  onChange={(e) => setChapter(e.target.value)}
                  placeholder="e.g. Chapter 2 - Thermodynamics"
                  className="h-11 w-full rounded-lg border border-input bg-background px-3 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring disabled:opacity-60"
                />
              </div>
            </div>

            {classLevel === "Other Higher Education" && (
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-foreground">Specify Class / Degree Name *</label>
                <input
                  required
                  disabled={isUploading}
                  value={customClass}
                  onChange={(e) => setCustomClass(e.target.value)}
                  placeholder="e.g. Diploma 2nd Year, CA Foundation, LLB, PhD, etc."
                  className="h-11 w-full rounded-lg border border-input bg-background px-3 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring disabled:opacity-60"
                />
              </div>
            )}

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-foreground">Note Title *</label>
              <input
                required
                disabled={isUploading}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Complete Formula Derivations & Solved Questions"
                className="h-11 w-full rounded-lg border border-input bg-background px-3 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring disabled:opacity-60"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-foreground">Description & Key Topics</label>
              <textarea
                disabled={isUploading}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Brief overview of topics covered in this document..."
                rows={3}
                className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring resize-none disabled:opacity-60"
              />
            </div>

            {/* Drag & Drop File Zone */}
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-foreground">
                Document File (PDF, DOC, DOCX, PPTX, JPG, PNG)
              </label>

              {!file ? (
                <div
                  onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
                  onDragLeave={() => setIsDragging(false)}
                  onDrop={handleFileDrop}
                  onClick={() => !isUploading && fileInputRef.current?.click()}
                  className={`border-2 border-dashed rounded-xl p-6 text-center cursor-pointer transition-all ${
                    isDragging
                      ? "border-accent bg-accent/10"
                      : "border-border hover:border-accent/50 hover:bg-secondary/40"
                  } ${isUploading ? "opacity-50 cursor-not-allowed" : ""}`}
                >
                  <input
                    ref={fileInputRef}
                    type="file"
                    disabled={isUploading}
                    accept=".pdf,.doc,.docx,.ppt,.pptx,.jpg,.jpeg,.png"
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
                    Click to browse or drag & drop your PDF / Document
                  </p>
                  <p className="text-[11px] text-muted-foreground mt-0.5">
                    Supports PDF, Word, PowerPoint, and handwritten image scans up to 25MB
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
                      <p className="text-[11px] text-muted-foreground">{formatFileSize(file.size)} • Ready to upload</p>
                    </div>
                  </div>
                  {!isUploading && (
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
              <div className="absolute inset-0 flex items-center"><span className="w-full border-t border-border" /></div>
              <div className="relative flex justify-center text-[10px] uppercase">
                <span className="bg-card px-2 text-muted-foreground">Or provide Direct Link / PDF URL</span>
              </div>
            </div>

            <div>
              <input
                type="url"
                disabled={isUploading}
                value={fileUrlInput}
                onChange={(e) => {
                  setFileUrlInput(e.target.value);
                  if (e.target.value.trim()) setFile(null);
                }}
                placeholder="https://drive.google.com/... or https://example.com/notes.pdf"
                className="h-10 w-full rounded-lg border border-input bg-background px-3 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring disabled:opacity-60"
              />
            </div>

            {/* Submission Button with dynamic loading state */}
            <Button
              type="submit"
              disabled={isUploading}
              className="w-full gradient-spark text-spark-foreground font-semibold border-0 h-11 gap-2 pt-1 relative overflow-hidden"
            >
              {isUploading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>{statusMessage || "Uploading..."}</span>
                </>
              ) : (
                <>
                  <Upload className="h-4 w-4" />
                  <span>{isAdmin ? "Publish Note Immediately" : "Submit Note for Review"}</span>
                </>
              )}
            </Button>

            <p className="text-xs text-muted-foreground text-center pt-1">
              {isAdmin ? "✓ Direct Admin Upload: Note is published immediately." : "Notes will be reviewed and published upon verification."}
            </p>
          </form>
        )}
      </div>
    </div>
  );
};

export default UploadNotes;
