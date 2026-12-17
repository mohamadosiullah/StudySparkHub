import { uploadFileToR2 } from "@/utils/r2Storage";

const DB_NAME = "StudySparkDocumentStore";
const DB_VERSION = 1;
const STORE_NAME = "documents";

function openDocDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (!window.indexedDB) {
      reject(new Error("IndexedDB is not supported in this browser environment."));
      return;
    }
    const request = window.indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: "id" });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export async function saveLocalDocument(
  id: string,
  file: File | Blob,
  metadata?: Record<string, unknown>
): Promise<string> {
  try {
    const db = await openDocDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readwrite");
      const store = tx.objectStore(STORE_NAME);
      const record = {
        id,
        blob: file,
        name: (file as File).name || "document.pdf",
        type: file.type || "application/pdf",
        size: file.size,
        updatedAt: Date.now(),
        ...metadata,
      };
      const req = store.put(record);
      req.onsuccess = () => resolve(`local-db://${id}`);
      req.onerror = () => reject(req.error);
    });
  } catch (err) {
    console.warn("Could not save to local IndexedDB store:", err);
    return "";
  }
}

export async function getLocalDocument(id: string): Promise<Blob | null> {
  try {
    const cleanId = id.replace("local-db://", "");
    const db = await openDocDB();
    return new Promise((resolve) => {
      const tx = db.transaction(STORE_NAME, "readonly");
      const store = tx.objectStore(STORE_NAME);
      const req = store.get(cleanId);
      req.onsuccess = () => {
        if (req.result && req.result.blob) {
          resolve(req.result.blob);
        } else {
          resolve(null);
        }
      };
      req.onerror = () => resolve(null);
    });
  } catch (err) {
    console.warn("Could not retrieve document from local store:", err);
    return null;
  }
}

/**
 * Upload a note document to Cloudflare R2 (`studyspark-notes` via `/api/files/upload`)
 */
export async function uploadDocumentToStorage(
  file: File,
  _userId: string,
  onProgress?: (percent: number, message: string) => void,
  options?: {
    displayName?: string;
    subject?: string;
    category?: string;
    folderName?: string;
    description?: string;
    visibility?: "private" | "public";
  }
): Promise<{
  fileUrl: string;
  fileId: string;
  storageKey: string;
}> {
  onProgress?.(10, "Uploading document securely to Cloudflare R2...");
  const result = await uploadFileToR2(
    file,
    {
      displayName: options?.displayName || file.name,
      subject: options?.subject || "General",
      category: options?.category || "Notes",
      folderName: options?.folderName || "Root",
      description: options?.description || "",
      visibility: options?.visibility || "public",
    },
    (pct) => {
      onProgress?.(pct, `Uploading to Cloudflare R2 (${pct}%)...`);
    }
  );

  return {
    fileUrl: result.contentUrl,
    fileId: result.file.id,
    storageKey: result.file.storage_key,
  };
}

export const MAX_FOUNDER_PHOTO_BYTES = 200 * 1024 * 1024;
const MAX_IMAGE_DATA_URL_BYTES = 350 * 1024;

function readFileAsDataUrl(file: Blob): Promise<string> {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ""));
    reader.onerror = () => reject(new Error("Failed to read image file."));
    reader.readAsDataURL(file);
  });
}

