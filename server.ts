import express from "express";
import path from "path";
import { fileURLToPath } from "url";
import { runAiTutorChat, runNoteAnalysis } from "./worker/aiService";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function startServer() {
  const app = express();
  app.use(express.json({ limit: "25mb" }));

  app.get("/api/health", (_req, res) => {
    res.json({
      ok: true,
      aiConfigured: Boolean(process.env.GEMINI_API_KEY),
    });
  });

  app.post("/api/ai/chat", async (req, res) => {
    try {
      const result = await runAiTutorChat(process.env.GEMINI_API_KEY, {
        messages: req.body?.messages || [],
        subjectHint: req.body?.subjectHint,
        studentName: req.body?.studentName,
      });
      res.status(200).json(result);
    } catch (err: any) {
      const status = Number(err?.status) || 500;
      res.status(status).json({ error: err?.message || "AI chat request failed." });
    }
  });

  app.post("/api/notes/analyze", async (req, res) => {
    try {
      const result = await runNoteAnalysis(process.env.GEMINI_API_KEY, req.body);
      res.status(200).json(result);
    } catch (err: any) {
      const status = Number(err?.status) || 500;
      res.status(status).json({ error: err?.message || "Note analysis failed." });
    }
  });

  if (process.env.NODE_ENV !== "production") {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, "dist");
    app.use(express.static(distDir));
    app.get("/{*splat}", (_req, res) => {
      res.sendFile(path.join(distDir, "index.html"));
    });
  }

  const port = Number(process.env.PORT || 3000);
  app.listen(port, "0.0.0.0", () => {
    console.log(`StudySpark server listening on http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});
