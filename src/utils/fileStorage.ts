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
