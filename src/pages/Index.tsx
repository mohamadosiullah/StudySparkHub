import { Link } from "react-router-dom";
import { Helmet } from "react-helmet-async";
import {
  BookOpen,
  HelpCircle,
  MessageSquare,
  ShieldCheck,
  Star,
  Users,
  Download,
  ArrowRight,
  Code,
  Atom,
  FlaskConical,
  Calculator,
  Languages,
  Scroll,
  Dna,
  Leaf,
  Bug,
  TestTube,
  Sparkles,
  Trophy,
  Bell,
  Heart,
  Eye,
  CheckCircle2,
  Trash2,
  Edit2,
  Send,
  MessageCircle
} from "lucide-react";
import { Button } from "@/components/ui/button";
import heroBg from "@/assets/hero-bg.jpg";
import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/use-toast";
import { motion } from "framer-motion";
import {
  getApprovedNotes,
  getActiveNotices,
  getAllUsers,
  getUserFavorites,
  toggleFavorite,
  getPublicQuestions,
  addPublicQuestion,
  getPublicAnswers,
  addPublicAnswer,
  getReviews
} from "@/integrations/firebase/db";
import type { PublicQuestionItem, PublicAnswerItem, ReviewItem } from "@/integrations/firebase/types";

const subjects = [
  { name: "Physics", path: "/subjects/physics", icon: Atom, count: "All Chapters", desc: "Mechanics, Optics, Thermodynamics, Modern Physics" },
  { name: "Computer Science", path: "/subjects/computer", icon: Code, count: "All Chapters", desc: "C++, Python, OOP, DSA, Web Tech, Database" },
  { name: "English", path: "/subjects/english", icon: Languages, count: "All Chapters", desc: "Grammar, Essays, Stories, Poem Analysis, Reports" },
  { name: "Mathematics", path: "/subjects/mathematics", icon: Calculator, count: "All Chapters", desc: "Calculus, Vectors, Coordinate Geometry, Matrices" },
  { name: "Chemistry", path: "/subjects/chemistry", icon: FlaskConical, count: "All Chapters", desc: "Physical, Organic, Inorganic Chemistry, Equations" },
  { name: "Nepali", path: "/subjects/nepali", icon: Scroll, count: "All Chapters", desc: "Byakaran, Sahitya, Nibandha, Byakhya" },
  { name: "Biology", path: "/subjects/biology", icon: Dna, count: "All Chapters", desc: "Cytology, Genetics, Ecology, Physiology" },
  { name: "Botany", path: "/subjects/botany", icon: Leaf, count: "All Chapters", desc: "Plant Anatomy, Physiology, Cryptogams, Phanerogams" },
  { name: "Zoology", path: "/subjects/zoology", icon: Bug, count: "All Chapters", desc: "Animal Diversity, Human Biology, Embryology" },
  { name: "Physics Lab", path: "/subjects/physics-lab", icon: Atom, count: "Lab Manual", desc: "Practical manual, calculations, Viva questions" },
  { name: "Chemistry Lab", path: "/subjects/chemistry-lab", icon: TestTube, count: "Lab Manual", desc: "Salt analysis, titration, lab procedures" },
  { name: "Other Subjects", path: "/subjects/other", icon: BookOpen, count: "General", desc: "Economics, Social Studies, General Science" },
];

const features = [
  { icon: BookOpen, title: "Curated Chapter Notes", desc: "Structured, high-yield notes written and verified for board exams and coursework." },
  { icon: HelpCircle, title: "Exam Question Store", desc: "Past questions, step-by-step mathematical proofs, derivations, and model answers." },
  { icon: MessageSquare, title: "Community Q&A & Chat", desc: "Ask public study questions, get peer answers, and directly chat with note authors." },
  { icon: ShieldCheck, title: "Verified & Moderated", desc: "Quality-checked by top students and educators before public publishing." },
];

