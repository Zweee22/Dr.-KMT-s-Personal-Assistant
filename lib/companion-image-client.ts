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
