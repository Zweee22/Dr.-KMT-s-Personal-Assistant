import "server-only";
import sharp from "sharp";
import { IMAGE_MAX_DIMENSION, IMAGE_MAX_PIXELS, IMAGE_MIME_TYPES, ORIGINAL_IMAGE_BYTES, TRANSPORT_IMAGE_BYTES } from "./companion-image-limits";

export async function validateCompanionImage(bytes: Buffer, mime: string, maxBytes = ORIGINAL_IMAGE_BYTES) {
  if (!bytes.length || bytes.length > maxBytes || !IMAGE_MIME_TYPES.includes(mime)) throw new Error("Invalid image.");
  const signature = mime === "image/jpeg" ? bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255
    : mime === "image/png" ? bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))
      : bytes.subarray(0, 4).toString("ascii") === "RIFF" && bytes.subarray(8, 12).toString("ascii") === "WEBP";
  if (!signature) throw new Error("Invalid image.");
  const image = sharp(bytes, { limitInputPixels: IMAGE_MAX_PIXELS, failOn: "warning" });
  const info = await image.metadata();
  const expected = mime.split("/")[1];
  if (info.format !== expected || !info.width || !info.height || info.width > IMAGE_MAX_DIMENSION
      || info.height > IMAGE_MAX_DIMENSION || info.width * info.height > IMAGE_MAX_PIXELS || (info.pages ?? 1) > 1) throw new Error("Invalid image.");
  // Force decoding too: headers/signatures alone do not establish a valid image.
  await image.stats();
}

/** Phone/tablet display copy as WebP bytes: ≤1024 px, quality 80. `validated` skips a repeat decode. */
export async function createCompanionDisplayWebp(bytes: Buffer, mime: string, options: { validated?: boolean } = {}) {
  if (!options.validated) await validateCompanionImage(bytes, mime);
  return sharp(bytes, { limitInputPixels: IMAGE_MAX_PIXELS, failOn: "warning" })
    .rotate().resize(1024, 1024, { fit: "inside", withoutEnlargement: true }).webp({ quality: 80 }).toBuffer();
}

/** Display copy only. Private originals remain unchanged for authorized vision. */
export async function createCompanionDisplayImage(bytes: Buffer, mime: string, options: { validated?: boolean } = {}) {
  if (!options.validated) await validateCompanionImage(bytes, mime);
  for (const size of [1280, 1024, 768, 512]) {
    const output = await sharp(bytes, { limitInputPixels: IMAGE_MAX_PIXELS, failOn: "warning" })
      .rotate().resize(size, size, { fit: "inside", withoutEnlargement: true }).webp({ quality: 85 }).toBuffer();
    if (output.length <= TRANSPORT_IMAGE_BYTES) return `data:image/webp;base64,${output.toString("base64")}`;
  }
  throw new Error("Image unavailable.");
}
