// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { BUNDLED_BACKUP_CSV, parseBackupCsv } from "@/integrations/supabase/backupImport";
import {
  DEFAULT_MAX_FILE_BYTES,
  DEFAULT_PLATFORM_QUOTA_BYTES,
  DEFAULT_USER_QUOTA_BYTES,
  handleR2Request,
  type R2BucketLike,
  type R2HeadObjectLike,
  type R2ObjectBodyLike,
  type R2WorkerEnv,
  type StorageSettingsRow,
  type StudyFileRow,
} from "../../worker/r2Service";

interface StoredR2Object {
  key: string;
  bytes: Uint8Array;
  httpMetadata?: {
    contentType?: string;
    contentDisposition?: string;
  };
  customMetadata?: Record<string, string>;
  etag: string;
}

class InMemoryR2Bucket implements R2BucketLike {
  public objects = new Map<string, StoredR2Object>();
  public deleteCalls: string[] = [];

  async put(
    key: string,
    value: ArrayBuffer | Uint8Array | string | ReadableStream<Uint8Array>,
    options?: {
      httpMetadata?: {
        contentType?: string;
        contentDisposition?: string;
      };
      customMetadata?: Record<string, string>;
    }
  ): Promise<R2HeadObjectLike | null> {
    let bytes: Uint8Array;
    if (value instanceof Uint8Array) {
      bytes = new Uint8Array(value);
    } else if (value instanceof ArrayBuffer) {
      bytes = new Uint8Array(value);
    } else if (typeof value === "string") {
      bytes = new TextEncoder().encode(value);
    } else {
      const ab = await new Response(value).arrayBuffer();
      bytes = new Uint8Array(ab);
    }

    const stored: StoredR2Object = {
      key,
      bytes,
      httpMetadata: options?.httpMetadata,
      customMetadata: options?.customMetadata,
      etag: `"etag-${key}"`,
    };
    this.objects.set(key, stored);
    return {
      key,
      size: bytes.byteLength,
      etag: stored.etag,
      httpMetadata: stored.httpMetadata,
      customMetadata: stored.customMetadata,
    };
  }

  async get(key: string): Promise<R2ObjectBodyLike | null> {
    const stored = this.objects.get(key);
    if (!stored) return null;
    const copy = new Uint8Array(stored.bytes);
    return {
      body: copy,
      size: copy.byteLength,
      etag: stored.etag,
      httpMetadata: stored.httpMetadata,
      customMetadata: stored.customMetadata,
      arrayBuffer: async () => copy.buffer.slice(copy.byteOffset, copy.byteOffset + copy.byteLength),
    };
  }

  async head(key: string): Promise<R2HeadObjectLike | null> {
    const stored = this.objects.get(key);
    if (!stored) return null;
    return {
      key,
      size: stored.bytes.byteLength,
      etag: stored.etag,
      httpMetadata: stored.httpMetadata,
      customMetadata: stored.customMetadata,
    };
  }

  async delete(key: string | string[]): Promise<void> {
    const keys = Array.isArray(key) ? key : [key];
    for (const k of keys) {
      this.deleteCalls.push(k);
      this.objects.delete(k);
    }
  }
}

interface MockDbState {
  settings: StorageSettingsRow;
  files: StudyFileRow[];
  quotas: Map<string, number>;
  auditLogs: Array<Record<string, unknown>>;
  failNextFileInsert?: boolean;
  blockedUsers: Set<string>;
}

const VALID_PDF_BYTES = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x34, 0x0a]); // %PDF-1.4\n

const USERS_BY_TOKEN: Record<
  string,
  { id: string; email: string; role: "admin" | "student" }
> = {
  "token-student-a": {
    id: "user-student-a",
    email: "student.a@studyspark.test",
    role: "student",
  },
  "token-student-b": {
    id: "user-student-b",
    email: "student.b@studyspark.test",
    role: "student",
  },
  "token-admin": {
    id: "user-admin-1",
    email: "mdasiullah195@gmail.com",
    role: "admin",
  },
};

