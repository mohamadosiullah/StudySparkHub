import { getLocalDocument } from "./fileStorage";

/**
 * Converts a base64 data URI to a Blob
 */
export function dataUriToBlob(dataURI: string): Blob {
  try {
    const parts = dataURI.split(",");
    const byteString = atob(parts[1] || "");
    const mimeString = parts[0].split(":")[1].split(";")[0];
    const ab = new ArrayBuffer(byteString.length);
    const ia = new Uint8Array(ab);
    for (let i = 0; i < byteString.length; i++) {
      ia[i] = byteString.charCodeAt(i);
    }
    return new Blob([ab], { type: mimeString });
  } catch (err) {
    console.error("Error converting Data URI to Blob:", err);
    return new Blob([], { type: "application/pdf" });
  }
}

/**
 * Converts a File object to a base64 Data URI
 */
export function fileToDataUri(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = (error) => reject(error);
    reader.readAsDataURL(file);
  });
}

/**
 * Direct file downloader that handles HTTPS URLs, Blobs, Data URIs, and Local DB identifiers
 */
export async function downloadNoteDocument(fileUrl: string, fileName?: string, defaultTitle?: string) {
  if (!fileUrl) {
    console.warn("No file URL provided for download.");
    return;
  }

  const cleanFileName = (fileName || `${defaultTitle || "StudySpark_Note"}.pdf`)
    .replace(/[^\w\s.-]/gi, "_")
    .trim();

  // If it's a Local IndexedDB identifier
  if (fileUrl.startsWith("local-db://")) {
    try {
      const blob = await getLocalDocument(fileUrl);
      if (blob) {
        const blobUrl = window.URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = blobUrl;
        link.download = cleanFileName;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        setTimeout(() => window.URL.revokeObjectURL(blobUrl), 1000);
        return;
      }
    } catch (e) {
      console.warn("Could not retrieve local-db blob for download:", e);
    }
  }

  // If it's a Data URI or Blob URL
  if (fileUrl.startsWith("data:") || fileUrl.startsWith("blob:")) {
    const link = document.createElement("a");
    link.href = fileUrl;
    link.download = cleanFileName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    return;
  }

  // If it's a standard HTTP/HTTPS link
  try {
    const response = await fetch(fileUrl, { mode: "cors" });
    if (response.ok) {
      const blob = await response.blob();
      const blobUrl = window.URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = blobUrl;
      link.download = cleanFileName;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      setTimeout(() => window.URL.revokeObjectURL(blobUrl), 1000);
      return;
    }
  } catch (e) {
    console.warn("Direct blob download failed, falling back to window trigger:", e);
  }

  // Fallback trigger
  const link = document.createElement("a");
  link.href = fileUrl;
  link.target = "_blank";
  link.rel = "noopener noreferrer";
  link.download = cleanFileName;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}
