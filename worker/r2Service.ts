export interface R2ObjectBodyLike {
  body: ReadableStream<Uint8Array> | Uint8Array | ArrayBuffer | string | null;
  arrayBuffer(): Promise<ArrayBuffer>;
  size?: number;
  etag?: string;
  httpMetadata?: {
    contentType?: string;
    contentDisposition?: string;
  };
  customMetadata?: Record<string, string>;
}

export interface R2HeadObjectLike {
  key: string;
  size: number;
  etag?: string;
  httpMetadata?: {
    contentType?: string;
  };
  customMetadata?: Record<string, string>;
}

export interface R2BucketLike {
  put(
    key: string,
    value: ArrayBuffer | Uint8Array | string | ReadableStream<Uint8Array>,
    options?: {
      httpMetadata?: {
        contentType?: string;
        contentDisposition?: string;
      };
      customMetadata?: Record<string, string>;
    }
  ): Promise<R2HeadObjectLike | null>;
  get(key: string): Promise<R2ObjectBodyLike | null>;
  head(key: string): Promise<R2HeadObjectLike | null>;
  delete(key: string | string[]): Promise<void>;
}

export interface R2WorkerEnv {
  NOTES_BUCKET?: R2BucketLike;
  SUPABASE_URL?: string;
  SUPABASE_PUBLISHABLE_KEY?: string;
  SUPABASE_SERVICE_ROLE_KEY?: string;
}

export interface VerifiedAuthUser {
  userId: string;
  email: string;
  isAdmin: boolean;
  isBlocked: boolean;
  token: string;
}

export interface StorageSettingsRow {
  id: string;
  max_file_size_bytes: number;
  default_user_quota_bytes: number;
  platform_quota_bytes: number;
  allowed_extensions: string[];
  updated_at?: string;
  updated_by?: string | null;
}

export interface StudyFileRow {
  id: string;
  user_id: string;
  original_filename: string;
  display_name: string;
  storage_key: string;
  mime_type: string;
  file_extension: string;
  size_bytes: number;
  subject: string;
  category: string;
  folder_name: string;
  description: string | null;
  visibility: "private" | "public";
  checksum_sha256: string | null;
  created_at: string;
  updated_at?: string;
}

export const ADMIN_EMAILS = new Set([
  "mdasiullah195@gmail.com",
  "mohamadosiullah@gmail.com",
  "shaheentravel202@gmail.com",
]);

export const DEFAULT_MAX_FILE_BYTES = 25 * 1024 * 1024; // 25 MB
export const DEFAULT_USER_QUOTA_BYTES = 500 * 1024 * 1024; // 500 MB
export const DEFAULT_PLATFORM_QUOTA_BYTES = 10 * 1024 * 1024 * 1024; // 10 GB

export const ALLOWED_EXTENSION_MIME_MAP: Record<string, string[]> = {
  pdf: ["application/pdf"],
  doc: ["application/msword", "application/octet-stream"],
  docx: [
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    "application/zip",
    "application/octet-stream",
  ],
  ppt: ["application/vnd.ms-powerpoint", "application/octet-stream"],
  pptx: [
    "application/vnd.openxmlformats-officedocument.presentationml.presentation",
    "application/zip",
    "application/octet-stream",
  ],
  jpg: ["image/jpeg"],
  jpeg: ["image/jpeg"],
  png: ["image/png"],
  webp: ["image/webp"],
  gif: ["image/gif"],
};

const CANONICAL_MIME_BY_EXTENSION: Record<string, string> = {
  pdf: "application/pdf",
  doc: "application/msword",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  ppt: "application/vnd.ms-powerpoint",
  pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  gif: "image/gif",
};

const PREVIEWABLE_MIMES = new Set([
  "application/pdf",
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
]);