function createSupabaseFetchMock(db: MockDbState) {
  return vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
    const reqUrl = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    const parsed = new URL(reqUrl);
    const method = (init?.method || (input instanceof Request ? input.method : "GET")).toUpperCase();
    const headers = new Headers(init?.headers || (input instanceof Request ? input.headers : undefined));

    // Auth verification endpoint
    if (parsed.pathname === "/auth/v1/user") {
      const authHeader = headers.get("Authorization") || "";
      const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";
      const user = USERS_BY_TOKEN[token];
      if (!user) {
        return new Response(JSON.stringify({ message: "Invalid JWT" }), { status: 401 });
      }
      return new Response(JSON.stringify({ id: user.id, email: user.email }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    }

    // Supabase PostgREST endpoints
    if (parsed.pathname.startsWith("/rest/v1/")) {
      const table = parsed.pathname.replace("/rest/v1/", "");
      const bodyText =
        typeof init?.body === "string"
          ? init.body
          : init?.body
            ? await new Response(init.body).text()
            : "";

      if (table === "user_roles") {
        const userIdFilter = parsed.searchParams.get("user_id")?.replace("eq.", "");
        const matched = Object.values(USERS_BY_TOKEN).find((u) => u.id === userIdFilter);
        return new Response(
          JSON.stringify(matched ? [{ role: matched.role }] : []),
          { status: 200 }
        );
      }

      if (table === "profiles") {
        const userIdFilter = parsed.searchParams.get("user_id")?.replace("eq.", "");
        if (userIdFilter) {
          return new Response(
            JSON.stringify([{ is_blocked: db.blockedUsers.has(userIdFilter) }]),
            { status: 200 }
          );
        }
        return new Response(
          JSON.stringify(
            Object.values(USERS_BY_TOKEN).map((u, idx) => ({
              user_id: u.id,
              full_name: u.role === "admin" ? "Mohamad Osiullah" : `Student ${idx + 1}`,
              email: u.email,
              ssid: `SS-00000${idx + 1}`,
              is_blocked: db.blockedUsers.has(u.id),
            }))
          ),
          { status: 200 }
        );
      }

      if (table === "storage_settings") {
        if (method === "GET") {
          return new Response(JSON.stringify([db.settings]), { status: 200 });
        }
        if (method === "PATCH") {
          const patch = JSON.parse(bodyText || "{}") as Partial<StorageSettingsRow>;
          db.settings = { ...db.settings, ...patch };
          return new Response(JSON.stringify([db.settings]), { status: 200 });
        }
      }

      if (table === "user_storage_quotas") {
        const userIdFilter = parsed.searchParams.get("user_id")?.replace("eq.", "");
        if (method === "GET") {
          if (userIdFilter) {
            const q = db.quotas.get(userIdFilter);
            return new Response(
              JSON.stringify(q !== undefined ? [{ user_id: userIdFilter, quota_bytes: q }] : []),
              { status: 200 }
            );
          }
          return new Response(
            JSON.stringify(
              Array.from(db.quotas.entries()).map(([user_id, quota_bytes]) => ({
                user_id,
                quota_bytes,
              }))
            ),
            { status: 200 }
          );
        }
        if (method === "POST") {
          const payload = JSON.parse(bodyText || "{}") as { user_id: string; quota_bytes: number };
          db.quotas.set(payload.user_id, payload.quota_bytes);
          return new Response(JSON.stringify([payload]), { status: 201 });
        }
        if (method === "DELETE" && userIdFilter) {
          db.quotas.delete(userIdFilter);
          return new Response(null, { status: 204 });
        }
      }

      if (table === "study_files") {
        if (method === "POST") {
          if (db.failNextFileInsert) {
            db.failNextFileInsert = false;
            return new Response("Simulated PostgreSQL insert error", { status: 500 });
          }
          const payload = JSON.parse(bodyText || "{}") as StudyFileRow;
          const row: StudyFileRow = {
            ...payload,
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
          };
          db.files.unshift(row);
          return new Response(JSON.stringify([row]), { status: 201 });
        }

        const idFilter = parsed.searchParams.get("id")?.replace("eq.", "");
        const userIdFilter = parsed.searchParams.get("user_id")?.replace("eq.", "");
        const visibilityFilter = parsed.searchParams.get("visibility")?.replace("eq.", "");

        if (method === "GET") {
          let rows = [...db.files];
          if (idFilter) rows = rows.filter((f) => f.id === idFilter);
          if (userIdFilter) rows = rows.filter((f) => f.user_id === userIdFilter);
          if (visibilityFilter) rows = rows.filter((f) => f.visibility === visibilityFilter);
          return new Response(JSON.stringify(rows), { status: 200 });
        }

        if (method === "PATCH" && idFilter) {
          const patch = JSON.parse(bodyText || "{}") as Partial<StudyFileRow>;
          const idx = db.files.findIndex((f) => f.id === idFilter);
          if (idx < 0) return new Response(JSON.stringify([]), { status: 200 });
          db.files[idx] = { ...db.files[idx], ...patch, updated_at: new Date().toISOString() };
          return new Response(JSON.stringify([db.files[idx]]), { status: 200 });
        }

        if (method === "DELETE" && idFilter) {
          db.files = db.files.filter((f) => f.id !== idFilter);
          return new Response(null, { status: 204 });
        }
      }

      if (table === "notes") {
        return new Response(JSON.stringify([]), { status: 200 });
      }

      if (table === "storage_audit_logs") {
        if (method === "POST") {
          const payload = JSON.parse(bodyText || "{}") as Record<string, unknown>;
          db.auditLogs.unshift({
            id: `audit-${db.auditLogs.length + 1}`,
            created_at: new Date().toISOString(),
            ...payload,
          });
          return new Response(JSON.stringify([payload]), { status: 201 });
        }
        return new Response(JSON.stringify(db.auditLogs), { status: 200 });
      }
    }

    return new Response("Not Found", { status: 404 });
  });
}

