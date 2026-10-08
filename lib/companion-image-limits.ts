// Conservative byte limits, including room for multipart and base64/JSON overhead.
export const ORIGINAL_IMAGE_BYTES = 5 * 1024 * 1024;
export const TRANSPORT_IMAGE_BYTES = 2 * 1024 * 1024;
export const IMAGE_PAYLOAD_BYTES = 4_000_000;
export const IMAGE_MAX_PIXELS = 40_000_000;
export const IMAGE_MAX_DIMENSION = 16_384;
export const IMAGE_MIME_TYPES = ["image/jpeg", "image/png", "image/webp"];
