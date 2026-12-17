import { useState, useEffect } from "react";
import {
  X,
  Download,
  ExternalLink,
  Maximize2,
  Minimize2,
  ZoomIn,
  ZoomOut,
  RotateCw,
  FileText,
  AlertCircle,
  Loader2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { dataUriToBlob, downloadNoteDocument } from "@/utils/fileUtils";
import { getLocalDocument } from "@/utils/fileStorage";
import { fetchR2ContentBlob, isProtectedR2Url } from "@/utils/r2Storage";
import { recordNoteDownload } from "@/integrations/supabase/db";
import { useAuth } from "@/hooks/useAuth";
import type { NoteItem } from "@/integrations/supabase/domainTypes";
import { motion, AnimatePresence } from "framer-motion";

interface DocumentViewerModalProps {
  note?: NoteItem | null;
  isOpen: boolean;
  onClose: () => void;
  documentUrl?: string;
  documentTitle?: string;
  subject?: string;
  chapter?: string;
  classLevel?: string;
  uploaderName?: string;
  description?: string;
  fileName?: string;
}

export const DocumentViewerModal = ({
  note,
  isOpen,
  onClose,
  documentUrl,
  documentTitle,
  subject,
  chapter,
  classLevel,
  uploaderName,
  description,
  fileName,
}: DocumentViewerModalProps) => {
  const { user } = useAuth();
  const [zoom, setZoom] = useState(100);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [rotation, setRotation] = useState(0);
  const [loadError, setLoadError] = useState(false);
  const [loadingPreview, setLoadingPreview] = useState(false);
  const [resolvedBlobUrl, setResolvedBlobUrl] = useState<string>("");
  const [resolvedMime, setResolvedMime] = useState<string>("");

  const activeTitle = note?.title || documentTitle || "StudySpark Document";
  const activeSubject = note?.subject || subject || "General";
  const activeChapter = note?.chapter || chapter || "";
  const activeClassLevel = note?.class_level || classLevel || "";
  const activeUploaderName = note?.uploader_name || uploaderName || "";
  const activeDescription = note?.description || description || "";
  const activeFileName = note?.file_name || fileName || `${activeTitle}.pdf`;
  const rawUrl = note?.file_url || documentUrl || "";

  useEffect(() => {
    let active = true;
    let createdUrl = "";

    async function resolveUrl() {
      if (!isOpen || !rawUrl) {
        setResolvedBlobUrl("");
        setResolvedMime("");
        setLoadError(false);
        return;
      }

      setLoadError(false);

      if (isProtectedR2Url(rawUrl)) {
        setLoadingPreview(true);
        try {
          const { blobUrl, mimeType } = await fetchR2ContentBlob(rawUrl, "preview");
          createdUrl = blobUrl;
          if (active) {
            setResolvedBlobUrl(blobUrl);
            setResolvedMime(mimeType);
          }
        } catch (err) {
          console.error("Failed to fetch protected R2 preview:", err);
          if (active) setLoadError(true);
        } finally {
          if (active) setLoadingPreview(false);
        }
        return;
      }

      if (rawUrl.startsWith("local-db://")) {
        try {
          const blob = await getLocalDocument(rawUrl);
          if (blob && active) {
            createdUrl = window.URL.createObjectURL(blob);
            setResolvedBlobUrl(createdUrl);
            setResolvedMime(blob.type || "");
            return;
          }
        } catch (e) {
          console.warn("Failed to resolve local-db blob:", e);
        }
      }

      if (rawUrl.startsWith("data:")) {
        try {
          const blob = dataUriToBlob(rawUrl);
          createdUrl = window.URL.createObjectURL(blob);
          if (active) {
            setResolvedBlobUrl(createdUrl);
            setResolvedMime(blob.type || "");
          }
          return;
        } catch (e) {
          console.error("Failed to convert data URI to blob:", e);
        }
      }

      if (rawUrl.includes("drive.google.com/file/d/")) {
        const driveMatch = rawUrl.match(/\/file\/d\/([a-zA-Z0-9_-]+)/);
        if (driveMatch && driveMatch[1]) {
          if (active) {
            setResolvedBlobUrl(`https://drive.google.com/file/d/${driveMatch[1]}/preview`);
          }
          return;
        }
      }

      if (active) {
        setResolvedBlobUrl(rawUrl);
      }
    }

    resolveUrl();

    return () => {
      active = false;
      if (createdUrl && createdUrl.startsWith("blob:")) {
        window.URL.revokeObjectURL(createdUrl);
      }
    };
  }, [rawUrl, isOpen]);

  useEffect(() => {
    if (isOpen) {
      setZoom(100);
      setRotation(0);
      setLoadError(false);
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
    }
    return () => {
      document.body.style.overflow = "";
    };
  }, [isOpen]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && isOpen) {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen || (!note && !documentUrl)) return null;

  const isImage =
    resolvedMime.startsWith("image/") ||
    rawUrl.startsWith("data:image/") ||
    /\.(jpg|jpeg|png|webp|gif|svg)$/i.test(activeFileName || rawUrl);

  const isOfficeDoc =
    /\.(doc|docx|ppt|pptx)$/i.test(activeFileName) &&
    !isImage &&
    resolvedMime !== "application/pdf";

  const handleDownload = async () => {
    if (rawUrl) {
      await downloadNoteDocument(rawUrl, activeFileName, activeTitle);
      if (note) {
        recordNoteDownload(note, user?.id);
      }
    }
  };

  const handleOpenExternal = () => {
    if (resolvedBlobUrl) {
      window.open(resolvedBlobUrl, "_blank");
    } else if (rawUrl && !isProtectedR2Url(rawUrl)) {
      window.open(rawUrl, "_blank");
    }
  };

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 md:p-6">
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="fixed inset-0 bg-black/80 backdrop-blur-md"
        />

        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 15 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 15 }}
          transition={{ type: "spring", stiffness: 350, damping: 28 }}
          className={`relative z-50 flex flex-col rounded-3xl border border-white/20 dark:border-white/10 bg-card/95 backdrop-blur-2xl shadow-2xl overflow-hidden transition-all duration-300 ${
            isFullscreen ? "fixed inset-2 sm:inset-4 w-auto h-auto" : "w-full max-w-5xl h-[88vh]"
          }`}
        >
          <div className="flex items-center justify-between px-4 sm:px-6 py-3 border-b border-border/80 bg-secondary/40 shrink-0">
            <div className="flex items-center gap-3 truncate pr-2">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-accent/15 text-accent shrink-0">
                <FileText className="h-5 w-5" />
              </div>
              <div className="truncate">
                <h3 className="font-heading font-bold text-sm sm:text-base text-foreground truncate">
                  {activeTitle}
                </h3>
                <p className="text-[11px] text-muted-foreground truncate">
                  {activeSubject} {activeClassLevel ? `• ${activeClassLevel}` : ""}{" "}
                  {activeChapter ? `• ${activeChapter}` : ""}
                  {activeUploaderName ? ` • By ${activeUploaderName}` : ""}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
              <div className="hidden sm:flex items-center gap-1 bg-background/80 rounded-xl p-1 border border-border">
                <button
                  onClick={() => setZoom((z) => Math.max(z - 15, 50))}
                  className="p-1 rounded-lg hover:bg-secondary text-muted-foreground hover:text-foreground cursor-pointer"
                  title="Zoom Out"
                >
                  <ZoomOut className="h-4 w-4" />
                </button>
                <span className="text-[11px] font-semibold text-foreground px-1 min-w-[40px] text-center tabular-nums">
                  {zoom}%
                </span>
                <button
                  onClick={() => setZoom((z) => Math.min(z + 15, 200))}
                  className="p-1 rounded-lg hover:bg-secondary text-muted-foreground hover:text-foreground cursor-pointer"
                  title="Zoom In"
                >
                  <ZoomIn className="h-4 w-4" />
                </button>
              </div>

              {isImage && (
                <button
                  onClick={() => setRotation((r) => (r + 90) % 360)}
                  className="p-2 rounded-xl bg-background/80 hover:bg-secondary text-muted-foreground hover:text-foreground border border-border cursor-pointer"
                  title="Rotate 90°"
                >
                  <RotateCw className="h-4 w-4" />
                </button>
              )}

              <button
                onClick={() => setIsFullscreen(!isFullscreen)}
                className="hidden sm:flex p-2 rounded-xl bg-background/80 hover:bg-secondary text-muted-foreground hover:text-foreground border border-border cursor-pointer"
                title={isFullscreen ? "Exit Fullscreen" : "Fullscreen"}
              >
                {isFullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
              </button>

              <button
                onClick={handleOpenExternal}
                className="p-2 rounded-xl bg-background/80 hover:bg-secondary text-muted-foreground hover:text-foreground border border-border cursor-pointer"
                title="Open in new tab"
              >
                <ExternalLink className="h-4 w-4" />
              </button>

              <Button
                onClick={handleDownload}
                size="sm"
                className="gradient-spark text-spark-foreground border-0 text-xs font-semibold h-9 rounded-xl gap-1.5 shadow-xs cursor-pointer"
              >
                <Download className="h-3.5 w-3.5" /> <span className="hidden sm:inline">Download</span>
              </Button>

              <button
                onClick={onClose}
                className="p-2 rounded-xl bg-secondary text-muted-foreground hover:text-foreground hover:bg-secondary/80 ml-1 transition-colors cursor-pointer"
                title="Close Viewer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
          </div>

          <div className="relative flex-1 bg-zinc-950/20 overflow-auto flex items-center justify-center p-2 sm:p-4">
            {loadingPreview ? (
              <div className="flex flex-col items-center gap-3 text-muted-foreground">
                <Loader2 className="h-8 w-8 animate-spin text-accent" />
                <p className="text-xs font-medium">Streaming secure preview from Cloudflare R2...</p>
              </div>
            ) : loadError || !resolvedBlobUrl || isOfficeDoc ? (
              <div className="text-center p-8 max-w-md bg-card rounded-2xl border border-border shadow-lg">
                <AlertCircle className="h-10 w-10 text-amber-500 mx-auto mb-3" />
                <h4 className="font-heading font-bold text-foreground text-base mb-1">
                  {isOfficeDoc ? "Office Document Ready" : "Document Ready"}
                </h4>
                <p className="text-xs text-muted-foreground mb-4">
                  {isOfficeDoc
                    ? "Word & PowerPoint files download cleanly for offline viewing."
                    : "You can download the note file or open it directly in a dedicated tab."}
                </p>
                <div className="flex gap-2 justify-center">
                  <Button
                    onClick={handleDownload}
                    className="gradient-spark text-spark-foreground border-0 text-xs cursor-pointer"
                  >
                    <Download className="h-3.5 w-3.5 mr-1" /> Download Document
                  </Button>
                  {resolvedBlobUrl && !isOfficeDoc && (
                    <Button variant="outline" onClick={handleOpenExternal} className="text-xs cursor-pointer">
                      <ExternalLink className="h-3.5 w-3.5 mr-1" /> Open in New Tab
                    </Button>
                  )}
                </div>
              </div>
            ) : isImage ? (
              <div
                className="transition-transform duration-200 flex items-center justify-center max-w-full max-h-full"
                style={{
                  transform: `scale(${zoom / 100}) rotate(${rotation}deg)`,
                }}
              >
                <img
                  src={resolvedBlobUrl}
                  alt={activeTitle}
                  className="max-w-full max-h-[75vh] object-contain rounded-xl shadow-lg"
                  onError={() => setLoadError(true)}
                />
              </div>
            ) : (
              <iframe
                src={`${resolvedBlobUrl}#toolbar=1&navpanes=1&scrollbar=1`}
                title={activeTitle}
                className="w-full h-full rounded-xl border-0 shadow-inner bg-white"
                style={{ zoom: `${zoom}%` }}
                onError={() => setLoadError(true)}
              />
            )}
          </div>

          {activeDescription && (
            <div className="px-4 sm:px-6 py-2.5 border-t border-border/70 bg-secondary/30 text-xs text-muted-foreground flex items-center justify-between shrink-0">
              <span className="truncate pr-4">
                <strong>Outline / Summary:</strong> {activeDescription}
              </span>
              <span className="shrink-0 text-[11px] font-semibold text-accent">
                StudySpark Verified Note
              </span>
            </div>
          )}
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
