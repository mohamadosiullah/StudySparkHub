import JSZip from "jszip";
import type { NoteItem } from "@/integrations/supabase/domainTypes";

export interface ExtractedDocumentData {
  extractedText: string;
  fileBase64?: string;
  mimeType: string;
}

export interface AnalyzeNoteResponse {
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
  fileHash?: string;
  textFingerprint?: string;
}

const STOPWORDS = new Set([
  "the", "and", "for", "with", "that", "this", "from", "are", "was", "were",
  "have", "has", "had", "not", "but", "can", "will", "into", "your", "our",
  "all", "any", "use", "using", "used", "note", "notes", "chapter", "unit",
  "page", "class", "pdf", "doc", "docx", "file", "study", "studyspark",
]);

export async function computeFileSha256(file: Blob): Promise<string> {
  const buffer = await file.arrayBuffer();
  const hashBuffer = await crypto.subtle.digest("SHA-256", buffer);
  return Array.from(new Uint8Array(hashBuffer))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export function normalizeTextTokens(text: string): string[] {
  if (!text) return [];
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((t) => t.length >= 2 && !STOPWORDS.has(t));
}

export function buildTextFingerprint(text: string): string {
  const tokens = normalizeTextTokens(text);
  return tokens.slice(0, 240).join(" ");
}

function buildShingles(tokens: string[], size = 3): Set<string> {
  const set = new Set<string>();
  if (tokens.length < size) {
    if (tokens.length > 0) set.add(tokens.join("_"));
    return set;
  }
  for (let i = 0; i <= tokens.length - size; i++) {
    set.add(tokens.slice(i, i + size).join("_"));
  }
  return set;
}

export function computeTextSimilarity(textA: string, textB: string): number {
  const tokensA = normalizeTextTokens(textA);
  const tokensB = normalizeTextTokens(textB);
  if (tokensA.length === 0 || tokensB.length === 0) return 0;

  const setA = new Set(tokensA);
  const setB = new Set(tokensB);
  let tokenOverlap = 0;
  for (const t of setA) {
    if (setB.has(t)) tokenOverlap++;
  }
  const tokenJaccard = tokenOverlap / (setA.size + setB.size - tokenOverlap);

  const shinglesA = buildShingles(tokensA, 3);
  const shinglesB = buildShingles(tokensB, 3);
  let shingleOverlap = 0;
  for (const s of shinglesA) {
    if (shinglesB.has(s)) shingleOverlap++;
  }
  const shingleUnion = shinglesA.size + shinglesB.size - shingleOverlap;
  const shingleJaccard = shingleUnion > 0 ? shingleOverlap / shingleUnion : 0;

  // Weighted similarity favoring exact multi-word phrase matches while still catching partial copies
  return Math.min(1, tokenJaccard * 0.45 + shingleJaccard * 0.55);
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ""));
    reader.onerror = () => reject(new Error("Could not read file for AI inspection."));
    reader.readAsDataURL(blob);
  });
}

function extractReadablePdfText(bytes: Uint8Array): string {
  // Lightweight browser-safe text extraction from PDF literal strings & uncompressed streams
  const decoder = new TextDecoder("latin1");
  const raw = decoder.decode(bytes.subarray(0, Math.min(bytes.length, 2_500_000)));
  const chunks: string[] = [];

  // Extract parenthesized PDF text tokens: (Hello world) Tj / TJ
  const regex = /\(([^()\\]{2,200})\)/g;
  let match: RegExpExecArray | null;
  let count = 0;
  while ((match = regex.exec(raw)) !== null && count < 1800) {
    const candidate = match[1].replace(/[^\x20-\x7E\n]/g, " ").trim();
    if (/[a-zA-Z]{2,}/.test(candidate)) {
      chunks.push(candidate);
      count++;
    }
  }

  return chunks.join(" ").replace(/\s+/g, " ").trim().slice(0, 15000);
}