describe("Supabase Backup CSV Importer", () => {
  it("parses bundled legacy CSV backup accurately without dropping records", () => {
    const parsed = parseBackupCsv(BUNDLED_BACKUP_CSV);

    expect(parsed.siteSettings?.founder_name).toBe("Mohamad Osiullah");
    expect(parsed.siteSettings?.founder_email).toBe("mdasiullah195@gmail.com");

    const adminEntries = Object.entries(parsed.rolesByUserId).filter(([, role]) => role === "admin");
    expect(adminEntries).toHaveLength(1);
    expect(adminEntries[0][0]).toBe("cc458412-ed7c-4dae-a3ff-8192bb6ca267");

    expect(parsed.profiles).toHaveLength(15);
    expect(parsed.profiles[0].ssid).toBe("SS-000001");
    expect(parsed.profiles[14].ssid).toBe("SS-000015");

    expect(parsed.notes).toHaveLength(6);
    expect(parsed.notes.some((n) => n.subject === "Chemistry")).toBe(true);
    expect(parsed.notices).toHaveLength(1);
    expect(parsed.reviews).toHaveLength(2);
    expect(parsed.publicQuestions).toHaveLength(1);
    expect(parsed.publicAnswers).toHaveLength(1);
    expect(parsed.contactMessages).toHaveLength(2);
    expect(parsed.userWarnings).toHaveLength(2);
    expect(parsed.chatRequests).toHaveLength(2);
    expect(parsed.chatMessages).toHaveLength(3);
  });
});