export async function compressImageToDataUrl(
  file: File,
  options?: { maxDimension?: number; maxBytes?: number }
): Promise<string> {
  const maxBytes = options?.maxBytes ?? MAX_IMAGE_DATA_URL_BYTES;

  if (
    file.size <= Math.floor(maxBytes * 0.7) &&
    /^image\/(jpeg|jpg|png|webp|gif)$/i.test(file.type)
  ) {
    return readFileAsDataUrl(file);
  }

  if (typeof document === "undefined" || typeof URL === "undefined" || typeof Image === "undefined") {
    if (file.size <= maxBytes) return readFileAsDataUrl(file);
    throw new Error("Image compression requires a browser canvas environment.");
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("Could not decode image format in browser."));
      el.src = objectUrl;
    });

    const naturalW = img.naturalWidth || img.width || 800;
    const naturalH = img.naturalHeight || img.height || 800;
    const startDim = options?.maxDimension ?? 1024;
    const dimensions = [startDim, 800, 600, 440, 320].filter(
      (d, idx, arr) => d <= Math.max(naturalW, naturalH, 320) || idx === arr.length - 1
    );
    const uniqueDims = Array.from(new Set(dimensions));
    const qualities = [0.85, 0.74, 0.62, 0.5];

    let smallestCandidate = "";

    for (const maxDim of uniqueDims) {
      const scale = Math.min(1, maxDim / Math.max(naturalW, naturalH));
      const targetW = Math.max(1, Math.round(naturalW * scale));
      const targetH = Math.max(1, Math.round(naturalH * scale));

      const canvas = document.createElement("canvas");
      canvas.width = targetW;
      canvas.height = targetH;
      const ctx = canvas.getContext("2d");
      if (!ctx) continue;

      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, targetW, targetH);
      ctx.drawImage(img, 0, 0, targetW, targetH);

      for (const quality of qualities) {
        const candidate = canvas.toDataURL("image/jpeg", quality);
        if (!smallestCandidate || candidate.length < smallestCandidate.length) {
          smallestCandidate = candidate;
        }
        if (candidate.length <= maxBytes) {
          return candidate;
        }
      }
    }

    if (smallestCandidate && smallestCandidate.length <= 650 * 1024) {
      return smallestCandidate;
    }

    throw new Error("Image remains too large after optimization.");
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

/**
 * Upload an image (founder photo, avatar, or chat attachment) to Cloudflare R2 first,
 * falling back to optimized inline Data URL if running outside Workers without R2 bound.
 */
export async function uploadFounderPhotoToStorage(
  file: File,
  onProgress?: (percent: number, message: string) => void
): Promise<string> {
  if (!file) {
    throw new Error("Please select an image file to upload.");
  }
  if (!file.type.startsWith("image/") && !/\.(jpg|jpeg|png|webp|gif|bmp|heic|avif)$/i.test(file.name)) {
    throw new Error("Unsupported file format. Please choose a JPG, PNG, WebP, or GIF file.");
  }
  if (file.size > MAX_FOUNDER_PHOTO_BYTES) {
    throw new Error("Founder photo exceeds the 200 MB maximum upload limit.");
  }
  if (file.size === 0) {
    throw new Error("Selected image file appears to be empty.");
  }

  const optimizedUrl = await compressImageToDataUrl(file, {
    maxDimension: 1024,
    maxBytes: MAX_IMAGE_DATA_URL_BYTES,
  });

  // Best-effort archival copy in Cloudflare R2 (does not block display if outside Workers)
  try {
    onProgress?.(55, "Backing up photo to Cloudflare R2...");
    await uploadFileToR2(
      file,
      {
        displayName: file.name,
        subject: "Site Assets",
        category: "Founder Photo",
        folderName: "Site",
        visibility: "public",
      },
      (pct) => onProgress?.(Math.max(55, pct), `Archiving photo: ${pct}%`)
    );
  } catch {
    // Non-fatal outside Worker environment
  }

  onProgress?.(100, "Founder photo ready!");
  return optimizedUrl;
}

export async function uploadImageAsset(
  file: File,
  category: "Avatar" | "Chat Image"
): Promise<string> {
  const optimizedUrl = await compressImageToDataUrl(file, {
    maxDimension: category === "Avatar" ? 512 : 1024,
    maxBytes: MAX_IMAGE_DATA_URL_BYTES,
  });

  try {
    await uploadFileToR2(file, {
      displayName: file.name,
      subject: "User Assets",
      category,
      folderName: category === "Avatar" ? "Avatars" : "Chat",
      visibility: "public",
    });
  } catch {
    // Fallback to optimized inline image URL when offline/outside Worker
  }

  return optimizedUrl;
}
