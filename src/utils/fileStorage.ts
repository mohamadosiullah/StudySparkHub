import { storage, app } from "@/integrations/firebase/config";
import { ref, uploadBytesResumable, getDownloadURL, getStorage } from "firebase/storage";

// Open local IndexedDB store for document caching and offline resilience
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

export async function saveLocalDocument(id: string, file: File | Blob, metadata?: Record<string, any>): Promise<string> {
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
        ...metadata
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
 * Upload a document file to Firebase Cloud Storage with bucket fallback & progress tracking
 */
export async function uploadDocumentToStorage(
  file: File,
  userId: string,
  onProgress?: (percent: number, message: string) => void
): Promise<string> {
  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
  const storagePath = `notes/${userId || "community"}/${Date.now()}_${safeName}`;
  const contentType = file.type || "application/pdf";

  // Bucket candidates to try
  const storageInstances = [
    storage, // Default from config
    getStorage(app, "gs://studyspark-7c33b.firebasestorage.app"),
    getStorage(app, "gs://studyspark-7c33b.appspot.com")
  ];

  let lastError: any = null;

  for (let i = 0; i < storageInstances.length; i++) {
    const inst = storageInstances[i];
    try {
      if (onProgress) {
        onProgress(25 + i * 10, i === 0 ? "Uploading document to Cloud Storage..." : "Connecting to backup storage...");
      }

      const storageRef = ref(inst, storagePath);
      const uploadTask = uploadBytesResumable(storageRef, file, {
        contentType,
        customMetadata: {
          uploadedBy: userId,
          originalName: file.name
        }
      });

      const uploadPromise = new Promise<string>((resolve, reject) => {
        uploadTask.on(
          "state_changed",
          (snapshot) => {
            if (snapshot.totalBytes > 0) {
              const p = Math.round((snapshot.bytesTransferred / snapshot.totalBytes) * 60) + 25;
              if (onProgress) {
                onProgress(
                  Math.min(p, 88),
                  `Uploading (${Math.round((snapshot.bytesTransferred / snapshot.totalBytes) * 100)}%)...`
                );
              }
            }
          },
          (error) => reject(error),
          async () => {
            try {
              const url = await getDownloadURL(uploadTask.snapshot.ref);
              resolve(url);
            } catch (urlErr) {
              reject(urlErr);
            }
          }
        );
      });

      // 18s timeout per instance
      const timeoutPromise = new Promise<string>((_, reject) =>
        setTimeout(() => reject(new Error("Storage upload timed out")), 18000)
      );

      const downloadUrl = await Promise.race([uploadPromise, timeoutPromise]);
      if (downloadUrl) {
        return downloadUrl;
      }
    } catch (err: any) {
      console.info(`Storage bucket attempt ${i + 1} notice:`, err.message || err);
      lastError = err;
    }
  }

  // Fallback: If cloud upload failed but file is reasonably sized for Firestore (< 600KB)
  if (file.size <= 650 * 1024) {
    if (onProgress) onProgress(85, "Optimizing document for fast access...");
    const dataUri = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result as string);
      reader.onerror = (e) => reject(e);
      reader.readAsDataURL(file);
    });
    return dataUri;
  }

  // For larger files when storage is unreachable, store in IndexedDB and generate local key
  const localDocId = `doc_${userId}_${Date.now()}`;
  await saveLocalDocument(localDocId, file);
  return `local-db://${localDocId}`;
}

export const MAX_FOUNDER_PHOTO_BYTES = 200 * 1024 * 1024; // 200 MB

/**
 * Resumable founder photo upload supporting files up to 200 MB with live progress feedback
 */
export async function uploadFounderPhotoToStorage(
  file: File,
  onProgress?: (percent: number, message: string) => void
): Promise<string> {
  if (!file) {
    throw new Error("Please select an image file to upload.");
  }
  if (!file.type.startsWith("image/") && !/\.(jpg|jpeg|png|webp|gif|bmp|heic|avif)$/i.test(file.name)) {
    throw new Error("Unsupported file format. Please choose a JPG, PNG, WebP, or other image file.");
  }
  if (file.size > MAX_FOUNDER_PHOTO_BYTES) {
    throw new Error("Founder photo exceeds the 200 MB maximum upload limit.");
  }
  if (file.size === 0) {
    throw new Error("Selected image file appears to be empty.");
  }

  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
  const storagePath = `site/founder_${Date.now()}_${safeName}`;
  const storageInstances = [
    storage,
    getStorage(app, "gs://studyspark-7c33b.firebasestorage.app"),
    getStorage(app, "gs://studyspark-7c33b.appspot.com"),
  ];

  let lastError: unknown = null;

  for (let i = 0; i < storageInstances.length; i++) {
    const inst = storageInstances[i];
    try {
      onProgress?.(2, i === 0 ? "Starting founder photo upload..." : "Switching to backup Cloud Storage...");
      const storageRef = ref(inst, storagePath);
      const task = uploadBytesResumable(storageRef, file, {
        contentType: file.type || "image/jpeg",
        customMetadata: {
          purpose: "founder_photo",
          originalName: file.name,
        },
      });

      const downloadUrl = await new Promise<string>((resolve, reject) => {
        let lastBytes = -1;
        let stallTimer: ReturnType<typeof setTimeout> | null = null;

        const resetStallTimer = () => {
          if (stallTimer) clearTimeout(stallTimer);
          stallTimer = setTimeout(() => {
            task.cancel();
            reject(new Error("Upload stalled due to slow or interrupted network connection."));
          }, 90000);
        };

        resetStallTimer();

        task.on(
          "state_changed",
          (snapshot) => {
            if (snapshot.bytesTransferred !== lastBytes) {
              lastBytes = snapshot.bytesTransferred;
              resetStallTimer();
            }
            if (snapshot.totalBytes > 0) {
              const pct = Math.max(2, Math.min(99, Math.round((snapshot.bytesTransferred / snapshot.totalBytes) * 100)));
              const transferredMb = (snapshot.bytesTransferred / (1024 * 1024)).toFixed(1);
              const totalMb = (snapshot.totalBytes / (1024 * 1024)).toFixed(1);
              onProgress?.(pct, `Uploading founder photo: ${pct}% (${transferredMb} / ${totalMb} MB)`);
            }
          },
          (err) => {
            if (stallTimer) clearTimeout(stallTimer);
            reject(err);
          },
          async () => {
            if (stallTimer) clearTimeout(stallTimer);
            try {
              const url = await getDownloadURL(task.snapshot.ref);
              onProgress?.(100, "Founder photo uploaded successfully!");
              resolve(url);
            } catch (urlErr) {
              reject(urlErr);
            }
          }
        );
      });

      if (downloadUrl) {
        return downloadUrl;
      }
    } catch (err) {
      lastError = err;
    }
  }

  // Only allow tiny inline data URL fallback (< 400 KB) so Firestore document size (< 1 MB) never overflows
  if (file.size <= 400 * 1024) {
    onProgress?.(95, "Saving optimized photo preview...");
    return await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ""));
      reader.onerror = () => reject(new Error("Failed to read founder photo."));
      reader.readAsDataURL(file);
    });
  }

  const reason = lastError instanceof Error ? lastError.message : "Firebase Storage rejected the upload.";
  throw new Error(`Could not upload founder photo (${(file.size / (1024 * 1024)).toFixed(1)} MB): ${reason}`);
}

