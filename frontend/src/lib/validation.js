// Keep these values identical to the backend rules (schemas/user.py, config.py).
export const DISPLAY_NAME_RE = /^[A-Za-z0-9_-]{3,30}$/;
export const BIO_MAX = 280;
export const AVATAR_MAX_BYTES = 2 * 1024 * 1024;
export const AVATAR_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"];

// Each validator returns an error message, or null when the value is fine.
export function validateDisplayName(value) {
  if (!DISPLAY_NAME_RE.test(value)) {
    return "3 to 30 characters: letters, digits, _ and - only";
  }
  return null;
}

export function validateBio(value) {
  if (value.length > BIO_MAX) return `Maximum ${BIO_MAX} characters`;
  return null;
}

export function validateAvatarFile(file) {
  if (!AVATAR_TYPES.includes(file.type)) return "Use a JPEG, PNG, WebP or GIF image";
  if (file.size > AVATAR_MAX_BYTES) return "The image must be 2 MB or less";
  return null;
}