export async function extractLocalDocumentText(file: File): Promise<ExtractedDocumentData> {
  const nameLower = file.name.toLowerCase();
  const mimeType =
    file.type ||
    (nameLower.endsWith(".pdf")
      ? "application/pdf"
      : nameLower.endsWith(".docx")
      ? "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
      : nameLower.endsWith(".png")
      ? "image/png"
      : nameLower.endsWith(".jpg") || nameLower.endsWith(".jpeg")
      ? "image/jpeg"
      : "application/octet-stream");

  let extractedText = "";
  let fileBase64: string | undefined;

  if (mimeType.startsWith("text/") || /\.(txt|md|csv|json)$/i.test(nameLower)) {
    extractedText = (await file.text()).slice(0, 15000);
  } else if (nameLower.endsWith(".docx")) {
    try {
      const zip = await JSZip.loadAsync(await file.arrayBuffer());
      const docXml = await zip.file("word/document.xml")?.async("string");
      if (docXml) {
        extractedText = docXml
          .replace(/<w:p[^>]*>/g, "\n")
          .replace(/<[^>]+>/g, " ")
          .replace(/\s+/g, " ")
          .trim()
          .slice(0, 15000);
      }
    } catch {
      extractedText = "";
    }
  } else if (nameLower.endsWith(".pptx")) {
    try {
      const zip = await JSZip.loadAsync(await file.arrayBuffer());
      const slideNames = Object.keys(zip.files)
        .filter((k) => /^ppt\/slides\/slide\d+\.xml$/i.test(k))
        .sort();
      const parts: string[] = [];
      for (const sName of slideNames.slice(0, 40)) {
        const xml = await zip.file(sName)?.async("string");
        if (xml) {
          parts.push(xml.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim());
        }
      }
      extractedText = parts.join("\n").slice(0, 15000);
    } catch {
      extractedText = "";
    }
  } else if (nameLower.endsWith(".pdf") || mimeType === "application/pdf") {
    const buffer = await file.arrayBuffer();
    extractedText = extractReadablePdfText(new Uint8Array(buffer));
    if (file.size <= 5 * 1024 * 1024) {
      fileBase64 = await blobToBase64(file);
    }
  } else if (mimeType.startsWith("image/") || /\.(jpg|jpeg|png|webp)$/i.test(nameLower)) {
    if (file.size <= 8 * 1024 * 1024) {
      fileBase64 = await blobToBase64(file);
    }
  }

  return {
    extractedText,
    fileBase64,
    mimeType,
  };
}

