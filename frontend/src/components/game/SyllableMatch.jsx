// One letter without accent, in lowercase: the server compares words this way.
function fold(char) {
  return char.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
}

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

// `text`, with the syllable it contains highlighted (className styles it).
export default function SyllableMatch({ text, syllable, className }) {
  const match = findSyllable(text, syllable);
  if (!match) return text;
  const [start, end] = match;
  return (
    <>
      {text.slice(0, start)}
      <mark className={`rounded-sm text-inherit ${className}`}>{text.slice(start, end)}</mark>
      {text.slice(end)}
    </>
  );
}
