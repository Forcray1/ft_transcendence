// Room codes: 6 characters from this alphabet, without 0/O and 1/I/L, which are
// easy to confuse (docs/protocol.md, section 3). Codes are case-insensitive.
const ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
const CODE_RE = new RegExp(`^[${ALPHABET}]{6}$`);

export const normalizeRoomCode = (text) => text.trim().toUpperCase();

export const isRoomCode = (text) => CODE_RE.test(normalizeRoomCode(text));

export const roomPath = (roomId) => `/room/${roomId}`;
