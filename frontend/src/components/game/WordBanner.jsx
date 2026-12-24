import { REJECT_REASON } from "../../lib/labels";
import { fontToFit } from "../../lib/table";
import SyllableMatch from "./SyllableMatch";

// What the current player is typing, right under the bomb: the same place for
// everybody, whoever plays. Green light when the syllable is in it; the reason
// when the server refuses the word.
// rejection: { word, reason, key } of their last refused word.
// height, maxWidth: in pixels (lib/table.js).
export default function WordBanner({ text, syllable, rejection, height, maxWidth }) {
  const shown = rejection ? rejection.word : text;
  // A long word gets smaller letters instead of being cut.
  const fontSize = fontToFit(shown, maxWidth - 40, height * 0.6);

  return (
    <div className="flex flex-col items-center">
      <p
        // A new key per refusal replays the shake.
        key={rejection?.key ?? "typing"}
        className={`flex min-w-20 items-center justify-center rounded-xl border-2 bg-ink-deep px-3 font-display whitespace-pre uppercase ${
          rejection ? "animate-shake border-danger text-danger motion-reduce:animate-none" : "border-line text-fg"
        }`}
        style={{ fontSize, height }}
      >
        {rejection ? (
          <span className="line-through">{shown}</span>
        ) : (
          <>
            <SyllableMatch text={shown} syllable={syllable} className="bg-fuse text-ink-deep!" />
            <span className="ml-px h-3/5 w-0.5 animate-caret bg-lilac motion-reduce:animate-none" aria-hidden="true" />
          </>
        )}
      </p>
      {rejection && (
        <p className="mt-1 rounded-md bg-ink-deep px-2 py-0.5 text-xs font-medium whitespace-nowrap text-danger">
          {REJECT_REASON[rejection.reason] ?? "mot refusé"}
        </p>
      )}
    </div>
  );
}
