import { supabase } from "@/integrations/supabase/client";
import type {
  AdminStorageOverview,
  FileVisibility,
  StorageQuotaSummary,
  StorageSettings,
  StudyFileItem,
} from "@/integrations/supabase/domainTypes";

export function formatStorageBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 B";
  const units = ["B", "KB", "MB", "GB", "TB"];
  const idx = Math.min(units.length - 1, Math.floor(Math.log(bytes) / Math.log(1024)));
  const val = bytes / Math.pow(1024, idx);
  return `${val >= 100 || idx === 0 ? val.toFixed(0) : val.toFixed(1)} ${units[idx]}`;
}

export async function getSupabaseAccessToken(): Promise<string> {
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  if (!token) {
    throw new Error("Please sign in to access StudySpark cloud storage.");
  }
  return token;
}

export interface UploadToR2Options {
  displayName?: string;
  subject?: string;
  category?: string;
  folderName?: string;
  description?: string;
  visibility?: FileVisibility;
}

export interface UploadToR2Result {
  file: StudyFileItem;
  contentUrl: string;
  quota: StorageQuotaSummary;
}

export async function uploadFileToR2(
  file: File,
  options: UploadToR2Options = {},
  onProgress?: (percent: number) => void
): Promise<UploadToR2Result> {
  const token = await getSupabaseAccessToken();

  const formData = new FormData();
  formData.append("file", file);
  formData.append("display_name", options.displayName || file.name);
  formData.append("subject", options.subject || "General");
  formData.append("category", options.category || "Notes");
  formData.append("folder_name", options.folderName || "Root");
  formData.append("description", options.description || "");
  formData.append("visibility", options.visibility || "private");

  return new Promise<UploadToR2Result>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", "/api/files/upload");
    xhr.setRequestHeader("Authorization", `Bearer ${token}`);

    xhr.upload.onprogress = (evt) => {
      if (evt.lengthComputable && onProgress) {
        const pct = Math.min(99, Math.round((evt.loaded / evt.total) * 100));
        onProgress(pct);
      }
    };

    xhr.onload = () => {
      let parsed: any = null;
      try {
        parsed = JSON.parse(xhr.responseText || "{}");
      } catch {
        parsed = null;
      }

      if (xhr.status >= 200 && xhr.status < 300 && parsed?.file) {
        if (onProgress) onProgress(100);
        resolve(parsed as UploadToR2Result);
      } else {
        reject(
          new Error(
            parsed?.error ||
              `Cloudflare R2 upload failed (${xhr.status}). Ensure Worker NOTES_BUCKET is bound.`
          )
        );
      }
    };

    xhr.onerror = () => {
      reject(new Error("Network error while uploading file to Cloudflare R2."));
    };

    xhr.send(formData);
  });
}

export async function listStudyFiles(params: {
  scope?: "mine" | "public" | "all";
  search?: string;
  subject?: string;
  category?: string;
  folder?: string;
  visibility?: string;
  page?: number;
  limit?: number;
} = {}): Promise<{
  files: StudyFileItem[];
  total: number;
  page: number;
  limit: number;
  folders: string[];
  quota: StorageQuotaSummary;
}> {
  const token = await getSupabaseAccessToken();
  const qs = new URLSearchParams();
  if (params.scope) qs.set("scope", params.scope);
  if (params.search) qs.set("search", params.search);
  if (params.subject) qs.set("subject", params.subject);
  if (params.category) qs.set("category", params.category);
  if (params.folder) qs.set("folder", params.folder);
  if (params.visibility) qs.set("visibility", params.visibility);
  if (params.page) qs.set("page", String(params.page));
  if (params.limit) qs.set("limit", String(params.limit));

  const res = await fetch(`/api/files?${qs.toString()}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  const payload = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(payload?.error || `Failed to load files (${res.status}).`);
  }
  return payload;
}

export async function getStudyFileMetadata(fileId: string): Promise<{
  file: StudyFileItem;
  existsInR2: boolean;
}> {
  const token = await getSupabaseAccessToken();
  const res = await fetch(`/api/files/${encodeURIComponent(fileId)}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  const payload = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(payload?.error || "Failed to inspect file metadata.");
  }
  return payload;
}

export async function updateStudyFileMetadata(
  fileId: string,
  updates: Partial<{
    display_name: string;
    subject: string;
    category: string;
    folder_name: string;
    description: string;
    visibility: FileVisibility;
  }>
): Promise<StudyFileItem> {
  const token = await getSupabaseAccessToken();
  const res = await fetch(`/api/files/${encodeURIComponent(fileId)}`, {
    method: "PATCH",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(updates),
  });
  const payload = await res.json().catch(() => ({}));
  if (!res.ok || !payload?.file) {
    throw new Error(payload?.error || "Failed to update file details.");
  }
  return payload.file;
}

export async function deleteStudyFile(fileId: string): Promise<void> {
  const token = await getSupabaseAccessToken();
  const res = await fetch(`/api/files/${encodeURIComponent(fileId)}`, {
    method: "DELETE",
    headers: { Authorization: `Bearer ${token}` },
  });
  const payload = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(payload?.error || "Failed to delete file.");
  }
}

export function isProtectedR2Url(url: string): boolean {
  return Boolean(url && url.startsWith("/api/files/"));
}

export async function fetchR2ContentBlob(
  contentUrl: string,
  mode: "preview" | "download" = "preview"
): Promise<{ blobUrl: string; mimeType: string; blob: Blob }> {
  const token = await getSupabaseAccessToken();
  const separator = contentUrl.includes("?") ? "&" : "?";
  const res = await fetch(`${contentUrl}${separator}mode=${mode}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) {
    const errPayload = await res.json().catch(() => ({}));
    throw new Error(errPayload?.error || `Failed to load file content (${res.status}).`);
  }
  const blob = await res.blob();
  const mimeType = res.headers.get("Content-Type") || blob.type || "application/octet-stream";
  const blobUrl = URL.createObjectURL(blob);
  return { blobUrl, mimeType, blob };
}

export async function getAdminStorageOverview(): Promise<AdminStorageOverview> {
  const token = await getSupabaseAccessToken();
  const res = await fetch("/api/admin/storage/overview", {
    headers: { Authorization: `Bearer ${token}` },
  });
  const payload = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(payload?.error || "Failed to load admin storage overview.");
  }
  return payload;
}

export async function updateAdminStorageSettings(
  settings: Partial<Pick<StorageSettings, "max_file_size_bytes" | "default_user_quota_bytes" | "platform_quota_bytes">>
): Promise<StorageSettings> {
  const token = await getSupabaseAccessToken();
  const res = await fetch("/api/admin/storage/settings", {
    method: "PUT",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(settings),
  });
  const payload = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(payload?.error || "Failed to save R2 storage settings.");
  }
  return payload.settings;
}

export async function updateAdminUserQuota(
  userId: string,
  payload: { quota_bytes?: number; reset?: boolean }
): Promise<void> {
  const token = await getSupabaseAccessToken();
  const res = await fetch(`/api/admin/storage/quotas/${encodeURIComponent(userId)}`, {
    method: "PUT",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(payload),
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(body?.error || "Failed to update student quota.");
  }
}
