// Words, compared the way the server does (backend/app/game/dictionary.py):
// no accents, no capitals, ligatures spelled out. "Cœur" and "coeur" are the
// same word. Only used to give hints: the server alone accepts or refuses.

const LIGATURES = { œ: "oe", æ: "ae", ß: "ss" };

function fold(text) {
  return text
    .toLowerCase()
    .replace(/[œæß]/g, (letter) => LIGATURES[letter])
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

export const normalizeWord = (text) => fold(text.trim());

// Where `syllable` is in `text`, ignoring accents and case: [start, end) in
// `text`, or null. "Camión" contains "ION" at [3, 6).
export function findSyllable(text, syllable) {
  const target = syllable ? fold(syllable) : "";
  if (!text || !target) return null;
  let folded = "";
  const source = []; // index in `text` of each letter of `folded`
  for (let i = 0; i < text.length; i++) {
    const letters = fold(text[i]);
    folded += letters;
    for (let k = 0; k < letters.length; k++) source.push(i);
  }
  const at = folded.indexOf(target);
  if (at < 0) return null;
  return [source[at], source[at + target.length - 1] + 1];
}
