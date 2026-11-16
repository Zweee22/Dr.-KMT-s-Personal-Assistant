import { IMAGE_MAX_DIMENSION, IMAGE_MAX_PIXELS, IMAGE_MIME_TYPES, ORIGINAL_IMAGE_BYTES, TRANSPORT_IMAGE_BYTES } from "./companion-image-limits";

/** Browser-native decoding applies EXIF orientation; canvas exports oriented pixels. */
export async function prepareCompanionChatImage(file: File): Promise<File> {
  if (!file.size || file.size > ORIGINAL_IMAGE_BYTES || !IMAGE_MIME_TYPES.includes(file.type.toLowerCase())) throw new Error("Use a JPEG, PNG or WebP image up to 5 MB.");
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    const { naturalWidth: width, naturalHeight: height } = image;
    if (!width || !height || width > IMAGE_MAX_DIMENSION || height > IMAGE_MAX_DIMENSION || width * height > IMAGE_MAX_PIXELS) throw new Error("Image dimensions are too large.");
    if (file.size <= TRANSPORT_IMAGE_BYTES) return file;
    const canvas = document.createElement("canvas");
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Could not prepare image.");
    for (const edge of [2560, 2048, 1536, 1024, 768, 512]) {
      const scale = Math.min(1, edge / Math.max(width, height));
      canvas.width = Math.max(1, Math.round(width * scale));
      canvas.height = Math.max(1, Math.round(height * scale));
      context.drawImage(image, 0, 0, canvas.width, canvas.height);
      // WebP preserves transparency. Older browsers may fall back to PNG;
      // always check actual output size and MIME, never assume compression.
      for (const quality of [0.9, 0.8, 0.65]) {
        const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, "image/webp", quality));
        if (blob && blob.size > 0 && blob.size <= TRANSPORT_IMAGE_BYTES && IMAGE_MIME_TYPES.includes(blob.type)) {
          return new File([blob], "chat-image", { type: blob.type });
        }
      }
    }
    throw new Error("Could not prepare image.");
  } finally { URL.revokeObjectURL(url); }
}

const UPLOAD_EDGE = 2048;
const UPLOAD_TARGET_BYTES = 1_500_000;
/**
 * Caregiver reference-photo uploads: phone photos are often 3–5 MB and 4000+ px. Shrink in the
 * browser to at most 2048 px (WebP) before upload, so storage, parent lessons and chat all load a
 * smaller original. Small photos are uploaded unchanged; any failure falls back to the original.
 */
export async function prepareReferencePhotoUpload(file: File): Promise<File> {
  if (!IMAGE_MIME_TYPES.includes(file.type.toLowerCase())) return file;
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    const { naturalWidth: width, naturalHeight: height } = image;
    if (!width || !height) return file;
    if (Math.max(width, height) <= UPLOAD_EDGE && file.size <= UPLOAD_TARGET_BYTES) return file;
    const scale = Math.min(1, UPLOAD_EDGE / Math.max(width, height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(width * scale));
    canvas.height = Math.max(1, Math.round(height * scale));
    const context = canvas.getContext("2d");
    if (!context) return file;
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    for (const quality of [0.85, 0.75]) {
      const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, "image/webp", quality));
      if (blob && blob.size > 0 && blob.size < file.size && IMAGE_MIME_TYPES.includes(blob.type)) {
        return new File([blob], file.name.replace(/\.[^.]+$/, "") + (blob.type === "image/webp" ? ".webp" : ".png"), { type: blob.type });
      }
    }
    return file;
  } catch {
    return file;
  } finally { URL.revokeObjectURL(url); }
}