describe("Cloudflare Worker R2 Storage Service (/api/files & /api/admin/storage)", () => {
  let bucket: InMemoryR2Bucket;
  let db: MockDbState;
  let env: R2WorkerEnv;

  beforeEach(() => {
    bucket = new InMemoryR2Bucket();
    db = {
      settings: {
        id: "global",
        max_file_size_bytes: DEFAULT_MAX_FILE_BYTES,
        default_user_quota_bytes: DEFAULT_USER_QUOTA_BYTES,
        platform_quota_bytes: DEFAULT_PLATFORM_QUOTA_BYTES,
        allowed_extensions: ["pdf", "doc", "docx", "ppt", "pptx", "jpg", "jpeg", "png", "webp", "gif"],
      },
      files: [],
      quotas: new Map(),
      auditLogs: [],
      blockedUsers: new Set(),
    };
    env = {
      NOTES_BUCKET: bucket,
      SUPABASE_URL: "https://bzladgegpcllgvqmaclr.supabase.co",
      SUPABASE_PUBLISHABLE_KEY: "test-publishable-key",
      SUPABASE_SERVICE_ROLE_KEY: "test-service-role-key",
    };
    createSupabaseFetchMock(db);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("returns 503 when NOTES_BUCKET R2 binding is missing", async () => {
    const res = await handleR2Request(
      new Request("https://studyspark.test/api/files", {
        headers: { Authorization: "Bearer token-student-a" },
      }),
      { ...env, NOTES_BUCKET: undefined }
    );
    expect(res?.status).toBe(503);
    const body = (await res?.json()) as { r2Connected: boolean };
    expect(body.r2Connected).toBe(false);
  });

  it("rejects unauthenticated GET /api/files and POST /api/files/upload with 401", async () => {
    const listRes = await handleR2Request(new Request("https://studyspark.test/api/files"), env);
    expect(listRes?.status).toBe(401);

    const form = new FormData();
    form.append("file", new File([VALID_PDF_BYTES], "test.pdf", { type: "application/pdf" }));
    const uploadRes = await handleR2Request(
      new Request("https://studyspark.test/api/files/upload", {
        method: "POST",
        body: form,
      }),
      env
    );
    expect(uploadRes?.status).toBe(401);
  });

  it("rejects invalid MIME/extension and spoofed magic bytes with 400", async () => {
    const wrongExtForm = new FormData();
    wrongExtForm.append("file", new File(["#!/bin/sh"], "evil.sh", { type: "application/x-sh" }));
    const wrongExtRes = await handleR2Request(
      new Request("https://studyspark.test/api/files/upload", {
        method: "POST",
        headers: { Authorization: "Bearer token-student-a" },
        body: wrongExtForm,
      }),
      env
    );
    expect(wrongExtRes?.status).toBe(400);

    const spoofedPdfForm = new FormData();
    spoofedPdfForm.append(
      "file",
      new File([new TextEncoder().encode("<html>not-a-pdf</html>")], "fake.pdf", {
        type: "application/pdf",
      })
    );
    const spoofedRes = await handleR2Request(
      new Request("https://studyspark.test/api/files/upload", {
        method: "POST",
        headers: { Authorization: "Bearer token-student-a" },
        body: spoofedPdfForm,
      }),
      env
    );
    expect(spoofedRes?.status).toBe(400);
    const body = (await spoofedRes?.json()) as { code: string };
    expect(body.code).toBe("INVALID_FILE_SIGNATURE");
  });

  it("enforces max_file_size_bytes and user quota limits with 413", async () => {
    db.settings.max_file_size_bytes = 5; // 5 bytes limit
    const tooBigForm = new FormData();
    tooBigForm.append("file", new File([VALID_PDF_BYTES], "big.pdf", { type: "application/pdf" }));
    const tooBigRes = await handleR2Request(
      new Request("https://studyspark.test/api/files/upload", {
        method: "POST",
        headers: { Authorization: "Bearer token-student-a" },
        body: tooBigForm,
      }),
      env
    );
    expect(tooBigRes?.status).toBe(413);
    expect(((await tooBigRes?.json()) as { code: string }).code).toBe("FILE_TOO_LARGE");

    // Reset max_file_size_bytes, set tight user quota where existing + new > quota
    db.settings.max_file_size_bytes = DEFAULT_MAX_FILE_BYTES;
    db.quotas.set("user-student-a", 15);
    db.files.push({
      id: "existing-1",
      user_id: "user-student-a",
      original_filename: "prev.pdf",
      display_name: "prev.pdf",
      storage_key: "files/user-student-a/existing-1.pdf",
      mime_type: "application/pdf",
      file_extension: "pdf",
      size_bytes: 10,
      subject: "Physics",
      category: "Notes",
      folder_name: "Root",
      description: "",
      visibility: "private",
      checksum_sha256: null,
      created_at: new Date().toISOString(),
    });

    const quotaForm = new FormData();
    quotaForm.append("file", new File([VALID_PDF_BYTES], "next.pdf", { type: "application/pdf" }));
    const quotaRes = await handleR2Request(
      new Request("https://studyspark.test/api/files/upload", {
        method: "POST",
        headers: { Authorization: "Bearer token-student-a" },
        body: quotaForm,
      }),
      env
    );
    expect(quotaRes?.status).toBe(413);
    expect(((await quotaRes?.json()) as { code: string }).code).toBe("QUOTA_EXCEEDED");
  });

  it("uses opaque UUID storage keys preventing path traversal and rolls back R2 if Supabase insert fails", async () => {
    const form = new FormData();
    form.append(
      "file",
      new File([VALID_PDF_BYTES], "../../etc/passwd/../../evil.pdf", { type: "application/pdf" })
    );
    form.append("visibility", "private");

    // First verify rollback when DB insert returns 500
    db.failNextFileInsert = true;
    const failedRes = await handleR2Request(
      new Request("https://studyspark.test/api/files/upload", {
        method: "POST",
        headers: { Authorization: "Bearer token-student-a" },
        body: form,
      }),
      env
    );
    expect(failedRes?.status).toBe(500);
    expect(bucket.objects.size).toBe(0);
    expect(bucket.deleteCalls.length).toBe(1);

    // Now succeed and verify opaque UUID storage key
    const okForm = new FormData();
    okForm.append(
      "file",
      new File([VALID_PDF_BYTES], "../../evil.pdf", { type: "application/pdf" })
    );
    const okRes = await handleR2Request(
      new Request("https://studyspark.test/api/files/upload", {
        method: "POST",
        headers: { Authorization: "Bearer token-student-a" },
        body: okForm,
      }),
      env
    );
    expect(okRes?.status).toBe(201);
    const payload = (await okRes?.json()) as { file: StudyFileRow };
    expect(payload.file.storage_key).toMatch(/^files\/user-student-a\/[0-9a-f-]{36}\.pdf$/);
    expect(payload.file.storage_key).not.toContain("..");
    expect(bucket.objects.has(payload.file.storage_key)).toBe(true);
  });

  it("enforces owner/public access control on metadata, content preview, PATCH, and DELETE", async () => {
    const uploadForm = new FormData();
    uploadForm.append("file", new File([VALID_PDF_BYTES], "optics.pdf", { type: "application/pdf" }));
    uploadForm.append("visibility", "private");

    const uploadRes = await handleR2Request(
      new Request("https://studyspark.test/api/files/upload", {
        method: "POST",
        headers: { Authorization: "Bearer token-student-a" },
        body: uploadForm,
      }),
      env
    );
    const { file } = (await uploadRes?.json()) as { file: StudyFileRow };

    // Student B cannot view metadata, stream content, patch, or delete private file
    const bMeta = await handleR2Request(
      new Request(`https://studyspark.test/api/files/${file.id}`, {
        headers: { Authorization: "Bearer token-student-b" },
      }),
      env
    );
    expect(bMeta?.status).toBe(403);

    const bContent = await handleR2Request(
      new Request(`https://studyspark.test/api/files/${file.id}/content?mode=preview`, {
        headers: { Authorization: "Bearer token-student-b" },
      }),
      env
    );
    expect(bContent?.status).toBe(403);

    const bPatch = await handleR2Request(
      new Request(`https://studyspark.test/api/files/${file.id}`, {
        method: "PATCH",
        headers: {
          Authorization: "Bearer token-student-b",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ visibility: "public" }),
      }),
      env
    );
    expect(bPatch?.status).toBe(403);

    const bDelete = await handleR2Request(
      new Request(`https://studyspark.test/api/files/${file.id}`, {
        method: "DELETE",
        headers: { Authorization: "Bearer token-student-b" },
      }),
      env
    );
    expect(bDelete?.status).toBe(403);

    // Owner streams preview safely with nosniff + inline disposition
    const aPreview = await handleR2Request(
      new Request(`https://studyspark.test/api/files/${file.id}/content?mode=preview`, {
        headers: { Authorization: "Bearer token-student-a" },
      }),
      env
    );
    expect(aPreview?.status).toBe(200);
    expect(aPreview?.headers.get("X-Content-Type-Options")).toBe("nosniff");
    expect(aPreview?.headers.get("Content-Disposition")).toContain("inline;");
    expect(aPreview?.headers.get("Content-Type")).toBe("application/pdf");

    // Owner toggles file to public, then Student B can preview it
    const aPatch = await handleR2Request(
      new Request(`https://studyspark.test/api/files/${file.id}`, {
        method: "PATCH",
        headers: {
          Authorization: "Bearer token-student-a",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ visibility: "public" }),
      }),
      env
    );
    expect(aPatch?.status).toBe(200);

    const bPublicPreview = await handleR2Request(
      new Request(`https://studyspark.test/api/files/${file.id}/content?mode=preview`, {
        headers: { Authorization: "Bearer token-student-b" },
      }),
      env
    );
    expect(bPublicPreview?.status).toBe(200);
  });

  it("restricts admin storage overview/quotas to admins and supports admin DELETE", async () => {
    // Upload file as Student A
    const uploadForm = new FormData();
    uploadForm.append("file", new File([VALID_PDF_BYTES], "notes.pdf", { type: "application/pdf" }));
    const uploadRes = await handleR2Request(
      new Request("https://studyspark.test/api/files/upload", {
        method: "POST",
        headers: { Authorization: "Bearer token-student-a" },
        body: uploadForm,
      }),
      env
    );
    const { file } = (await uploadRes?.json()) as { file: StudyFileRow };

    // Student B is blocked from admin storage overview
    const studentOverview = await handleR2Request(
      new Request("https://studyspark.test/api/admin/storage/overview", {
        headers: { Authorization: "Bearer token-student-b" },
      }),
      env
    );
    expect(studentOverview?.status).toBe(403);

    // Admin fetches overview and updates student quota
    const adminOverview = await handleR2Request(
      new Request("https://studyspark.test/api/admin/storage/overview", {
        headers: { Authorization: "Bearer token-admin" },
      }),
      env
    );
    expect(adminOverview?.status).toBe(200);
    const overviewData = (await adminOverview?.json()) as {
      bucketName: string;
      totalFilesCount: number;
    };
    expect(overviewData.bucketName).toBe("studyspark-notes");
    expect(overviewData.totalFilesCount).toBe(1);

    const quotaUpdate = await handleR2Request(
      new Request("https://studyspark.test/api/admin/storage/quotas/user-student-a", {
        method: "PUT",
        headers: {
          Authorization: "Bearer token-admin",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ quota_bytes: 1024 * 1024 * 1024 }),
      }),
      env
    );
    expect(quotaUpdate?.status).toBe(200);
    expect(db.quotas.get("user-student-a")).toBe(1024 * 1024 * 1024);

    // Admin deletes student file cleanly from both R2 and Supabase
    const adminDelete = await handleR2Request(
      new Request(`https://studyspark.test/api/files/${file.id}`, {
        method: "DELETE",
        headers: { Authorization: "Bearer token-admin" },
      }),
      env
    );
    expect(adminDelete?.status).toBe(200);
    expect(bucket.objects.has(file.storage_key)).toBe(false);
    expect(db.files).toHaveLength(0);
  });
});