const Index = () => {
  const { user, profile, isAdmin } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  // Data fetching with react-query & Firestore
  const { data: recentNotes = [] } = useQuery({
    queryKey: ["recent-notes"],
    queryFn: () => getApprovedNotes(),
  });

  const { data: notices = [] } = useQuery({
    queryKey: ["active-notices"],
    queryFn: () => getActiveNotices(),
  });

  const { data: reviews = [] } = useQuery({
    queryKey: ["reviews-home"],
    queryFn: () => getReviews(),
  });

  const { data: usersList = [] } = useQuery({
    queryKey: ["users-list"],
    queryFn: () => getAllUsers(),
  });

  const { data: favorites = [] } = useQuery({
    queryKey: ["user-favorites", user?.uid],
    enabled: !!user,
    queryFn: () => (user ? getUserFavorites(user.uid) : []),
  });

  const { data: publicQuestions = [] } = useQuery({
    queryKey: ["public-questions"],
    queryFn: () => getPublicQuestions(),
  });

  const { data: publicAnswers = [] } = useQuery({
    queryKey: ["public-answers"],
    queryFn: () => getPublicAnswers(),
  });

  // Public Q&A state
  const [qName, setQName] = useState("");
  const [qText, setQText] = useState("");
  const [replyingTo, setReplyingTo] = useState<string | null>(null);
  const [answerName, setAnswerName] = useState("");
  const [answerText, setAnswerText] = useState("");

  const handleToggleFav = async (noteId: string) => {
    if (!user) {
      toast({ variant: "destructive", title: "Please log in", description: "You need an account to favorite notes." });
      return;
    }
    const isAdded = await toggleFavorite(user.uid, noteId);
    toast({
      title: isAdded ? "Added to Favorites" : "Removed from Favorites"
    });
    queryClient.invalidateQueries({ queryKey: ["user-favorites"] });
  };

  const handlePostQuestion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!qText.trim()) return;
    const authorName = qName.trim() || profile?.full_name || user?.email?.split("@")[0] || "Student";
    await addPublicQuestion({
      user_id: user?.uid || "guest",
      question: qText.trim(),
      author_name: authorName,
      created_at: new Date().toISOString()
    });
    setQText("");
    setQName("");
    queryClient.invalidateQueries({ queryKey: ["public-questions"] });
    toast({ title: "Question posted to Community Board!" });
  };

  const handlePostAnswer = async (questionId: string) => {
    if (!answerText.trim()) return;
    const authorName = answerName.trim() || profile?.full_name || user?.email?.split("@")[0] || "Student";
    await addPublicAnswer({
      question_id: questionId,
      user_id: user?.uid || "guest",
      author_name: authorName,
      answer: answerText.trim(),
      created_at: new Date().toISOString()
    });
    setAnswerText("");
    setAnswerName("");
    setReplyingTo(null);
    queryClient.invalidateQueries({ queryKey: ["public-answers"] });
    toast({ title: "Answer posted!" });
  };

  // Find top contributor from notes
  const noteAuthorCounts: Record<string, { name: string; count: number; avatar?: string | null }> = {};
  recentNotes.forEach((n) => {
    const author = n.uploader_name || "Community Member";
    if (!noteAuthorCounts[author]) {
      noteAuthorCounts[author] = { name: author, count: 0 };
    }
    noteAuthorCounts[author].count += 1;
  });
  const topContributorName = Object.keys(noteAuthorCounts).sort(
    (a, b) => noteAuthorCounts[b].count - noteAuthorCounts[a].count
  )[0];
  const topContributor = topContributorName ? noteAuthorCounts[topContributorName] : null;

  return (
    <div className="min-h-screen">
      <Helmet>
        <title>StudySpark — Curated Notes & Study Materials for Students</title>
        <meta
          name="description"
          content="Free curated study notes, important questions, peer reviews, and resources across Physics, Chemistry, Math, Biology, CS, English and Nepali."
        />
        <link rel="canonical" href="https://studysparknote.lovable.app/" />
        <meta property="og:title" content="StudySpark — Curated Notes & Study Materials" />
        <meta property="og:description" content="Free curated study notes, important questions, and resources across multiple subjects — built by students, for students." />
      </Helmet>

      {/* Hero Section */}
      <section className="relative overflow-hidden">
        <div className="absolute inset-0">
          <img src={heroBg} alt="Study Library" className="h-full w-full object-cover" width={1920} height={1080} />
          <div className="absolute inset-0 bg-navy-dark/75" />
          <div className="pointer-events-none absolute -top-24 -left-24 h-96 w-96 rounded-full bg-[hsl(var(--brand-blue))] opacity-25 blur-3xl" />
          <div className="pointer-events-none absolute top-1/3 -right-32 h-[28rem] w-[28rem] rounded-full bg-[hsl(var(--brand-violet))] opacity-25 blur-3xl" />
        </div>

        <div className="relative section-container py-20 md:py-32">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, ease: "easeOut" }}
            className="max-w-3xl"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ delay: 0.1, duration: 0.4 }}
              className="mb-4 inline-flex items-center gap-2 rounded-full border border-spark/30 bg-spark/10 px-4 py-1.5 text-xs md:text-sm font-medium text-spark"
            >
              <Sparkles className="h-3.5 w-3.5" /> Empowering All Science & Management Students
            </motion.div>
            <h1 className="mb-6 font-heading text-4xl font-bold leading-tight tracking-tight text-white md:text-6xl">
              Free Curated Notes & <span className="text-gradient">Exam Solutions</span>
            </h1>
            <p className="mb-8 text-base md:text-lg leading-relaxed text-slate-200">
              Access comprehensive chapter-wise study notes, important exam questions, step-by-step formulas, and practical lab manuals. Study smarter with StudySpark.
            </p>
            <div className="flex flex-wrap gap-4">
              <a href="#subjects-section">
                <Button size="lg" className="gradient-spark text-spark-foreground font-semibold border-0 gap-2 text-base px-6 shadow-lg hover:shadow-xl transition-all duration-300">
                  <BookOpen className="h-5 w-5" /> Explore Subjects
                </Button>
              </a>
              <Link to="/important-questions">
                <Button size="lg" variant="outline" className="border-white/30 text-white hover:bg-white/10 gap-2 text-base px-6 transition-all duration-300">
                  Important Questions <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
            </div>
          </motion.div>
        </div>
      </section>

      {/* Top Contributor Banner */}
      {topContributor && (
        <motion.section
          initial={{ opacity: 0, y: 15 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2, duration: 0.5 }}
          className="py-4 bg-accent/10 border-b border-border"
        >
          <div className="section-container flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-accent text-accent-foreground font-bold shadow-xs">
                <Trophy className="h-5 w-5" />
              </div>
              <div>
                <p className="text-xs font-semibold text-accent uppercase tracking-wider">Top Contributor of the Month</p>
                <p className="text-sm font-bold text-foreground">{topContributor.name} — {topContributor.count} curated chapters shared</p>
              </div>
            </div>
            <Link to="/upload-notes">
              <Button size="sm" variant="outline" className="text-xs hidden sm:flex hover:bg-accent/10">
                Upload & Become Top Contributor
              </Button>
            </Link>
          </div>
        </motion.section>
      )}

      {/* Active Notices */}
      {notices.length > 0 && (
        <section className="py-6 bg-secondary/30 border-b border-border">
          <div className="section-container">
            <div className="flex items-center gap-2 mb-3">
              <Bell className="h-4 w-4 text-accent" />
              <h3 className="font-heading text-sm font-bold uppercase tracking-wider text-foreground">Official Announcements</h3>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              {notices.map((n, i) => (
                <motion.div
                  key={n.id}
                  initial={{ opacity: 0, y: 10 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                  transition={{ delay: i * 0.08, duration: 0.4 }}
                  className="rounded-xl border border-border bg-card p-4 shadow-xs"
                >
                  <p className="font-bold text-foreground text-sm mb-1">{n.title}</p>
                  <p className="text-xs text-muted-foreground leading-relaxed">{n.content}</p>
                  <p className="text-[10px] text-muted-foreground mt-2">{new Date(n.created_at).toLocaleDateString()}</p>
                </motion.div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Subjects Grid */}
      <section id="subjects-section" className="py-20">
        <div className="section-container">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.5 }}
            className="mb-12 text-center max-w-2xl mx-auto"
          >
            <h2 className="mb-3 font-heading text-3xl font-bold text-foreground md:text-4xl">
              Explore <span className="text-gradient">Subjects</span>
            </h2>
            <p className="text-muted-foreground text-sm">
              Select your subject to download PDF notes, view chapter summaries, and practice past board questions.
            </p>
          </motion.div>

          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {subjects.map((s, i) => {
              const Icon = s.icon;
              return (
                <motion.div
                  key={s.name}
                  initial={{ opacity: 0, y: 20 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                  transition={{ delay: (i % 4) * 0.08, duration: 0.4 }}
                  whileHover={{ y: -4 }}
                >
                  <Link
                    to={s.path}
                    className="card-hover group block h-full rounded-2xl border border-border bg-card p-6 shadow-xs transition-all hover:border-accent/40 hover:shadow-md"
                  >
                    <div className="mb-4 flex items-center justify-between">
                      <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-accent/10 text-accent transition-transform duration-300 group-hover:scale-110 group-hover:bg-accent group-hover:text-accent-foreground">
                        <Icon className="h-6 w-6" />
                      </div>
                      <span className="text-xs font-semibold text-accent rounded-full bg-accent/10 px-2.5 py-1">
                        {s.count}
                      </span>
                    </div>
                    <h3 className="mb-1 font-heading text-lg font-bold text-foreground group-hover:text-accent transition-colors">
                      {s.name}
                    </h3>
                    <p className="text-xs text-muted-foreground leading-relaxed">
                      {s.desc}
                    </p>
                  </Link>
                </motion.div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Features Overview */}
      <section className="py-16 bg-secondary/30 border-y border-border">
        <div className="section-container">
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {features.map((f, idx) => {
              const Icon = f.icon;
              return (
                <motion.div
                  key={f.title}
                  initial={{ opacity: 0, y: 15 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                  transition={{ delay: idx * 0.1, duration: 0.4 }}
                  className="rounded-2xl border border-border bg-card p-6 shadow-xs"
                >
                  <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl bg-accent/10 text-accent">
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="font-heading text-base font-bold text-foreground mb-1.5">{f.title}</h3>
                  <p className="text-xs text-muted-foreground leading-relaxed">{f.desc}</p>
                </motion.div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Community Q&A Board */}
      <section className="py-20">
        <div className="section-container">
          <div className="mb-10 flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div>
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-accent/10 text-accent text-xs font-semibold mb-2">
                <MessageSquare className="h-3.5 w-3.5" /> Interactive Discussion Board
              </div>
              <h2 className="font-heading text-3xl font-bold text-foreground">
                Community <span className="text-gradient">Q&A</span>
              </h2>
              <p className="text-muted-foreground text-sm mt-1">
                Got a doubt in any subject? Ask the community and receive peer answers.
              </p>
            </div>
          </div>

          {/* Ask Question Form */}
          <form
            onSubmit={handlePostQuestion}
            className="mb-10 space-y-3 rounded-2xl border border-border bg-card p-6 shadow-sm"
          >
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <input
                value={qName}
                onChange={(e) => setQName(e.target.value)}
                placeholder="Your Name (or Student)"
                className="h-10 rounded-lg border border-input bg-background px-3 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring"
              />
              <input
                required
                value={qText}
                onChange={(e) => setQText(e.target.value)}
                placeholder="Ask any question about Physics, Maths, Coding..."
                className="sm:col-span-2 h-10 rounded-lg border border-input bg-background px-3 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring"
              />
            </div>
            <div className="flex justify-end">
              <Button type="submit" size="sm" className="gradient-spark text-spark-foreground font-medium border-0 gap-1.5">
                <Send className="h-3.5 w-3.5" /> Post Question
              </Button>
            </div>
          </form>

          {/* Public Questions Feed */}
          <div className="space-y-4">
            {publicQuestions.map((q) => {
              const answers = publicAnswers.filter((a) => a.question_id === q.id);
              const isReplying = replyingTo === q.id;

              return (
                <div key={q.id} className="rounded-2xl border border-border bg-card p-5 shadow-sm space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="font-bold text-foreground text-sm">{q.question}</p>
                      <p className="text-xs text-muted-foreground mt-1">
                        Asked by <strong className="text-foreground">{q.author_name || "Student"}</strong> • {new Date(q.created_at).toLocaleDateString()}
                      </p>
                    </div>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => setReplyingTo(isReplying ? null : q.id)}
                      className="text-xs text-accent hover:text-accent"
                    >
                      <MessageCircle className="h-3.5 w-3.5 mr-1" /> Reply
                    </Button>
                  </div>

                  {/* Answers */}
                  {answers.length > 0 && (
                    <div className="space-y-2 pt-2 border-t border-border/50">
                      {answers.map((ans) => (
                        <div key={ans.id} className="rounded-xl bg-secondary/40 p-3 text-xs">
                          <div className="flex items-center justify-between mb-1">
                            <span className="font-semibold text-foreground">{ans.author_name || "Student"}</span>
                            <span className="text-[10px] text-muted-foreground">{new Date(ans.created_at).toLocaleDateString()}</span>
                          </div>
                          <p className="text-muted-foreground leading-relaxed">{ans.answer}</p>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Reply form */}
                  {isReplying && (
                    <div className="space-y-2 pt-2 border-t border-border">
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                        <input
                          value={answerName}
                          onChange={(e) => setAnswerName(e.target.value)}
                          placeholder="Your Name"
                          className="h-9 rounded-lg border border-input bg-background px-3 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                        />
                        <input
                          value={answerText}
                          onChange={(e) => setAnswerText(e.target.value)}
                          placeholder="Type your answer or solution..."
                          className="sm:col-span-2 h-9 rounded-lg border border-input bg-background px-3 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                        />
                      </div>
                      <div className="flex justify-end gap-2">
                        <Button size="sm" variant="ghost" className="h-8 text-xs" onClick={() => setReplyingTo(null)}>Cancel</Button>
                        <Button size="sm" className="h-8 text-xs gradient-spark text-spark-foreground border-0" onClick={() => handlePostAnswer(q.id)}>Post Answer</Button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>
    </div>
  );
};

export default Index;
