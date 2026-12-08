// Keep these values identical to the backend rules (schemas/user.py, config.py).
export const DISPLAY_NAME_RE = /^[A-Za-z0-9_-]{3,30}$/;
export const BIO_MAX = 280;
export const AVATAR_MAX_BYTES = 2 * 1024 * 1024;
export const AVATAR_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"];

// Each validator returns an error message, or null when the value is fine.
export function validateDisplayName(value) {
  if (!DISPLAY_NAME_RE.test(value)) {
    return "3 à 30 caractères : lettres, chiffres, _ et - uniquement";
  }
  return null;
}

export function validateBio(value) {
  if (value.length > BIO_MAX) return `${BIO_MAX} caractères maximum`;
  return null;
}

export function validateAvatarFile(file) {
  if (!AVATAR_TYPES.includes(file.type)) return "Utilise une image JPEG, PNG, WebP ou GIF";
  if (file.size > AVATAR_MAX_BYTES) return "L'image doit faire 2 Mo maximum";
  return null;
}
