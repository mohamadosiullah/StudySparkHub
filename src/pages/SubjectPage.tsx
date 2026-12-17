import { useParams, Link, useNavigate } from "react-router-dom";
import { Helmet } from "react-helmet-async";
import { Search, Download, Eye, ArrowLeft, BookOpen, Loader2, Heart, BadgeCheck, MessageSquare, Sparkles, GraduationCap, Filter } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/use-toast";
import {
  getApprovedNotes,
  getUserFavorites,
  toggleFavorite,
  sendChatRequest,
  incrementNoteView,
  recordNoteDownload
} from "@/integrations/firebase/db";
import { ADMIN_EMAILS } from "@/integrations/firebase/config";
import { EDUCATION_CLASSES, NoteItem } from "@/integrations/firebase/types";
import { DocumentViewerModal } from "@/components/DocumentViewerModal";
import { downloadNoteDocument } from "@/utils/fileUtils";

const subjectMeta: Record<string, string> = {
  physics: "Physics",
  computer: "Computer Science",
  english: "English",
  mathematics: "Mathematics",
  chemistry: "Chemistry",
  nepali: "Nepali",
  "chemistry-lab": "Chemistry Lab",
  "physics-lab": "Physics Lab",
  biology: "Biology",
  botany: "Botany",
  zoology: "Zoology",
  other: "Other",
};

