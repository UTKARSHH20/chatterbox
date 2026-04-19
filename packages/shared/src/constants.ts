// ============================================
// Application Constants
// ============================================

export const APP_NAME = "ChatterBox";

/** Max message length in characters */
export const MAX_MESSAGE_LENGTH = 5000;

/** Max file upload size in bytes (10MB) */
export const MAX_FILE_SIZE = 10 * 1024 * 1024;

/** Allowed image MIME types */
export const ALLOWED_IMAGE_TYPES = [
  "image/jpeg",
  "image/png",
  "image/gif",
  "image/webp",
] as const;

/** Allowed file MIME types */
export const ALLOWED_FILE_TYPES = [
  ...ALLOWED_IMAGE_TYPES,
  "application/pdf",
  "text/plain",
  "application/zip",
] as const;

/** Pagination defaults */
export const PAGINATION = {
  DEFAULT_LIMIT: 50,
  MAX_LIMIT: 100,
  DEFAULT_MESSAGE_LIMIT: 30,
} as const;

/** Socket event debounce times (ms) */
export const DEBOUNCE = {
  TYPING: 2000,
  PRESENCE: 5000,
} as const;
