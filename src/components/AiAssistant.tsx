import { useState, useRef, useEffect } from "react";
import { Bot, Send, X, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";

type Message = { role: "user" | "assistant"; content: string };

const SUBJECT_KNOWLEDGE: Record<string, string> = {
  physics: "Physics resources on StudySpark cover Mechanics, Thermodynamics, Optics, Modern Physics, Magnetism, and Electrostatics with full class 11 & 12 derivations and past question solutions.",
  math: "Mathematics covers Calculus (Derivatives, Integrals), Vectors, Matrices, Coordinate Geometry, Trigonometry, and Probability with solved board examination questions.",
  chemistry: "Chemistry contains Physical Chemistry (Thermodynamics, Chemical Kinetics, Equilibrium), Organic Chemistry reaction mechanisms, and Inorganic Chemistry periodic trends.",
  computer: "Computer Science covers C Programming, Object Oriented Programming, Data Structures, Web Technology (HTML, CSS, JS), Database Management (SQL/Firebase), and Networking.",
  english: "English notes provide summaries, character sketches, themes, and short/long answer guides for all poems, essays, and stories in the curriculum.",
  nepali: "Nepali notes include comprehensive chapter summaries, byakaran (grammar), essay outlines, and question answers."
};

const AiAssistant = () => {
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState<Message[]>([
    {
      role: "assistant",
      content:
        "Hi! I'm StudySpark AI — your smart study assistant. Ask me anything about physics, mathematics, chemistry, computer science, English, or about exploring and uploading notes on StudySpark!",
    },
  ]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [messages]);

  const generateAnswer = (userQuery: string): string => {
    const q = userQuery.toLowerCase();
    for (const [key, desc] of Object.entries(SUBJECT_KNOWLEDGE)) {
      if (q.includes(key)) {
        return desc;
      }
    }
    if (q.includes("note") || q.includes("upload") || q.includes("pdf")) {
      return "You can download notes directly from any Subject page, or upload your own handwritten/digital notes via the 'Upload Note' button at the top!";
    }
    if (q.includes("question") || q.includes("important") || q.includes("exam")) {
      return "Check out our 'Important Questions' tab in the navigation bar! It includes high-yield questions sorted by subject, class, and chapter with complete step-by-step solutions.";
    }
    if (q.includes("admin") || q.includes("contact") || q.includes("founder")) {
      return "StudySpark was founded by Mohammad Osiullah (NSS Lainchaur, Class 11 & 12 Science). You can reach out directly via the Contact page or email mdasiullah195@gmail.com.";
    }
    return `Great question about "${userQuery}"! You can find detailed notes and important practice questions in the respective subject sections on the homepage. Let me know if you need help with a specific chapter!`;
  };

  const sendMessage = async () => {
    if (!input.trim() || loading) return;
    const userMsg: Message = { role: "user", content: input.trim() };
    const allMessages = [...messages, userMsg];
    setMessages(allMessages);
    setInput("");
    setLoading(true);

    setTimeout(() => {
      const reply = generateAnswer(userMsg.content);
      setMessages([...allMessages, { role: "assistant", content: reply }]);
      setLoading(false);
    }, 450);
  };

  return (
    <>
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="fixed bottom-6 right-6 z-50 flex h-14 w-14 items-center justify-center rounded-full gradient-spark text-spark-foreground shadow-lg hover:shadow-xl transition-all"
        title="StudySpark AI Assistant"
      >
        {isOpen ? <X className="h-6 w-6" /> : <Bot className="h-6 w-6" />}
      </button>

      {isOpen && (
        <div className="fixed bottom-24 right-4 z-50 w-[90vw] max-w-[440px] rounded-2xl border border-border bg-card shadow-2xl animate-scale-in overflow-hidden flex flex-col h-[520px]">
          <div className="gradient-navy p-4 flex items-center justify-between text-primary-foreground">
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-accent/20 text-accent">
                <Sparkles className="h-5 w-5" />
              </div>
              <div>
                <h3 className="font-heading text-sm font-bold text-primary-foreground">StudySpark AI Tutor</h3>
                <p className="text-[11px] text-primary-foreground/70">Subject & Resource Assistant</p>
              </div>
            </div>
            <button onClick={() => setIsOpen(false)} className="text-primary-foreground/70 hover:text-primary-foreground">
              <X className="h-5 w-5" />
            </button>
          </div>

          <div ref={scrollRef} className="flex-1 overflow-y-auto p-4 space-y-3 bg-card">
            {messages.map((msg, i) => (
              <div key={i} className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}>
                <div
                  className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed ${
                    msg.role === "user" ? "gradient-spark text-spark-foreground" : "bg-secondary text-foreground"
                  }`}
                >
                  {msg.content}
                </div>
              </div>
            ))}
            {loading && (
              <div className="flex justify-start">
                <div className="bg-secondary rounded-xl px-3.5 py-2.5 text-xs text-muted-foreground animate-pulse">
                  Analyzing study resources...
                </div>
              </div>
            )}
          </div>

          <div className="border-t border-border p-3 flex gap-2 bg-card">
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && sendMessage()}
              placeholder="Ask a question about any subject..."
              className="flex-1 h-10 rounded-xl border border-input bg-background px-3 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring"
            />
            <Button size="icon" onClick={sendMessage} disabled={loading} className="h-10 w-10 gradient-spark text-spark-foreground border-0">
              <Send className="h-4 w-4" />
            </Button>
          </div>
        </div>
      )}
    </>
  );
};

export default AiAssistant;