export async function analyzeNoteSubmission(params: {
  title: string;
  subject: string;
  chapter: string;
  classLevel?: string;
  description?: string;
  file: File | null;
  fileUrl?: string;
  existingNotes: NoteItem[];
}): Promise<AnalyzeNoteResponse> {
  const { title, subject, chapter, classLevel, description, file, existingNotes } = params;

  let fileHash: string | undefined;
  let extracted: ExtractedDocumentData = {
    extractedText: "",
    mimeType: "text/plain",
  };

  if (file) {
    if (file.size === 0) {
      return {
        verdict: "Rejected",
        isAcademicValid: false,
        detectedSubject: subject,
        detectedTopic: title,
        detectedChapter: chapter || "General",
        extractedSummary: "",
        extractedKeywords: [],
        ocrPreview: "",
        qualityScore: 0,
        similarityScore: 0,
        matchedNoteId: null,
        matchedNoteTitle: null,
        reason: "The uploaded file is empty (0 bytes). Please select a valid note document.",
      };
    }

    fileHash = await computeFileSha256(file);

    // 1. Exact cryptographic file hash match catches renamed re-uploads immediately
    const exactMatch = existingNotes.find(
      (n) => n.file_hash && n.file_hash === fileHash
    );
    if (exactMatch) {
      return {
        verdict: "Duplicate Detected",
        isAcademicValid: false,
        detectedSubject: exactMatch.subject || subject,
        detectedTopic: exactMatch.title || title,
        detectedChapter: exactMatch.chapter || chapter || "General",
        extractedSummary: exactMatch.extracted_summary || "",
        extractedKeywords: [],
        ocrPreview: exactMatch.ocr_preview || "",
        qualityScore: 0,
        similarityScore: 100,
        matchedNoteId: exactMatch.id,
        matchedNoteTitle: exactMatch.title,
        fileHash,
        textFingerprint: exactMatch.text_fingerprint || "",
        reason: `Duplicate file content detected. This file matches "${exactMatch.title}" even if renamed.`,
      };
    }

    extracted = await extractLocalDocumentText(file);
  }

  const combinedText = [
    title,
    subject,
    chapter,
    description || "",
    extracted.extractedText,
  ]
    .filter(Boolean)
    .join(" ");

  const textFingerprint = buildTextFingerprint(extracted.extractedText || combinedText);

  // 2. Find closest candidate existing notes by lexical + shingle similarity
  const candidateMatches = existingNotes
    .map((n) => {
      const candidateBody = [
        n.title,
        n.subject,
        n.chapter,
        n.description || "",
        n.ocr_preview || "",
        n.text_fingerprint || "",
      ]
        .filter(Boolean)
        .join(" ");

      const lexicalSimilarity = computeTextSimilarity(
        extracted.extractedText || combinedText,
        candidateBody
      );

      return {
        id: n.id,
        title: n.title,
        subject: n.subject,
        chapter: n.chapter || "",
        textSnippet: (n.ocr_preview || n.extracted_summary || n.description || n.title).slice(0, 1200),
        lexicalSimilarity,
      };
    })
    .sort((a, b) => b.lexicalSimilarity - a.lexicalSimilarity)
    .slice(0, 5);

  // Strong local content duplicate guard before API call if exact text body is near-identical
  const strongContentMatch = candidateMatches[0];
  if (
    extracted.extractedText.length >= 120 &&
    strongContentMatch &&
    strongContentMatch.lexicalSimilarity >= 0.88
  ) {
    return {
      verdict: "Duplicate Detected",
      isAcademicValid: false,
      detectedSubject: subject,
      detectedTopic: title,
      detectedChapter: chapter || "General",
      extractedSummary: "",
      extractedKeywords: [],
      ocrPreview: extracted.extractedText.slice(0, 1200),
      qualityScore: 0,
      similarityScore: Math.round(strongContentMatch.lexicalSimilarity * 100),
      matchedNoteId: strongContentMatch.id,
      matchedNoteTitle: strongContentMatch.title,
      fileHash,
      textFingerprint,
      reason: `High text similarity (${Math.round(strongContentMatch.lexicalSimilarity * 100)}%) detected with existing note "${strongContentMatch.title}".`,
    };
  }

  // 3. Call server-side Gemini AI analyzer & OCR endpoint
  const response = await fetch("/api/notes/analyze", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      title,
      subject,
      chapter,
      classLevel,
      description,
      fileName: file?.name || "External Link",
      mimeType: extracted.mimeType,
      extractedText: extracted.extractedText,
      fileBase64: extracted.fileBase64,
      candidateMatches,
    }),
  });

  const data = (await response.json().catch(() => ({}))) as Partial<AnalyzeNoteResponse> & {
    error?: string;
  };

  if (!response.ok) {
    throw new Error(data.error || `AI analysis failed (HTTP ${response.status}).`);
  }

  const resolvedOcrPreview = data.ocrPreview || extracted.extractedText.slice(0, 1200);
  const resolvedFingerprint = buildTextFingerprint(resolvedOcrPreview || textFingerprint);

  return {
    verdict: data.verdict || "Under AI Review",
    isAcademicValid: Boolean(data.isAcademicValid),
    detectedSubject: data.detectedSubject || subject,
    detectedTopic: data.detectedTopic || title,
    detectedChapter: data.detectedChapter || chapter || "General",
    extractedSummary: data.extractedSummary || description || title,
    extractedKeywords: Array.isArray(data.extractedKeywords) ? data.extractedKeywords : [],
    ocrPreview: resolvedOcrPreview,
    qualityScore: Number(data.qualityScore ?? 75),
    similarityScore: Number(data.similarityScore ?? 0),
    matchedNoteId: data.matchedNoteId || null,
    matchedNoteTitle: data.matchedNoteTitle || null,
    reason: data.reason || "AI review completed.",
    fileHash,
    textFingerprint: resolvedFingerprint,
  };
}
