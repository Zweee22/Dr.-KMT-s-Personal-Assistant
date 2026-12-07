// The one public address of Production. Links handed out in Production (companion pairing link + QR)
// always use it, whichever Vercel alias served the caregiver page.
export const PRODUCTION_ORIGIN = "https://slow-tech.net";
// The old Vercel address; next.config.ts redirects it to PRODUCTION_ORIGIN.
export const LEGACY_PRODUCTION_HOST = "dr-kmt-s-personal-assistant.vercel.app";
