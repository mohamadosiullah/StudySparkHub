import { runAiTutorChat, runNoteAnalysis } from "./aiService";

interface Env {
  GEMINI_API_KEY?: string;
  ASSETS: {
    fetch(request: Request): Promise<Response>;
  };
}

function jsonResponse(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json",
      "Cache-Control": "no-store",
    },
  });
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);

    if (url.pathname === "/api/health" && request.method === "GET") {
      return jsonResponse({
        ok: true,
        aiConfigured: Boolean(env.GEMINI_API_KEY),
      });
    }

    if (url.pathname === "/api/ai/chat" && request.method === "POST") {
      try {
        const body = (await request.json()) as {
          messages?: Array<{ role: "user" | "assistant"; content: string }>;
          subjectHint?: string;
          studentName?: string;
        };
        const result = await runAiTutorChat(env.GEMINI_API_KEY, {
          messages: body.messages || [],
          subjectHint: body.subjectHint,
          studentName: body.studentName,
        });
        return jsonResponse(result, 200);
      } catch (err: any) {
        const status = Number(err?.status) || 500;
        return jsonResponse({ error: err?.message || "AI chat request failed." }, status);
      }
    }

    if (url.pathname === "/api/notes/analyze" && request.method === "POST") {
      try {
        const body = await request.json();
        const result = await runNoteAnalysis(env.GEMINI_API_KEY, body as any);
        return jsonResponse(result, 200);
      } catch (err: any) {
        const status = Number(err?.status) || 500;
        return jsonResponse({ error: err?.message || "Note analysis failed." }, status);
      }
    }

    return env.ASSETS.fetch(request);
  },
};
