import { GoogleGenAI } from "@google/genai";

export interface ChatTurn {
  role: "user" | "assistant";
  content: string;
}

export interface AnalyzeCandidate {
  id: string;
  title: string;
  subject: string;
  chapter?: string;
  textSnippet: string;
  lexicalSimilarity: number;
}

export interface AnalyzeNotePayload {
  title: string;
  subject: string;
  chapter: string;
  classLevel?: string;
  description?: string;
  fileName?: string;
  mimeType?: string;
  extractedText?: string;
  fileBase64?: string;
  candidateMatches?: AnalyzeCandidate[];
}

export interface AnalyzeNoteResult {
  verdict: "Approved" | "Duplicate Detected" | "Rejected" | "Under AI Review";
  isAcademicValid: boolean;
  detectedSubject: string;
  detectedTopic: string;
  detectedChapter: string;
  extractedSummary: string;
  extractedKeywords: string[];
  ocrPreview: string;
  qualityScore: number;
  similarityScore: number;
  matchedNoteId: string | null;
  matchedNoteTitle: string | null;
  reason: string;
}

function createAiClient(apiKey: string) {
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: { "User-Agent": "aistudio-build" },
    },
  });
}

function normalizeGeminiError(err: unknown): { status: number; message: string } {
  const msg = err instanceof Error ? err.message : String(err || "Unknown AI error");
  const lower = msg.toLowerCase();
  if (lower.includes("api_key_invalid") || lower.includes("permission_denied") || lower.includes("403")) {
    return {
      status: 403,
      message: "Gemini API access denied. Please verify GEMINI_API_KEY in Settings > Secrets.",
    };
  }
  if (lower.includes("resource_exhausted") || lower.includes("429")) {
    return {
      status: 429,
      message: "AI request limit reached temporarily. Please wait a moment and try again.",
    };
  }
  return {
    status: 500,
    message: msg || "Failed to process AI request.",
  };
}

export async function runAiTutorChat(
  apiKey: string | undefined,
  params: {
    messages: ChatTurn[];
    subjectHint?: string;
    studentName?: string;
  }
): Promise<{ reply: string }> {
  if (!apiKey || !apiKey.trim()) {
    throw Object.assign(
      new Error("GEMINI_API_KEY is not configured. Please check your environment secrets."),
      { status: 503 }
    );
  }

  const cleanMessages = (params.messages || [])
    .filter((m) => m && typeof m.content === "string" && m.content.trim().length > 0)
    .slice(-16);

  if (cleanMessages.length === 0) {
    throw Object.assign(new Error("Please enter a study question."), { status: 400 });
  }

  const ai = createAiClient(apiKey.trim());
  const systemInstruction = [
    "You are StudySpark AI Tutor, an expert, encouraging academic assistant for high-school, +2 (Class 11 & 12), undergraduate, and competitive exam students on StudySpark (https://studyspark.mohamadosiullah.com.np).",
    "You teach Physics, Chemistry, Mathematics, Computer Science, Biology, Botany, Zoology, English, Nepali, Economics, and Accountancy.",
    "Always provide clear, accurate, step-by-step explanations with formulas, worked examples, and intuition when helpful.",
    "Keep formatting crisp and easy to read inside a chat window (short paragraphs, numbered steps, clear headings or bullet points).",
    "Remember earlier messages in the conversation and build directly on follow-up questions.",
    params.subjectHint ? `Current student subject focus: ${params.subjectHint}.` : "",
    params.studentName ? `Student name: ${params.studentName}.` : "",
  ]
    .filter(Boolean)
    .join("\n");

  const input = cleanMessages.map((m) => ({
    type: m.role === "assistant" ? ("model_output" as const) : ("user_input" as const),
    content: [{ type: "text" as const, text: m.content }],
  }));

  try {
    const interaction = await ai.interactions.create({
      model: "gemini-4-hydrogen",
      input,
      system_instruction: systemInstruction,
      generation_config: {
        thinking_level: "low",
      },
      store: false,
    });

    const reply = interaction.output_text?.trim();
    if (!reply) {
      throw new Error("Empty response returned by Gemini.");
    }
    return { reply };
  } catch (err) {
    const mapped = normalizeGeminiError(err);
    throw Object.assign(new Error(mapped.message), { status: mapped.status });
  }
}

