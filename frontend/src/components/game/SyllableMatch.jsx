import { findSyllable } from "../../lib/words";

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
