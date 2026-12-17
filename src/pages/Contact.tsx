import { useState } from "react";
import { Helmet } from "react-helmet-async";
import { Send, Mail, User, MessageSquare, BookOpen, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { addContactMessage, addAdminNotification } from "@/integrations/supabase/db";

const Contact = () => {
  const { toast } = useToast();
  const [form, setForm] = useState({ name: "", email: "", subject: "", message: "" });
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim() || !form.email.trim() || !form.message.trim()) {
      toast({ variant: "destructive", title: "Missing fields", description: "Please complete all required fields." });
      return;
    }

    setLoading(true);
    try {
      await addContactMessage({
        name: form.name.trim(),
        email: form.email.trim(),
        subject: form.subject.trim() || "General Study Inquiry",
        message: form.message.trim(),
        is_read: false,
        created_at: new Date().toISOString()
      });

      await addAdminNotification({
        type: "message",
        message: `New contact inquiry from ${form.name} (${form.email}): "${form.subject || 'Message'}"`,
        user_name: form.name,
      });

      toast({
        title: "Message Sent!",
        description: "Thank you for reaching out. The StudySpark administrative team will respond shortly."
      });
      setForm({ name: "", email: "", subject: "", message: "" });
    } catch (err: any) {
      toast({ variant: "destructive", title: "Failed to send message", description: err.message });
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <Helmet>
        <title>Contact & Inquiries — StudySpark</title>
        <meta
          name="description"
          content="Contact the StudySpark team for questions, study material contributions, feedback, or administrative support."
        />
        <link rel="canonical" href="https://studysparknote.lovable.app/contact" />
      </Helmet>

      <div className="min-h-screen py-10">
        <div className="section-container">
          <div className="mb-10 text-center max-w-2xl mx-auto">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-accent/10 text-accent text-xs font-semibold mb-2">
              <Sparkles className="h-3.5 w-3.5" /> Direct Support & Feedback
            </div>
            <h1 className="mb-2 font-heading text-3xl font-bold text-foreground md:text-4xl">
              Get in <span className="text-gradient">Touch</span>
            </h1>
            <p className="text-muted-foreground text-sm">
              Have a suggestion for new subject notes, request exam questions, or want to report an issue? Send us a message.
            </p>
          </div>

          <div className="mx-auto max-w-2xl">
            <form
              onSubmit={handleSubmit}
              className="space-y-4 rounded-2xl border border-border bg-card p-6 md:p-8 shadow-sm"
            >
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-foreground">Your Name *</label>
                  <div className="relative">
                    <User className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                    <input
                      required
                      type="text"
                      value={form.name}
                      onChange={(e) => setForm({ ...form, name: e.target.value })}
                      placeholder="Your Full Name"
                      className="h-11 w-full rounded-lg border border-input bg-background pl-9 pr-3 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                    />
                  </div>
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-foreground">Email Address *</label>
                  <div className="relative">
                    <Mail className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                    <input
                      required
                      type="email"
                      value={form.email}
                      onChange={(e) => setForm({ ...form, email: e.target.value })}
                      placeholder="you@email.com"
                      className="h-11 w-full rounded-lg border border-input bg-background pl-9 pr-3 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                    />
                  </div>
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-foreground">Subject / Topic</label>
                <div className="relative">
                  <BookOpen className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <input
                    type="text"
                    value={form.subject}
                    onChange={(e) => setForm({ ...form, subject: e.target.value })}
                    placeholder="e.g. Request for Chemistry Lab Reports"
                    className="h-11 w-full rounded-lg border border-input bg-background pl-9 pr-3 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-foreground">Message *</label>
                <div className="relative">
                  <MessageSquare className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                  <textarea
                    required
                    rows={5}
                    value={form.message}
                    onChange={(e) => setForm({ ...form, message: e.target.value })}
                    placeholder="Write your question, suggestion, or feedback in detail..."
                    className="w-full rounded-lg border border-input bg-background pl-9 pr-3 pt-2.5 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring resize-none"
                  />
                </div>
              </div>

              <Button
                type="submit"
                size="lg"
                disabled={loading}
                className="w-full gradient-spark text-spark-foreground font-semibold border-0 gap-2 h-11"
              >
                <Send className="h-4 w-4" />
                {loading ? "Sending..." : "Send Message to StudySpark"}
              </Button>
            </form>
          </div>
        </div>
      </div>
    </>
  );
};

export default Contact;
