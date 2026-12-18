import { runAiTutorChat, runNoteAnalysis } from "./aiService";
import { getPublicClientConfig } from "./publicConfig";
import { handleR2Request, jsonResponse, type R2WorkerEnv } from "./r2Service";

interface Env extends R2WorkerEnv {
  GEMINI_API_KEY?: string;
  ASSETS: {
    fetch(request: Request): Promise<Response>;
  };
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    const publicConfig = getPublicClientConfig(env);

    if (url.pathname === "/api/health" && request.method === "GET") {
      return jsonResponse({
        ok: true,
        aiConfigured: Boolean(env.GEMINI_API_KEY),
        r2Configured: Boolean(env.NOTES_BUCKET),
        r2Bucket: "studyspark-notes",
        supabaseConfigured: Boolean(
          publicConfig.supabaseUrl && publicConfig.supabasePublishableKey
        ),
      });
    }

    if (url.pathname === "/api/config" && request.method === "GET") {
      return new Response(JSON.stringify(publicConfig), {
        status: 200,
        headers: {
          "content-type": "application/json; charset=utf-8",
          "cache-control": "no-store",
        },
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

    const r2Response = await handleR2Request(request, env);
    if (r2Response) {
      return r2Response;
    }

    return env.ASSETS.fetch(request);
  },
};
