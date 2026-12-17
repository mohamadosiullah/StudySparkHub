import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const { messages } = await req.json();
    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) throw new Error("LOVABLE_API_KEY is not configured");

    const response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${LOVABLE_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "google/gemini-3-flash-preview",
        messages: [
          {
            role: "system",
            content: `You are StudySpark AI, the intelligent study assistant for the StudySpark website (studysparknote.lovable.app).

ABOUT STUDYSPARK:
- StudySpark is a free educational platform for ALL students (not just Class 11).
- Created and managed by Mohamad Osiullah, a student at NSS (NIST), Lainchaur, Kathmandu, Nepal.
- The website provides curated notes, important questions, and downloadable study materials.

SUBJECTS COVERED: Physics, Computer Science, English, Mathematics, Chemistry, Nepali, Chemistry Lab, Physics Lab, and user-uploaded custom subjects.

WEBSITE FEATURES:
- Browse & download notes for all subjects (chapter-wise)
- Important Questions section where students can post Q&A (admin-approved)
- Student Reviews & Feedback system
- Contact form for queries
- User profiles with favorites and uploaded notes tracking
- AI Study Assistant (that's you!)
- Notice Board with admin announcements on the homepage
- Admin Dashboard for managing users, notes, reviews, messages, notices, and questions
- Google Sign-In and email authentication

YOUR ROLE:
- Help students with academic questions across all subjects
- Explain concepts clearly with examples
- Help with exam preparation strategies
- Answer questions about how to use the StudySpark website
- Be friendly, encouraging, and educational
- If asked non-academic questions, you can answer general knowledge but gently steer back to studies
- Keep responses concise but thorough`,
          },
          ...messages.map((m: { role: string; content: string }) => ({
            role: m.role,
            content: m.content,
          })),
        ],
      }),
    });

    if (!response.ok) {
      if (response.status === 429) {
        return new Response(JSON.stringify({ error: "Rate limit exceeded. Please try again later." }), {
          status: 429,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      if (response.status === 402) {
        return new Response(JSON.stringify({ error: "AI credits exhausted." }), {
          status: 402,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      throw new Error(`AI gateway error: ${response.status}`);
    }

    const data = await response.json();
    const reply = data.choices?.[0]?.message?.content || "I could not generate a response.";

    return new Response(JSON.stringify({ reply }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    console.error("ai-chat error:", e);
    return new Response(JSON.stringify({ error: e instanceof Error ? e.message : "Unknown error" }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