const SubjectPage = () => {
  const { subject } = useParams<{ subject: string }>();
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedClass, setSelectedClass] = useState<string>("All");
  const [viewingNote, setViewingNote] = useState<NoteItem | null>(null);
  const title = subjectMeta[subject || ""];
  const { user } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  const { data: notes = [], isLoading } = useQuery({
    queryKey: ["notes", subject],
    queryFn: async () => {
      const subjectName = subjectMeta[subject || ""];
      return await getApprovedNotes(subjectName);
    },
    enabled: !!subject && !!title,
  });

  const { data: favorites = [] } = useQuery({
    queryKey: ["user-favorites-subject", user?.uid],
    enabled: !!user,
    queryFn: async () => {
      if (!user) return [];
      return await getUserFavorites(user.uid);
    },
  });

  const handleToggleFavorite = async (noteId: string) => {
    if (!user) {
      toast({ variant: "destructive", title: "Please log in", description: "You need an account to save notes to your favorites." });
      return;
    }
    const isAdded = await toggleFavorite(user.uid, noteId);
    toast({
      title: isAdded ? "Added to Favorites" : "Removed from Favorites",
      description: isAdded ? "Note saved to your profile library." : "Note removed from your favorites."
    });
    queryClient.invalidateQueries({ queryKey: ["user-favorites-subject"] });
    queryClient.invalidateQueries({ queryKey: ["user-favorites"] });
  };

  const handleChatWithUploader = async (noteUserId: string, uploaderName?: string) => {
    if (!user) {
      toast({ variant: "destructive", title: "Please log in", description: "You need to log in to chat with contributors." });
      navigate("/auth");
      return;
    }
    if (noteUserId === user.uid) {
      toast({ title: "This is your note" });
      return;
    }

    try {
      await sendChatRequest(user.uid, noteUserId);
      toast({
        title: "Study Chat Opened",
        description: `Connected with ${uploaderName || "contributor"}.`
      });
      navigate(`/chat?with=${noteUserId}`);
    } catch (err: any) {
      toast({ variant: "destructive", title: "Could not start chat", description: err.message });
    }
  };

  if (!title) {
    return (
      <div className="section-container py-20 text-center">
        <h1 className="mb-4 font-heading text-2xl font-bold text-foreground">Subject Not Found</h1>
        <Link to="/"><Button variant="outline">Back to Home</Button></Link>
      </div>
    );
  }

  const filteredNotes = notes.filter((n) => {
    const term = searchQuery.toLowerCase().trim();
    const matchesSearch =
      !term ||
      (n.title || "").toLowerCase().includes(term) ||
      (n.chapter || "").toLowerCase().includes(term) ||
      (n.class_level || "").toLowerCase().includes(term) ||
      (n.description || "").toLowerCase().includes(term);

    const matchesClass = selectedClass === "All" || n.class_level === selectedClass;

    return matchesSearch && matchesClass;
  });

  return (
    <div className="min-h-screen py-10">
      <Helmet>
        <title>{`${title} Notes & Study Materials — StudySpark`}</title>
        <meta
          name="description"
          content={`Browse and download verified ${title} notes, chapters, formulas, and study resources on StudySpark.`}
        />
        <link rel="canonical" href={`https://studyspark.mohamadosiullah.com.np/subjects/${encodeURIComponent(subject || "")}`} />
      </Helmet>

      <div className="section-container">
        <Link
          to="/"
          className="mb-6 inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground transition-colors"
        >
          <ArrowLeft className="h-4 w-4" /> Back to Home
        </Link>

        <div className="mb-10 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-accent/10 text-accent text-xs font-semibold mb-2">
              <Sparkles className="h-3.5 w-3.5" /> Curated Subject Repository
            </div>
            <h1 className="mb-2 font-heading text-3xl font-bold text-foreground md:text-4xl">
              {title} <span className="text-gradient">Notes</span>
            </h1>
            <p className="text-muted-foreground text-sm">
              {notes.length} comprehensive note chapters available
            </p>
          </div>

          <div className="flex flex-col sm:flex-row gap-3 w-full lg:w-auto">
            <div className="relative w-full sm:w-64">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <input
                type="text"
                placeholder="Search notes, chapters..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="h-10 w-full rounded-xl border border-input bg-card pl-9 pr-3 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring"
              />
            </div>

            <div className="w-full sm:w-56">
              <select
                value={selectedClass}
                onChange={(e) => setSelectedClass(e.target.value)}
                className="h-10 w-full rounded-xl border border-input bg-card px-3 text-xs text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
              >
                <option value="All">All Classes / Grades</option>
                {EDUCATION_CLASSES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {isLoading ? (
          <div className="flex flex-col items-center justify-center py-20 gap-3">
            <Loader2 className="h-8 w-8 animate-spin text-accent" />
            <p className="text-sm text-muted-foreground">Loading {title} note library...</p>
          </div>
        ) : filteredNotes.length > 0 ? (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {filteredNotes.map((note) => {
              const isAdminNote = note.uploader_name?.includes("Admin") || ADMIN_EMAILS.some(em => note.uploader_name?.toLowerCase().includes(em.toLowerCase()));
              const isFav = favorites.includes(note.id);

              return (
                <div
                  key={note.id}
                  className="card-hover rounded-2xl border border-border bg-card p-6 flex flex-col justify-between shadow-sm transition-all"
                >
                  <div>
                    <div className="mb-3 flex items-center justify-between">
                      <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-accent/10 text-accent">
                        <BookOpen className="h-5 w-5" />
                      </div>
                      <button
                        type="button"
                        onClick={() => handleToggleFavorite(note.id)}
                        className="p-1.5 hover:bg-secondary rounded-lg transition-colors cursor-pointer"
                        title={isFav ? "Remove from favorites" : "Save to favorites"}
                      >
                        <Heart
                          className={`h-4 w-4 transition-colors ${
                            isFav ? "fill-accent text-accent" : "text-muted-foreground hover:text-accent"
                          }`}
                        />
                      </button>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 mb-2">
                      {note.class_level && (
                        <span className="rounded-md bg-accent/15 text-accent border border-accent/20 px-2 py-0.5 text-[11px] font-semibold flex items-center gap-1">
                          <GraduationCap className="h-3 w-3" /> {note.class_level}
                        </span>
                      )}
                      <span className="text-xs font-semibold text-muted-foreground">
                        {note.chapter || "General Topic"}
                      </span>
                    </div>

                    <h3 className="mb-2 font-heading text-lg font-bold text-foreground line-clamp-2">
                      {note.title}
                    </h3>
                    {note.description && (
                      <p className="mb-3 text-xs text-muted-foreground line-clamp-3 leading-relaxed">
                        {note.description}
                      </p>
                    )}

                    <div className="flex items-center gap-2 text-xs text-muted-foreground mb-4 pt-2 border-t border-border/60">
                      <span>By: <strong className="text-foreground">{note.uploader_name || "Community Member"}</strong></span>
                      {isAdminNote && (
                        <span className="flex items-center gap-0.5 text-blue-500 font-medium" title="Verified Admin Note">
                          <BadgeCheck className="h-3.5 w-3.5 fill-blue-500 text-card" />
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="space-y-2 pt-2">
                    <div className="flex gap-2">
                      {note.file_url && (
                        <>
                          <Button
                            size="sm"
                            variant="outline"
                            className="flex-1 gap-1.5 text-xs h-9 cursor-pointer hover:bg-secondary"
                            onClick={() => {
                              setViewingNote(note);
                              incrementNoteView(note.id);
                            }}
                          >
                            <Eye className="h-3.5 w-3.5 text-accent" /> View PDF
                          </Button>
                          <Button
                            size="sm"
                            className="flex-1 gap-1.5 text-xs h-9 gradient-spark text-spark-foreground border-0 font-medium cursor-pointer shadow-xs"
                            onClick={() => {
                              downloadNoteDocument(note.file_url!, note.file_name || `${note.title}.pdf`);
                              recordNoteDownload(note, user?.uid);
                              toast({ title: "Downloading PDF...", description: `${note.title}` });
                            }}
                          >
                            <Download className="h-3.5 w-3.5" /> Download
                          </Button>
                        </>
                      )}
                    </div>

                    {user && note.user_id && note.user_id !== user.uid && (
                      <Button
                        size="sm"
                        variant="ghost"
                        className="w-full gap-1.5 text-xs h-8 text-muted-foreground hover:text-foreground"
                        onClick={() => handleChatWithUploader(note.user_id, note.uploader_name)}
                      >
                        <MessageSquare className="h-3.5 w-3.5 text-accent" /> Chat with Uploader
                      </Button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="py-20 text-center rounded-2xl border border-dashed border-border p-8 bg-card/50">
            <BookOpen className="h-10 w-10 text-muted-foreground mx-auto mb-3 opacity-60" />
            <h3 className="font-heading text-lg font-semibold text-foreground mb-1">
              {searchQuery ? `No notes matching "${searchQuery}"` : `No notes uploaded yet for ${title}`}
            </h3>
            <p className="text-sm text-muted-foreground mb-4">
              Be the first to upload and share study materials for this subject!
            </p>
            <Link to="/upload-notes">
              <Button className="gradient-spark text-spark-foreground border-0 text-sm">
                Upload {title} Notes
              </Button>
            </Link>
          </div>
        )}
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

export default SubjectPage;
