import { useState, useRef, useEffect } from "react";
import { Bot, Send, X, Sparkles, RotateCcw, AlertCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/useAuth";

type Message = { role: "user" | "assistant"; content: string; error?: boolean };

const SUBJECT_OPTIONS = [
  "All Subjects",
  "Physics",
  "Chemistry",
  "Mathematics",
  "Computer Science",
  "Biology",
  "English",
  "Nepali",
  "Accountancy & Economics",
];

const QUICK_PROMPTS = [
  "Explain Newton's laws with real-life examples",
  "How to balance redox equations step by step?",
  "Explain limits and derivatives from first principles",
  "Write and explain a C program using pointers",
];

const WELCOME_MESSAGE: Message = {
  role: "assistant",
  content:
    "Hi! I'm your StudySpark AI Tutor. Ask me any doubt across Physics, Chemistry, Mathematics, Computer Science, Biology, English, Nepali, or exam preparation — I'll explain concepts step by step and remember your follow-up questions.",
};

const AiAssistant = () => {
  const { profile } = useAuth();
  const [isOpen, setIsOpen] = useState(false);
  const [subjectHint, setSubjectHint] = useState("All Subjects");
  const [messages, setMessages] = useState<Message[]>([WELCOME_MESSAGE]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [lastFailedInput, setLastFailedInput] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = scrollRef.current;
    if (el) {
      el.scrollTop = el.scrollHeight;
    }
  }, [messages, loading]);

  const sendMessage = async (overrideText?: string) => {
    const queryText = (overrideText ?? input).trim();
    if (!queryText || loading) return;

    const userMsg: Message = { role: "user", content: queryText };
    const cleanHistory = messages.filter((m) => !m.error);
    const nextConversation = overrideText ? [...cleanHistory] : [...cleanHistory, userMsg];
    if (!overrideText) {
      setMessages(nextConversation);
      setInput("");
    } else if (messages[messages.length - 1]?.content !== queryText) {
      nextConversation.push(userMsg);
      setMessages(nextConversation);
    }

    setLastFailedInput(null);
    setLoading(true);

    try {
      const response = await fetch("/api/ai/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: nextConversation.map(({ role, content }) => ({ role, content })),
          subjectHint: subjectHint !== "All Subjects" ? subjectHint : undefined,
          studentName: profile?.full_name || undefined,
        }),
      });

      const data = (await response.json().catch(() => ({}))) as {
        reply?: string;
        error?: string;
      };

      if (!response.ok || !data.reply) {
        throw new Error(data.error || `AI service returned HTTP ${response.status}.`);
      }

      setMessages([...nextConversation, { role: "assistant", content: data.reply }]);
    } catch (err) {
      const errorMessage =
        err instanceof Error
          ? err.message
          : "Unable to reach the AI Tutor right now. Please try again.";
      setLastFailedInput(queryText);
      setMessages([
        ...nextConversation,
        { role: "assistant", content: errorMessage, error: true },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const resetChat = () => {
    if (loading) return;
    setMessages([WELCOME_MESSAGE]);
    setLastFailedInput(null);
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className="fixed bottom-6 right-6 z-50 flex h-14 w-14 items-center justify-center rounded-full gradient-spark text-spark-foreground shadow-lg hover:shadow-xl transition-all"
        title="StudySpark AI Tutor"
        aria-label="Toggle StudySpark AI Tutor"
      >
        {isOpen ? <X className="h-6 w-6" /> : <Bot className="h-6 w-6" />}
      </button>

      {isOpen && (
        <div className="fixed bottom-24 right-4 z-50 w-[92vw] max-w-[440px] rounded-2xl border border-border bg-card shadow-2xl overflow-hidden flex flex-col h-[560px] max-h-[82dvh]">
          <div className="gradient-navy p-4 flex items-center justify-between text-primary-foreground shrink-0">
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-accent/20 text-accent">
                <Sparkles className="h-5 w-5" />
              </div>
              <div>
                <h3 className="font-heading text-sm font-bold text-primary-foreground">
                  StudySpark AI Tutor
                </h3>
                <p className="text-[11px] text-primary-foreground/75">
                  Multi-Subject Step-by-Step Assistant
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={resetChat}
                className="rounded-lg p-1.5 text-primary-foreground/70 hover:text-primary-foreground hover:bg-white/10 transition-colors"
                title="Start New Conversation"
              >
                <RotateCcw className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="rounded-lg p-1.5 text-primary-foreground/70 hover:text-primary-foreground hover:bg-white/10 transition-colors"
                title="Close"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
          </div>

          {/* Subject Context Picker */}
          <div className="border-b border-border bg-secondary/40 px-3 py-2 flex items-center justify-between gap-2 shrink-0">
            <span className="text-[11px] font-semibold text-muted-foreground">Subject Focus:</span>
            <select
              value={subjectHint}
              onChange={(e) => setSubjectHint(e.target.value)}
              className="h-7 rounded-lg border border-input bg-background px-2 text-[11px] font-medium text-foreground focus:outline-none focus:ring-1 focus:ring-ring"
            >
              {SUBJECT_OPTIONS.map((subj) => (
                <option key={subj} value={subj}>
                  {subj}
                </option>
              ))}
            </select>
          </div>

          <div ref={scrollRef} className="flex-1 min-h-0 overflow-y-auto p-4 space-y-3 bg-card">
            {messages.map((msg, i) => (
              <div
                key={i}
                className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}
              >
                <div
                  className={`max-w-[88%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed whitespace-pre-wrap break-words ${
                    msg.error
                      ? "border border-destructive/40 bg-destructive/10 text-destructive"
                      : msg.role === "user"
                      ? "gradient-spark text-spark-foreground"
                      : "bg-secondary text-foreground"
                  }`}
                >
                  {msg.error && (
                    <div className="flex items-center gap-1.5 font-semibold mb-1">
                      <AlertCircle className="h-3.5 w-3.5 shrink-0" /> AI Service Notice
                    </div>
                  )}
                  {msg.content}
                  {msg.error && lastFailedInput && (
                    <div className="mt-2">
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => sendMessage(lastFailedInput)}
                        className="h-7 text-[11px] border-destructive/40"
                      >
                        Retry Question
                      </Button>
                    </div>
                  )}
                </div>
              </div>
            ))}

            {messages.length === 1 && !loading && (
              <div className="pt-2 space-y-1.5">
                <p className="text-[11px] font-semibold text-muted-foreground">
                  Try asking:
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {QUICK_PROMPTS.map((q) => (
                    <button
                      key={q}
                      type="button"
                      onClick={() => sendMessage(q)}
                      className="rounded-xl border border-border bg-secondary/50 px-2.5 py-1.5 text-left text-[11px] text-foreground hover:border-accent/50 hover:bg-accent/10 transition-colors"
                    >
                      {q}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {loading && (
              <div className="flex justify-start">
                <div className="bg-secondary rounded-2xl px-3.5 py-2.5 text-xs text-muted-foreground animate-pulse">
                  Thinking through your question...
                </div>
              </div>
            )}
          </div>

          <div className="border-t border-border p-3 flex gap-2 bg-card shrink-0">
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  void sendMessage();
                }
              }}
              placeholder="Ask any Physics, Math, CS, Chem, or Bio question..."
              className="flex-1 h-10 rounded-xl border border-input bg-background px-3 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring"
            />
            <Button
              type="button"
              size="icon"
              onClick={() => void sendMessage()}
              disabled={loading || !input.trim()}
              className="h-10 w-10 gradient-spark text-spark-foreground border-0 shrink-0"
            >
              <Send className="h-4 w-4" />
            </Button>
          </div>
        </div>
      )}
    </>
  );
};

export default AiAssistant;
