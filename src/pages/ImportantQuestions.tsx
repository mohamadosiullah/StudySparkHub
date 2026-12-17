import { useState, useEffect } from "react";
import { Helmet } from "react-helmet-async";
import { CheckCircle2, ChevronDown, ChevronUp, BookOpen, Send, Plus, Sparkles, Filter } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/use-toast";
import {
  getApprovedQuestions,
  addImportantQuestion,
  addAdminNotification
} from "@/integrations/firebase/db";
import type { ImportantQuestionItem } from "@/integrations/firebase/types";

const SUBJECTS = [
  "Physics",
  "Computer Science",
  "English",
  "Mathematics",
  "Chemistry",
  "Nepali",
  "Biology",
  "Botany",
  "Zoology"
];

const ImportantQuestions = () => {
  const { user, profile, isAdmin } = useAuth();
  const { toast } = useToast();
  const [questions, setQuestions] = useState<ImportantQuestionItem[]>([]);
  const [activeTab, setActiveTab] = useState("All");
  const [openIds, setOpenIds] = useState<Set<string>>(new Set());
  const [showForm, setShowForm] = useState(false);
  const [loadingList, setLoadingList] = useState(true);

  // Form state
  const [formSubject, setFormSubject] = useState(SUBJECTS[0]);
  const [formClass, setFormClass] = useState("11");
  const [formChapter, setFormChapter] = useState("");
  const [formQuestion, setFormQuestion] = useState("");
  const [formAnswer, setFormAnswer] = useState("");
  const [loadingSubmit, setLoadingSubmit] = useState(false);

  useEffect(() => {
    fetchQuestions();
  }, []);

  const fetchQuestions = async () => {
    setLoadingList(true);
    try {
      const data = await getApprovedQuestions();
      setQuestions(data);
      // Auto open first question
      if (data.length > 0) {
        setOpenIds(new Set([data[0].id]));
      }
    } catch (err) {
      console.error("Error fetching questions:", err);
    } finally {
      setLoadingList(false);
    }
  };

  const toggleOpen = (id: string) => {
    setOpenIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      toast({ variant: "destructive", title: "Please log in", description: "You need an account to post important questions." });
      return;
    }
    if (!formQuestion.trim() || !formAnswer.trim()) {
      toast({ variant: "destructive", title: "Missing fields", description: "Please provide both question and answer." });
      return;
    }

    setLoadingSubmit(true);
    try {
      const isAutoApproved = isAdmin;
      await addImportantQuestion({
        user_id: user.uid,
        subject: formSubject,
        class: formClass,
        chapter: formChapter,
        question: formQuestion.trim(),
        answer: formAnswer.trim(),
        author_name: profile?.full_name || user.email?.split("@")[0] || "Student",
        is_approved: isAutoApproved,
        created_at: new Date().toISOString()
      });

      await addAdminNotification({
        type: "question",
        message: `New important question posted for ${formSubject}: "${formQuestion.substring(0, 40)}..."`,
        user_name: profile?.full_name || user.email || "Student",
        user_id: user.uid
      });

      toast({
        title: isAutoApproved ? "Question Published!" : "Question Submitted!",
        description: isAutoApproved
          ? "Your question is live on the store."
          : "Thank you! Your question will appear after admin review."
      });

      setFormChapter("");
      setFormQuestion("");
      setFormAnswer("");
      setShowForm(false);
      fetchQuestions();
    } catch (err: any) {
      toast({ variant: "destructive", title: "Error submitting question", description: err.message });
    } finally {
      setLoadingSubmit(false);
    }
  };

  const filtered = activeTab === "All" ? questions : questions.filter((q) => q.subject === activeTab);

  return (
    <>
      <Helmet>
        <title>Important Questions & Exam Answers — StudySpark</title>
        <meta
          name="description"
          content="Master high-yield examination questions, derivations, and model answers curated by top students and educators on StudySpark."
        />
        <link rel="canonical" href="https://studysparknote.lovable.app/important-questions" />
      </Helmet>

      <div className="min-h-screen py-10">
        <div className="section-container">
          <div className="mb-10 flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div>
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-accent/10 text-accent text-xs font-semibold mb-2">
                <Sparkles className="h-3.5 w-3.5" /> Exam Preparation Store
              </div>
              <h1 className="mb-2 font-heading text-3xl font-bold text-foreground md:text-4xl">
                Important <span className="text-gradient">Questions & Answers</span>
              </h1>
              <p className="text-muted-foreground text-sm">
                Curated high-priority questions with detailed solutions and step-by-step proofs
              </p>
            </div>

            {user ? (
              <Button
                onClick={() => setShowForm(!showForm)}
                className="gradient-spark text-spark-foreground border-0 gap-2 shadow-sm"
              >
                <Plus className="h-4 w-4" /> {showForm ? "Close Form" : "Post Question"}
              </Button>
            ) : (
              <a href="/auth">
                <Button variant="outline" className="text-xs">Log in to Post Question</Button>
              </a>
            )}
          </div>

          {/* Post Question Form */}
          {showForm && user && (
            <form
              onSubmit={handleSubmit}
              className="mb-10 max-w-2xl space-y-4 rounded-2xl border border-border bg-card p-6 md:p-8 shadow-sm"
            >
              <div className="flex items-center justify-between border-b border-border pb-3">
                <h3 className="font-heading text-lg font-bold text-foreground">Post a New Question & Answer</h3>
                <span className="text-xs text-muted-foreground">{isAdmin ? "Admin (Auto-approved)" : "Under Review"}</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-foreground">Subject</label>
                  <select
                    value={formSubject}
                    onChange={(e) => setFormSubject(e.target.value)}
                    className="h-11 w-full rounded-lg border border-input bg-background px-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                  >
                    {SUBJECTS.map((s) => (
                      <option key={s} value={s}>{s}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-foreground">Class / Grade</label>
                  <input
                    value={formClass}
                    onChange={(e) => setFormClass(e.target.value)}
                    placeholder="e.g. 11, 12, or Bachelor"
                    className="h-11 w-full rounded-lg border border-input bg-background px-3 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-foreground">Chapter / Topic</label>
                <input
                  value={formChapter}
                  onChange={(e) => setFormChapter(e.target.value)}
                  placeholder="e.g. Chapter 3 - Laws of Motion"
                  className="h-11 w-full rounded-lg border border-input bg-background px-3 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-foreground">Question</label>
                <textarea
                  required
                  value={formQuestion}
                  onChange={(e) => setFormQuestion(e.target.value)}
                  placeholder="Type the full exam question or problem statement..."
                  rows={3}
                  className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring resize-none"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-foreground">Complete Solution / Answer</label>
                <textarea
                  required
                  value={formAnswer}
                  onChange={(e) => setFormAnswer(e.target.value)}
                  placeholder="Provide complete step-by-step answer, formulas, and explanation..."
                  rows={5}
                  className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring resize-none font-mono text-xs"
                />
              </div>

              <Button
                type="submit"
                disabled={loadingSubmit}
                className="w-full gradient-spark text-spark-foreground border-0 h-11 gap-2 font-semibold"
              >
                <Send className="h-4 w-4" /> {loadingSubmit ? "Submitting..." : "Submit Question"}
              </Button>
            </form>
          )}

          {/* Subject Filter Tabs */}
          <div className="mb-8 flex flex-wrap gap-2 items-center">
            <Filter className="h-4 w-4 text-muted-foreground mr-1" />
            {["All", ...SUBJECTS].map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setActiveTab(s)}
                className={`rounded-xl px-4 py-2 text-xs font-semibold transition-all ${
                  activeTab === s
                    ? "gradient-spark text-spark-foreground shadow-md"
                    : "bg-secondary text-muted-foreground hover:text-foreground"
                }`}
              >
                {s}
              </button>
            ))}
          </div>

          {/* Questions Accordion List */}
          {loadingList ? (
            <div className="py-20 text-center text-muted-foreground text-sm">
              Loading questions from Firebase store...
            </div>
          ) : filtered.length === 0 ? (
            <div className="py-16 text-center rounded-2xl border border-dashed border-border p-8 bg-card/40">
              <BookOpen className="h-10 w-10 text-muted-foreground mx-auto mb-2 opacity-60" />
              <p className="text-foreground font-medium mb-1">No questions found in {activeTab}</p>
              <p className="text-xs text-muted-foreground mb-4">Post the first question for this subject!</p>
              {user && (
                <Button size="sm" onClick={() => setShowForm(true)} className="gradient-spark text-spark-foreground border-0 text-xs">
                  Add Question
                </Button>
              )}
            </div>
          ) : (
            <div className="space-y-3">
              {filtered.map((q) => {
                const isOpen = openIds.has(q.id);
                return (
                  <div
                    key={q.id}
                    className="rounded-2xl border border-border bg-card overflow-hidden shadow-sm transition-all"
                  >
                    <button
                      type="button"
                      onClick={() => toggleOpen(q.id)}
                      className="flex w-full items-center justify-between p-5 text-left hover:bg-secondary/30 transition-colors"
                    >
                      <div className="flex items-start gap-3.5 pr-4">
                        <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-accent/10 text-accent shrink-0 mt-0.5">
                          <BookOpen className="h-4 w-4" />
                        </div>
                        <div>
                          <span className="font-heading text-base font-bold text-foreground block">
                            {q.question}
                          </span>
                          <div className="flex flex-wrap items-center gap-2 mt-2">
                            <span className="rounded-md bg-accent/10 px-2.5 py-0.5 text-xs font-semibold text-accent">
                              {q.subject}
                            </span>
                            {q.chapter && (
                              <span className="text-xs text-muted-foreground font-medium">
                                {q.chapter}
                              </span>
                            )}
                            {q.class && (
                              <span className="text-xs text-muted-foreground font-medium">
                                • Class {q.class}
                              </span>
                            )}
                            {q.author_name && (
                              <span className="text-xs text-muted-foreground opacity-80">
                                • Contributed by {q.author_name}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                      <div className="p-1 rounded-lg bg-secondary text-muted-foreground shrink-0">
                        {isOpen ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                      </div>
                    </button>

                    {isOpen && (
                      <div className="border-t border-border bg-secondary/10 px-6 py-5">
                        <div className="mb-2 flex items-center justify-between">
                          <span className="text-xs font-bold text-accent uppercase tracking-wider">Solution & Explanation</span>
                          <span className="text-[11px] text-muted-foreground">
                            {new Date(q.created_at).toLocaleDateString()}
                          </span>
                        </div>
                        <div className="text-sm text-foreground whitespace-pre-wrap leading-relaxed font-sans bg-card p-4 rounded-xl border border-border/60">
                          {q.answer}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </>
  );
};

export default ImportantQuestions;