export function jsonResponse(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json",
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

export function sanitizeFilename(rawName: string): string {
  const base = rawName.split(/[/\\]/).pop() || "document";
  const withoutControl = Array.from(base)
    .map((ch) => {
      const code = ch.charCodeAt(0);
      return code <= 31 || code === 127 ? "_" : ch;
    })
    .join("");
  const cleaned = withoutControl
    .replace(/["';<>|:*?]/g, "_")
    .replace(/\s+/g, " ")
    .trim();
  return cleaned.slice(0, 140) || "document";
}

export function extractExtension(filename: string): string {
  const clean = sanitizeFilename(filename);
  const idx = clean.lastIndexOf(".");
  if (idx <= 0 || idx === clean.length - 1) return "";
  return clean.slice(idx + 1).toLowerCase().replace(/[^a-z0-9]/g, "");
}

export function verifyFileMagicBytes(bytes: Uint8Array, ext: string): boolean {
  if (bytes.length < 4) return false;

  if (ext === "pdf") {
    return bytes[0] === 0x25 && bytes[1] === 0x50 && bytes[2] === 0x44 && bytes[3] === 0x46; // %PDF
  }
  if (ext === "png") {
    return (
      bytes.length >= 8 &&
      bytes[0] === 0x89 &&
      bytes[1] === 0x50 &&
      bytes[2] === 0x4e &&
      bytes[3] === 0x47
    );
  }
  if (ext === "jpg" || ext === "jpeg") {
    return bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  }
  if (ext === "gif") {
    return bytes[0] === 0x47 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x38; // GIF8
  }
  if (ext === "webp") {
    return (
      bytes.length >= 12 &&
      bytes[0] === 0x52 &&
      bytes[1] === 0x49 &&
      bytes[2] === 0x46 &&
      bytes[3] === 0x46 &&
      bytes[8] === 0x57 &&
      bytes[9] === 0x45 &&
      bytes[10] === 0x42 &&
      bytes[11] === 0x50
    );
  }
  if (ext === "docx" || ext === "pptx") {
    return bytes[0] === 0x50 && bytes[1] === 0x4b && (bytes[2] === 0x03 || bytes[2] === 0x05);
  }
  if (ext === "doc" || ext === "ppt") {
    return bytes[0] === 0xd0 && bytes[1] === 0xcf && bytes[2] === 0x11 && bytes[3] === 0xe0;
  }
  return false;
}

async function computeSha256Hex(buffer: ArrayBuffer): Promise<string> {
  const hash = await crypto.subtle.digest("SHA-256", buffer);
  return Array.from(new Uint8Array(hash))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

function getSupabaseConfig(env: R2WorkerEnv): { url: string; anonKey: string; dbKey: string } {
  const url = (env.SUPABASE_URL || "https://bzladgegpcllgvqmaclr.supabase.co").replace(/\/$/, "");
  const anonKey = env.SUPABASE_PUBLISHABLE_KEY || env.SUPABASE_SERVICE_ROLE_KEY || "";
  const dbKey = env.SUPABASE_SERVICE_ROLE_KEY || env.SUPABASE_PUBLISHABLE_KEY || "";
  return { url, anonKey, dbKey };
}

async function supabaseRest<T = unknown>(
  env: R2WorkerEnv,
  authToken: string,
  path: string,
  init: RequestInit & { prefer?: string } = {}
): Promise<{ ok: boolean; status: number; data: T | null; errorText?: string }> {
  const { url, dbKey } = getSupabaseConfig(env);
  if (!dbKey) {
    return { ok: false, status: 500, data: null, errorText: "Supabase API key is not configured on Worker." };
  }
  const bearer = env.SUPABASE_SERVICE_ROLE_KEY || authToken;
  const headers = new Headers(init.headers || {});
  headers.set("apikey", dbKey);
  headers.set("Authorization", `Bearer ${bearer}`);
  if (init.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }
  if (init.prefer) {
    headers.set("Prefer", init.prefer);
  }

  const res = await fetch(`${url}/rest/v1/${path}`, {
    ...init,
    headers,
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    return { ok: false, status: res.status, data: null, errorText: errText || `HTTP ${res.status}` };
  }
  if (res.status === 204) {
    return { ok: true, status: 204, data: null };
  }
  const text = await res.text();
  if (!text) return { ok: true, status: res.status, data: null };
  return { ok: true, status: res.status, data: JSON.parse(text) as T };
}

async function verifySupabaseRequestAuth(
  request: Request,
  env: R2WorkerEnv
): Promise<{ user?: VerifiedAuthUser; errorResponse?: Response }> {
  const authHeader = request.headers.get("Authorization") || "";
  const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";
  if (!token) {
    return { errorResponse: jsonResponse({ error: "Authentication required. Missing Bearer token." }, 401) };
  }

  const { url, anonKey, dbKey } = getSupabaseConfig(env);
  const apiKeyForAuth = anonKey || dbKey;
  if (!apiKeyForAuth) {
    return {
      errorResponse: jsonResponse(
        { error: "Worker Supabase environment is incomplete (missing SUPABASE_PUBLISHABLE_KEY)." },
        500
      ),
    };
  }

  const authRes = await fetch(`${url}/auth/v1/user`, {
    method: "GET",
    headers: {
      apikey: apiKeyForAuth,
      Authorization: `Bearer ${token}`,
    },
  });

  if (!authRes.ok) {
    return { errorResponse: jsonResponse({ error: "Invalid or expired Supabase session." }, 401) };
  }

  const userPayload = (await authRes.json()) as { id?: string; email?: string };
  if (!userPayload?.id) {
    return { errorResponse: jsonResponse({ error: "Invalid Supabase user payload." }, 401) };
  }

  const email = (userPayload.email || "").toLowerCase();
  let isAdmin = ADMIN_EMAILS.has(email);

  const [roleRes, profileRes] = await Promise.all([
    supabaseRest<Array<{ role: string }>>(
      env,
      token,
      `user_roles?user_id=eq.${encodeURIComponent(userPayload.id)}&select=role`
    ),
    supabaseRest<Array<{ is_blocked: boolean | null }>>(
      env,
      token,
      `profiles?user_id=eq.${encodeURIComponent(userPayload.id)}&select=is_blocked`
    ),
  ]);

  if (roleRes.ok && Array.isArray(roleRes.data)) {
    if (roleRes.data.some((r) => r.role === "admin")) isAdmin = true;
  }

  const isBlocked = Boolean(profileRes.ok && Array.isArray(profileRes.data) && profileRes.data[0]?.is_blocked);
  if (isBlocked) {
    return { errorResponse: jsonResponse({ error: "Account is blocked." }, 403) };
  }

  return {
    user: {
      userId: userPayload.id,
      email,
      isAdmin,
      isBlocked,
      token,
    },
  };
}

async function getStorageSettings(env: R2WorkerEnv, token: string): Promise<StorageSettingsRow> {
  const res = await supabaseRest<StorageSettingsRow[]>(
    env,
    token,
    "storage_settings?id=eq.global&select=*"
  );
  const row = res.ok && Array.isArray(res.data) ? res.data[0] : null;
  return {
    id: "global",
    max_file_size_bytes: Number(row?.max_file_size_bytes) || DEFAULT_MAX_FILE_BYTES,
    default_user_quota_bytes: Number(row?.default_user_quota_bytes) || DEFAULT_USER_QUOTA_BYTES,
    platform_quota_bytes: Number(row?.platform_quota_bytes) || DEFAULT_PLATFORM_QUOTA_BYTES,
    allowed_extensions:
      Array.isArray(row?.allowed_extensions) && row.allowed_extensions.length > 0
        ? row.allowed_extensions
        : Object.keys(ALLOWED_EXTENSION_MIME_MAP),
    updated_at: row?.updated_at,
    updated_by: row?.updated_by ?? null,
  };
}

async function getUserEffectiveQuota(
  env: R2WorkerEnv,
  token: string,
  userId: string,
  settings: StorageSettingsRow
): Promise<number> {
  const res = await supabaseRest<Array<{ quota_bytes: number }>>(
    env,
    token,
    `user_storage_quotas?user_id=eq.${encodeURIComponent(userId)}&select=quota_bytes`
  );
  const override = res.ok && Array.isArray(res.data) ? res.data[0]?.quota_bytes : null;
  return override && Number(override) > 0 ? Number(override) : settings.default_user_quota_bytes;
}

async function getUserStorageUsage(
  env: R2WorkerEnv,
  token: string,
  userId: string
): Promise<{ usedBytes: number; fileCount: number }> {
  const res = await supabaseRest<Array<{ size_bytes: number }>>(
    env,
    token,
    `study_files?user_id=eq.${encodeURIComponent(userId)}&select=size_bytes`
  );
  if (!res.ok || !Array.isArray(res.data)) {
    return { usedBytes: 0, fileCount: 0 };
  }
  const usedBytes = res.data.reduce((sum, r) => sum + (Number(r.size_bytes) || 0), 0);
  return { usedBytes, fileCount: res.data.length };
}

async function getPlatformStorageUsage(env: R2WorkerEnv, token: string): Promise<number> {
  const res = await supabaseRest<Array<{ size_bytes: number }>>(
    env,
    token,
    "study_files?select=size_bytes"
  );
  if (!res.ok || !Array.isArray(res.data)) return 0;
  return res.data.reduce((sum, r) => sum + (Number(r.size_bytes) || 0), 0);
}

async function writeAuditLog(
  env: R2WorkerEnv,
  token: string,
  payload: {
    actor_user_id: string;
    target_user_id?: string | null;
    file_id?: string | null;
    storage_key?: string | null;
    action: string;
    details?: Record<string, unknown>;
  }
): Promise<void> {
  await supabaseRest(env, token, "storage_audit_logs", {
    method: "POST",
    body: JSON.stringify({
      actor_user_id: payload.actor_user_id,
      target_user_id: payload.target_user_id ?? null,
      file_id: payload.file_id ?? null,
      storage_key: payload.storage_key ?? null,
      action: payload.action,
      details: payload.details ?? {},
    }),
  });
}

function buildContentDisposition(mode: "preview" | "download", filename: string): string {
  const safe = sanitizeFilename(filename).replace(/"/g, "");
  const encoded = encodeURIComponent(safe);
  const type = mode === "preview" ? "inline" : "attachment";
  return `${type}; filename="${safe}"; filename*=UTF-8''${encoded}`;
}

export async function handleR2Request(request: Request, env: R2WorkerEnv): Promise<Response | null> {
  const url = new URL(request.url);
  const path = url.pathname;

  if (!path.startsWith("/api/files") && !path.startsWith("/api/admin/storage")) {
    return null;
  }

  if (!env.NOTES_BUCKET) {
    return jsonResponse(
      {
        error:
          "Cloudflare R2 binding NOTES_BUCKET (studyspark-notes) is unavailable in this environment. Deploy to Cloudflare Workers or run wrangler dev.",
        r2Connected: false,
      },
      503
    );
  }

  const auth = await verifySupabaseRequestAuth(request, env);
  if (auth.errorResponse || !auth.user) {
    return auth.errorResponse!;
  }
  const currentUser = auth.user;

  // 1. POST /api/files/upload
  if (path === "/api/files/upload" && request.method === "POST") {
    let formData: FormData;
    try {
      formData = await request.formData();
    } catch {
      return jsonResponse({ error: "Expected multipart/form-data upload payload." }, 400);
    }

    const fileEntry = formData.get("file");
    if (!(fileEntry instanceof File)) {
      return jsonResponse({ error: "Missing file field in upload request." }, 400);
    }

    const settings = await getStorageSettings(env, currentUser.token);
    if (fileEntry.size <= 0) {
      return jsonResponse({ error: "Uploaded file cannot be empty." }, 400);
    }
    if (fileEntry.size > settings.max_file_size_bytes) {
      return jsonResponse(
        {
          error: `File exceeds the maximum allowed upload size of ${Math.round(
            settings.max_file_size_bytes / (1024 * 1024)
          )} MB.`,
          code: "FILE_TOO_LARGE",
        },
        413
      );
    }

    const safeOriginalName = sanitizeFilename(fileEntry.name || "document");
    const ext = extractExtension(safeOriginalName);
    if (!ext || !settings.allowed_extensions.includes(ext) || !ALLOWED_EXTENSION_MIME_MAP[ext]) {
      return jsonResponse(
        {
          error: `Unsupported file extension ".${ext || "unknown"}". Allowed: ${settings.allowed_extensions.join(", ")}.`,
          code: "INVALID_FILE_TYPE",
        },
        400
      );
    }

    const declaredMime = (fileEntry.type || "").toLowerCase();
    const allowedMimes = ALLOWED_EXTENSION_MIME_MAP[ext];
    if (declaredMime && !allowedMimes.includes(declaredMime)) {
      return jsonResponse(
        {
          error: `MIME type "${declaredMime}" does not match ".${ext}" files.`,
          code: "INVALID_MIME_TYPE",
        },
        400
      );
    }

    const buffer = await fileEntry.arrayBuffer();
    const bytes = new Uint8Array(buffer);
    if (!verifyFileMagicBytes(bytes, ext)) {
      return jsonResponse(
        {
          error: "File signature validation failed. The uploaded file content does not match its extension.",
          code: "INVALID_FILE_SIGNATURE",
        },
        400
      );
    }

    // Enforce user & platform quotas before uploading to R2
    const [usage, userQuota, platformUsed] = await Promise.all([
      getUserStorageUsage(env, currentUser.token, currentUser.userId),
      getUserEffectiveQuota(env, currentUser.token, currentUser.userId, settings),
      getPlatformStorageUsage(env, currentUser.token),
    ]);

    if (usage.usedBytes + fileEntry.size > userQuota) {
      return jsonResponse(
        {
          error: `Storage quota exceeded. You have used ${(usage.usedBytes / (1024 * 1024)).toFixed(
            1
          )} MB of ${(userQuota / (1024 * 1024)).toFixed(0)} MB.`,
          code: "QUOTA_EXCEEDED",
          usedBytes: usage.usedBytes,
          quotaBytes: userQuota,
        },
        413
      );
    }

    if (platformUsed + fileEntry.size > settings.platform_quota_bytes) {
      return jsonResponse(
        {
          error: "Platform storage soft limit reached. Please contact an administrator.",
          code: "PLATFORM_QUOTA_EXCEEDED",
        },
        413
      );
    }

    const canonicalMime = CANONICAL_MIME_BY_EXTENSION[ext] || "application/octet-stream";
    const fileUuid = crypto.randomUUID();
    const storageKey = `files/${currentUser.userId}/${fileUuid}.${ext}`;
    const sha256 = await computeSha256Hex(buffer);

    const displayNameRaw = String(formData.get("display_name") || safeOriginalName).trim();
    const displayName = sanitizeFilename(displayNameRaw || safeOriginalName);
    const subject = String(formData.get("subject") || "General").trim().slice(0, 80) || "General";
    const category = String(formData.get("category") || "Notes").trim().slice(0, 60) || "Notes";
    const folderName = String(formData.get("folder_name") || "Root").trim().slice(0, 80) || "Root";
    const description = String(formData.get("description") || "").trim().slice(0, 1000);
    const visibilityRaw = String(formData.get("visibility") || "private").toLowerCase();
    const visibility: "private" | "public" = visibilityRaw === "public" ? "public" : "private";

    // Upload object into private Cloudflare R2 bucket
    await env.NOTES_BUCKET.put(storageKey, buffer, {
      httpMetadata: {
        contentType: canonicalMime,
        contentDisposition: buildContentDisposition("download", displayName),
      },
      customMetadata: {
        userId: currentUser.userId,
        originalFilename: safeOriginalName,
        visibility,
        sha256,
      },
    });

    // Persist metadata in Supabase PostgreSQL; rollback R2 object if DB insert fails!
    const insertRes = await supabaseRest<StudyFileRow[]>(env, currentUser.token, "study_files", {
      method: "POST",
      prefer: "return=representation",
      body: JSON.stringify({
        id: fileUuid,
        user_id: currentUser.userId,
        original_filename: safeOriginalName,
        display_name: displayName,
        storage_key: storageKey,
        mime_type: canonicalMime,
        file_extension: ext,
        size_bytes: fileEntry.size,
        subject,
        category,
        folder_name: folderName,
        description,
        visibility,
        checksum_sha256: sha256,
      }),
    });

    if (!insertRes.ok || !Array.isArray(insertRes.data) || !insertRes.data[0]) {
      await env.NOTES_BUCKET.delete(storageKey).catch(() => {});
      return jsonResponse(
        {
          error: `Failed to save file metadata in Supabase (${insertRes.errorText || "unknown"}). R2 object rolled back cleanly.`,
        },
        500
      );
    }

    const createdFile = insertRes.data[0];

    await writeAuditLog(env, currentUser.token, {
      actor_user_id: currentUser.userId,
      target_user_id: currentUser.userId,
      file_id: createdFile.id,
      storage_key: storageKey,
      action: "upload",
      details: {
        display_name: displayName,
        size_bytes: fileEntry.size,
        visibility,
        subject,
      },
    });

    const newUsed = usage.usedBytes + fileEntry.size;
    return jsonResponse(
      {
        file: createdFile,
        contentUrl: `/api/files/${createdFile.id}/content`,
        quota: {
          usedBytes: newUsed,
          quotaBytes: userQuota,
          remainingBytes: Math.max(0, userQuota - newUsed),
          percentageUsed: Math.min(100, Math.round((newUsed / userQuota) * 1000) / 10),
          fileCount: usage.fileCount + 1,
          maxFileSizeBytes: settings.max_file_size_bytes,
        },
      },
      201
    );
  }

  // 2. GET /api/files
  if (path === "/api/files" && request.method === "GET") {
    const scope = url.searchParams.get("scope") || "mine";
    const search = (url.searchParams.get("search") || "").trim().toLowerCase();
    const subjectFilter = (url.searchParams.get("subject") || "").trim();
    const categoryFilter = (url.searchParams.get("category") || "").trim();
    const folderFilter = (url.searchParams.get("folder") || "").trim();
    const visibilityFilter = (url.searchParams.get("visibility") || "").trim();
    const page = Math.max(1, Number(url.searchParams.get("page") || 1));
    const limit = Math.min(100, Math.max(1, Number(url.searchParams.get("limit") || 20)));

    let query = "study_files?order=created_at.desc&select=*";
    if (scope === "public") {
      query += "&visibility=eq.public";
    } else if (scope === "all" && currentUser.isAdmin) {
      // admin sees all files
    } else {
      query += `&user_id=eq.${encodeURIComponent(currentUser.userId)}`;
    }

    const [filesRes, settings, usage, userQuota] = await Promise.all([
      supabaseRest<StudyFileRow[]>(env, currentUser.token, query),
      getStorageSettings(env, currentUser.token),
      getUserStorageUsage(env, currentUser.token, currentUser.userId),
      getUserEffectiveQuota(env, currentUser.token, currentUser.userId, await getStorageSettings(env, currentUser.token)),
    ]);

    if (!filesRes.ok || !Array.isArray(filesRes.data)) {
      return jsonResponse({ error: filesRes.errorText || "Failed to list files." }, 500);
    }

    const allRows = filesRes.data;
    const folders = Array.from(new Set(allRows.map((f) => f.folder_name || "Root"))).sort();

    const filtered = allRows.filter((item) => {
      if (subjectFilter && subjectFilter !== "all" && item.subject !== subjectFilter) return false;
      if (categoryFilter && categoryFilter !== "all" && item.category !== categoryFilter) return false;
      if (folderFilter && folderFilter !== "all" && item.folder_name !== folderFilter) return false;
      if (visibilityFilter && visibilityFilter !== "all" && item.visibility !== visibilityFilter) return false;
      if (search) {
        const hay = `${item.display_name} ${item.original_filename} ${item.subject} ${item.category} ${item.folder_name} ${item.description || ""}`.toLowerCase();
        if (!hay.includes(search)) return false;
      }
      return true;
    });

    const start = (page - 1) * limit;
    const paginated = filtered.slice(start, start + limit);

    return jsonResponse({
      files: paginated,
      total: filtered.length,
      page,
      limit,
      folders,
      quota: {
        usedBytes: usage.usedBytes,
        quotaBytes: userQuota,
        remainingBytes: Math.max(0, userQuota - usage.usedBytes),
        percentageUsed: Math.min(100, Math.round((usage.usedBytes / userQuota) * 1000) / 10),
        fileCount: usage.fileCount,
        maxFileSizeBytes: settings.max_file_size_bytes,
      },
    });
  }

  // 3. /api/files/:id/content (Secure preview / download stream)
  const contentMatch = path.match(/^\/api\/files\/([^/]+)\/content$/);
  if (contentMatch && request.method === "GET") {
    const fileId = decodeURIComponent(contentMatch[1]);
    const mode = url.searchParams.get("mode") === "preview" ? "preview" : "download";

    const fileRes = await supabaseRest<StudyFileRow[]>(
      env,
      currentUser.token,
      `study_files?id=eq.${encodeURIComponent(fileId)}&select=*`
    );
    const fileRow = fileRes.ok && Array.isArray(fileRes.data) ? fileRes.data[0] : null;
    if (!fileRow) {
      return jsonResponse({ error: "File not found." }, 404);
    }

    const canAccess =
      fileRow.user_id === currentUser.userId || fileRow.visibility === "public" || currentUser.isAdmin;
    if (!canAccess) {
      return jsonResponse({ error: "Access denied. This file is private." }, 403);
    }

    const object = await env.NOTES_BUCKET.get(fileRow.storage_key);
    if (!object || object.body === null) {
      return jsonResponse({ error: "File content missing from Cloudflare R2 bucket." }, 404);
    }

    const headers = new Headers();
    const safeMime = fileRow.mime_type || object.httpMetadata?.contentType || "application/octet-stream";
    headers.set("Content-Type", safeMime);
    headers.set("X-Content-Type-Options", "nosniff");
    headers.set("Cache-Control", "private, no-store");
    const effectiveMode =
      mode === "preview" && PREVIEWABLE_MIMES.has(safeMime) ? "preview" : "download";
    headers.set(
      "Content-Disposition",
      buildContentDisposition(effectiveMode, fileRow.original_filename || fileRow.display_name)
    );
    if (fileRow.size_bytes) {
      headers.set("Content-Length", String(fileRow.size_bytes));
    }

    if (mode === "download") {
      await writeAuditLog(env, currentUser.token, {
        actor_user_id: currentUser.userId,
        target_user_id: fileRow.user_id,
        file_id: fileRow.id,
        storage_key: fileRow.storage_key,
        action: "download",
        details: { display_name: fileRow.display_name },
      });
    }

    return new Response(object.body as BodyInit, {
      status: 200,
      headers,
    });
  }

  // 4. /api/files/:id (GET metadata + R2 head verification, PATCH metadata/visibility, DELETE file + R2 cleanup)
  const itemMatch = path.match(/^\/api\/files\/([^/]+)$/);
  if (itemMatch) {
    const fileId = decodeURIComponent(itemMatch[1]);
    const fileRes = await supabaseRest<StudyFileRow[]>(
      env,
      currentUser.token,
      `study_files?id=eq.${encodeURIComponent(fileId)}&select=*`
    );
    const fileRow = fileRes.ok && Array.isArray(fileRes.data) ? fileRes.data[0] : null;
    if (!fileRow) {
      return jsonResponse({ error: "File not found." }, 404);
    }

    const isOwner = fileRow.user_id === currentUser.userId;

    if (request.method === "GET") {
      if (!isOwner && fileRow.visibility !== "public" && !currentUser.isAdmin) {
        return jsonResponse({ error: "Access denied. This file is private." }, 403);
      }
      const head = await env.NOTES_BUCKET.head(fileRow.storage_key);
      return jsonResponse({
        file: {
          ...fileRow,
          exists_in_r2: Boolean(head),
        },
        existsInR2: Boolean(head),
        r2Metadata: head
          ? {
              size: head.size,
              etag: head.etag,
              contentType: head.httpMetadata?.contentType,
            }
          : null,
      });
    }

    if (request.method === "PATCH") {
      if (!isOwner && !currentUser.isAdmin) {
        return jsonResponse({ error: "Only the owner or an administrator can edit this file." }, 403);
      }
      const body = (await request.json().catch(() => ({}))) as Partial<{
        display_name: string;
        subject: string;
        category: string;
        folder_name: string;
        description: string;
        visibility: "private" | "public";
      }>;

      const patchPayload: Record<string, unknown> = {};
      if (typeof body.display_name === "string" && body.display_name.trim()) {
        patchPayload.display_name = sanitizeFilename(body.display_name);
      }
      if (typeof body.subject === "string" && body.subject.trim()) {
        patchPayload.subject = body.subject.trim().slice(0, 80);
      }
      if (typeof body.category === "string" && body.category.trim()) {
        patchPayload.category = body.category.trim().slice(0, 60);
      }
      if (typeof body.folder_name === "string" && body.folder_name.trim()) {
        patchPayload.folder_name = body.folder_name.trim().slice(0, 80);
      }
      if (typeof body.description === "string") {
        patchPayload.description = body.description.trim().slice(0, 1000);
      }
      if (body.visibility === "private" || body.visibility === "public") {
        patchPayload.visibility = body.visibility;
      }

      const updateRes = await supabaseRest<StudyFileRow[]>(
        env,
        currentUser.token,
        `study_files?id=eq.${encodeURIComponent(fileId)}`,
        {
          method: "PATCH",
          prefer: "return=representation",
          body: JSON.stringify(patchPayload),
        }
      );

      if (!updateRes.ok || !Array.isArray(updateRes.data) || !updateRes.data[0]) {
        return jsonResponse({ error: updateRes.errorText || "Failed to update file metadata." }, 500);
      }

      await writeAuditLog(env, currentUser.token, {
        actor_user_id: currentUser.userId,
        target_user_id: fileRow.user_id,
        file_id: fileRow.id,
        storage_key: fileRow.storage_key,
        action: patchPayload.visibility ? "visibility_change" : "update_metadata",
        details: patchPayload,
      });

      return jsonResponse({ file: updateRes.data[0] });
    }

    if (request.method === "DELETE") {
      if (!isOwner && !currentUser.isAdmin) {
        return jsonResponse({ error: "Only the owner or an administrator can delete this file." }, 403);
      }

      await env.NOTES_BUCKET.delete(fileRow.storage_key);

      const delRes = await supabaseRest(
        env,
        currentUser.token,
        `study_files?id=eq.${encodeURIComponent(fileId)}`,
        { method: "DELETE" }
      );

      if (!delRes.ok) {
        return jsonResponse({ error: delRes.errorText || "Failed to delete file record." }, 500);
      }

      // Unlink any note references pointing to this file_id gracefully
      await supabaseRest(
        env,
        currentUser.token,
        `notes?file_id=eq.${encodeURIComponent(fileId)}`,
        {
          method: "PATCH",
          body: JSON.stringify({ file_id: null, storage_key: null }),
        }
      ).catch(() => {});

      await writeAuditLog(env, currentUser.token, {
        actor_user_id: currentUser.userId,
        target_user_id: fileRow.user_id,
        file_id: fileRow.id,
        storage_key: fileRow.storage_key,
        action: currentUser.isAdmin && !isOwner ? "admin_delete" : "delete",
        details: {
          display_name: fileRow.display_name,
          size_bytes: fileRow.size_bytes,
        },
      });

      return jsonResponse({ deleted: true, id: fileId });
    }
  }

  // 5. Admin Storage Endpoints (/api/admin/storage/*)
  if (path.startsWith("/api/admin/storage")) {
    if (!currentUser.isAdmin) {
      return jsonResponse({ error: "Administrator access required." }, 403);
    }

    if (path === "/api/admin/storage/overview" && request.method === "GET") {
      const [settings, filesRes, profilesRes, quotasRes, auditRes] = await Promise.all([
        getStorageSettings(env, currentUser.token),
        supabaseRest<StudyFileRow[]>(env, currentUser.token, "study_files?order=created_at.desc&select=*"),
        supabaseRest<Array<{ user_id: string; full_name: string | null; email: string | null; ssid: string | null }>>(
          env,
          currentUser.token,
          "profiles?select=user_id,full_name,email,ssid"
        ),
        supabaseRest<Array<{ user_id: string; quota_bytes: number }>>(
          env,
          currentUser.token,
          "user_storage_quotas?select=user_id,quota_bytes"
        ),
        supabaseRest<Array<Record<string, unknown>>>(
          env,
          currentUser.token,
          "storage_audit_logs?order=created_at.desc&limit=50&select=*"
        ),
      ]);

      const files = Array.isArray(filesRes.data) ? filesRes.data : [];
      const profiles = Array.isArray(profilesRes.data) ? profilesRes.data : [];
      const quotaRows = Array.isArray(quotasRes.data) ? quotasRes.data : [];
      const auditLogs = Array.isArray(auditRes.data) ? auditRes.data : [];

      const profileById = new Map(profiles.map((p) => [p.user_id, p]));
      const quotaMap = new Map(quotaRows.map((q) => [q.user_id, Number(q.quota_bytes)]));

      const usageByUser = new Map<string, { usedBytes: number; fileCount: number }>();
      let totalUsedBytes = 0;
      let publicFilesCount = 0;
      let privateFilesCount = 0;

      const enrichedFiles = files.map((file) => {
        const size = Number(file.size_bytes) || 0;
        totalUsedBytes += size;
        if (file.visibility === "public") publicFilesCount += 1;
        else privateFilesCount += 1;

        const curr = usageByUser.get(file.user_id) || { usedBytes: 0, fileCount: 0 };
        curr.usedBytes += size;
        curr.fileCount += 1;
        usageByUser.set(file.user_id, curr);

        const owner = profileById.get(file.user_id);
        return {
          ...file,
          owner_name: owner?.full_name || "Student",
          owner_email: owner?.email || "",
          owner_ssid: owner?.ssid || "",
        };
      });

      const userIds = new Set<string>([
        ...profiles.map((p) => p.user_id),
        ...Array.from(usageByUser.keys()),
      ]);

      const users = Array.from(userIds)
        .map((uid) => {
          const prof = profileById.get(uid);
          const u = usageByUser.get(uid) || { usedBytes: 0, fileCount: 0 };
          const customQuota = quotaMap.get(uid);
          return {
            user_id: uid,
            full_name: prof?.full_name || "Student",
            email: prof?.email || "",
            ssid: prof?.ssid || "",
            used_bytes: u.usedBytes,
            file_count: u.fileCount,
            quota_bytes: customQuota || settings.default_user_quota_bytes,
            has_custom_quota: Boolean(customQuota),
          };
        })
        .sort((a, b) => b.used_bytes - a.used_bytes);

      const largestFiles = [...enrichedFiles]
        .sort((a, b) => (Number(b.size_bytes) || 0) - (Number(a.size_bytes) || 0))
        .slice(0, 10);

      const recentUploads = enrichedFiles.slice(0, 10);

      return jsonResponse({
        r2Connected: true,
        bucketName: "studyspark-notes",
        settings,
        totalUsedBytes,
        totalFilesCount: enrichedFiles.length,
        activeUploadersCount: usageByUser.size,
        publicFilesCount,
        privateFilesCount,
        users,
        files: enrichedFiles,
        largestFiles,
        recentUploads,
        auditLogs,
      });
    }

    if (path === "/api/admin/storage/settings" && request.method === "PUT") {
      const body = (await request.json().catch(() => ({}))) as Partial<{
        max_file_size_bytes: number;
        default_user_quota_bytes: number;
        platform_quota_bytes: number;
        allowed_extensions: string[];
      }>;

      const current = await getStorageSettings(env, currentUser.token);
      const nextMaxFile = Math.max(
        1024 * 1024,
        Math.min(500 * 1024 * 1024, Number(body.max_file_size_bytes) || current.max_file_size_bytes)
      );
      const nextUserQuota = Math.max(
        10 * 1024 * 1024,
        Math.min(50 * 1024 * 1024 * 1024, Number(body.default_user_quota_bytes) || current.default_user_quota_bytes)
      );
      const nextPlatformQuota = Math.max(
        100 * 1024 * 1024,
        Number(body.platform_quota_bytes) || current.platform_quota_bytes
      );

      const updateRes = await supabaseRest<StorageSettingsRow[]>(
        env,
        currentUser.token,
        "storage_settings?id=eq.global",
        {
          method: "PATCH",
          prefer: "return=representation",
          body: JSON.stringify({
            max_file_size_bytes: nextMaxFile,
            default_user_quota_bytes: nextUserQuota,
            platform_quota_bytes: nextPlatformQuota,
            updated_by: currentUser.userId,
          }),
        }
      );

      if (!updateRes.ok) {
        return jsonResponse({ error: updateRes.errorText || "Failed to update storage settings." }, 500);
      }

      await writeAuditLog(env, currentUser.token, {
        actor_user_id: currentUser.userId,
        action: "update_storage_settings",
        details: {
          max_file_size_bytes: nextMaxFile,
          default_user_quota_bytes: nextUserQuota,
          platform_quota_bytes: nextPlatformQuota,
        },
      });

      return jsonResponse({
        settings: Array.isArray(updateRes.data) && updateRes.data[0] ? updateRes.data[0] : current,
      });
    }

    const quotaMatch = path.match(/^\/api\/admin\/storage\/quotas\/([^/]+)$/);
    if (quotaMatch && request.method === "PUT") {
      const targetUserId = decodeURIComponent(quotaMatch[1]);
      const body = (await request.json().catch(() => ({}))) as {
        quota_bytes?: number;
        reset?: boolean;
      };

      if (body.reset) {
        await supabaseRest(
          env,
          currentUser.token,
          `user_storage_quotas?user_id=eq.${encodeURIComponent(targetUserId)}`,
          { method: "DELETE" }
        );
        await writeAuditLog(env, currentUser.token, {
          actor_user_id: currentUser.userId,
          target_user_id: targetUserId,
          action: "reset_user_quota",
        });
        return jsonResponse({ reset: true, user_id: targetUserId });
      }

      const quotaBytes = Math.max(10 * 1024 * 1024, Number(body.quota_bytes) || DEFAULT_USER_QUOTA_BYTES);
      const upsertRes = await supabaseRest(env, currentUser.token, "user_storage_quotas", {
        method: "POST",
        prefer: "resolution=merge-duplicates,return=representation",
        body: JSON.stringify({
          user_id: targetUserId,
          quota_bytes: quotaBytes,
          updated_by: currentUser.userId,
        }),
      });

      if (!upsertRes.ok) {
        return jsonResponse({ error: upsertRes.errorText || "Failed to update user quota." }, 500);
      }

      await writeAuditLog(env, currentUser.token, {
        actor_user_id: currentUser.userId,
        target_user_id: targetUserId,
        action: "update_user_quota",
        details: { quota_bytes: quotaBytes },
      });

      return jsonResponse({ updated: true, user_id: targetUserId, quota_bytes: quotaBytes });
    }
  }

  return jsonResponse({ error: "Endpoint not found." }, 404);
}