export async function runNoteAnalysis(
  apiKey: string | undefined,
  payload: AnalyzeNotePayload
): Promise<AnalyzeNoteResult> {
  if (!apiKey || !apiKey.trim()) {
    throw Object.assign(
      new Error("GEMINI_API_KEY is not configured. Note sent for admin review."),
      { status: 503 }
    );
  }

  const ai = createAiClient(apiKey.trim());
  const textSample = (payload.extractedText || "").slice(0, 14000);
  const candidates = (payload.candidateMatches || []).slice(0, 5);

  const candidateBlock =
    candidates.length > 0
      ? candidates
          .map(
            (c, idx) =>
              `Candidate #${idx + 1} [id=${c.id}]: Title="${c.title}", Subject="${c.subject}", Chapter="${c.chapter || ""}", LexicalSimilarity=${Math.round(c.lexicalSimilarity * 100)}%\nSnippet: ${c.textSnippet.slice(0, 1200)}`
          )
          .join("\n\n")
      : "No existing closely matching notes in the repository.";

  const promptText = `Analyze this student study note submission for StudySpark.

Submission Metadata:
- Declared Title: ${payload.title}
- Declared Subject: ${payload.subject}
- Declared Chapter: ${payload.chapter || "General"}
- Class / Level: ${payload.classLevel || "Not specified"}
- Description: ${payload.description || "None"}
- File Name: ${payload.fileName || "Direct Link / Document"}

Extracted Document Text (if available):
${textSample || "(No raw text extracted locally — if an image or PDF attachment is included below, perform OCR/reading directly on the attachment.)"}

Existing Repository Candidates to Check for Duplicate Content:
${candidateBlock}

Tasks:
1. Perform OCR / content inspection if an image or PDF attachment is provided, and inspect the extracted text/metadata.
2. Verify whether this is genuine, legible, non-empty academic/study material (not random gibberish, blank page, spam, or non-study junk).
   Note: If neither extracted text nor attachment was provided because the student linked an external URL with valid academic metadata (title, subject, chapter), evaluate quality conservatively: mark "Under AI Review" if content cannot be verified directly, or "Approved" only if clearly valid; never falsely reject a valid external link unless obviously spam/empty.
3. Compare content meaning against the Existing Repository Candidates:
   - Mark verdict as "Duplicate Detected" ONLY if the submission is substantially the same document/notes re-uploaded, copied, paraphrased verbatim, or scanned/reformatted from an existing note (even with a different filename or title).
   - Do NOT mark "Duplicate Detected" just because two notes cover the same topic/chapter if the uploaded note contains genuinely distinct writing, explanations, diagrams, or handwritten work.
4. Choose verdict:
   - "Approved": Valid, legible, relevant study content and genuinely original (not a duplicate).
   - "Duplicate Detected": High semantic/content overlap with an existing candidate note. Set matchedNoteId and matchedNoteTitle.
   - "Rejected": Blank, unreadable gibberish, corrupted, spam, or clearly non-educational/irrelevant content.
   - "Under AI Review": Borderline quality, unclear scan, or uncertain similarity that needs a human Admin decision.`;

  const inputBlocks: Array<
    | { type: "text"; text: string }
    | { type: "image"; mime_type: string; data: string }
    | { type: "document"; mime_type: string; data: string }
  > = [];

  if (payload.fileBase64 && payload.mimeType) {
    const cleanBase64 = payload.fileBase64.includes(",")
      ? payload.fileBase64.split(",")[1]
      : payload.fileBase64;
    if (payload.mimeType.startsWith("image/")) {
      inputBlocks.push({
        type: "image",
        mime_type: payload.mimeType,
        data: cleanBase64,
      });
    } else if (payload.mimeType === "application/pdf") {
      inputBlocks.push({
        type: "document",
        mime_type: "application/pdf",
        data: cleanBase64,
      });
    }
  }

  inputBlocks.push({ type: "text", text: promptText });

  try {
    const interaction = await ai.interactions.create({
      model: "gemini-4-hydrogen",
      input: inputBlocks,
      system_instruction:
        "You are an academic content moderator and OCR analyzer for StudySpark. Always respond with valid JSON matching the exact schema.",
      generation_config: {
        thinking_level: "low",
      },
      response_format: {
        type: "text",
        mime_type: "application/json",
        schema: {
          type: "object",
          properties: {
            verdict: {
              type: "string",
              enum: ["Approved", "Duplicate Detected", "Rejected", "Under AI Review"],
            },
            isAcademicValid: { type: "boolean" },
            detectedSubject: { type: "string" },
            detectedTopic: { type: "string" },
            detectedChapter: { type: "string" },
            extractedSummary: { type: "string" },
            extractedKeywords: {
              type: "array",
              items: { type: "string" },
            },
            ocrPreview: { type: "string" },
            qualityScore: { type: "number" },
            similarityScore: { type: "number" },
            matchedNoteId: { type: "string" },
            matchedNoteTitle: { type: "string" },
            reason: { type: "string" },
          },
          required: [
            "verdict",
            "isAcademicValid",
            "detectedSubject",
            "detectedTopic",
            "detectedChapter",
            "extractedSummary",
            "extractedKeywords",
            "ocrPreview",
            "qualityScore",
            "similarityScore",
            "reason",
          ],
        },
      },
      store: false,
    });

    const rawJson = interaction.output_text?.trim() || "{}";
    const parsed = JSON.parse(rawJson) as Partial<AnalyzeNoteResult>;

    return {
      verdict:
        parsed.verdict === "Approved" ||
        parsed.verdict === "Duplicate Detected" ||
        parsed.verdict === "Rejected" ||
        parsed.verdict === "Under AI Review"
          ? parsed.verdict
          : "Under AI Review",
      isAcademicValid: Boolean(parsed.isAcademicValid),
      detectedSubject: parsed.detectedSubject || payload.subject,
      detectedTopic: parsed.detectedTopic || payload.title,
      detectedChapter: parsed.detectedChapter || payload.chapter || "General",
      extractedSummary: parsed.extractedSummary || payload.description || payload.title,
      extractedKeywords: Array.isArray(parsed.extractedKeywords) ? parsed.extractedKeywords.slice(0, 12) : [],
      ocrPreview: (parsed.ocrPreview || textSample).slice(0, 1500),
      qualityScore: Math.max(0, Math.min(100, Number(parsed.qualityScore ?? 75))),
      similarityScore: Math.max(0, Math.min(100, Number(parsed.similarityScore ?? 0))),
      matchedNoteId: parsed.matchedNoteId || null,
      matchedNoteTitle: parsed.matchedNoteTitle || null,
      reason: parsed.reason || "AI inspection completed.",
    };
  } catch (err) {
    const mapped = normalizeGeminiError(err);
    throw Object.assign(new Error(mapped.message), { status: mapped.status });
  }
}
