import { SEAT_SIZES, fontToFit } from "../../lib/table";
import { avatarOffset } from "./PlayerSeat";
import SyllableMatch from "./SyllableMatch";

const MAX_FONT = 14;
const MIN_FONT = 10; // a very long word goes a little under the bomb rather than being unreadable
const PADDING = 20; // both sides, borders included

// The word a player just played, at their seat for a moment. Under the avatar,
// or over it with the smallest seats: nothing fits below them.
// It starts from the seat's outer side and takes the room beside the bomb.
// seat: { x, y }; layout: the table's (lib/table.js).
export default function PlayedWord({ word, syllable, seat, layout }) {
  const { w, avatar } = SEAT_SIZES[layout.size];
  const { center, bomb } = layout;
  const small = layout.size === "xs";

  const side = (seat.x - center.x) / center.x; // -1: left edge of the table, 1: right edge
  let place = { left: seat.x, shift: "-translate-x-1/2", room: center.x };
  if (side < -0.4) place = { left: seat.x - w / 2, shift: "", room: center.x - bomb / 2 - (seat.x - w / 2) };
  if (side > 0.4) place = { left: seat.x + w / 2, shift: "-translate-x-full", room: seat.x + w / 2 - center.x - bomb / 2 };

  const middle = seat.y + avatarOffset(layout.size); // of the avatar
  return (
    <span
      aria-hidden="true"
      className={`pointer-events-none absolute animate-played rounded-lg border-2 border-success bg-ink-deep px-2 py-0.5 font-display whitespace-nowrap text-success uppercase opacity-0 motion-reduce:animate-glimpse ${place.shift} ${
        small ? "-translate-y-1/2" : ""
      }`}
      style={{
        left: place.left,
        top: small ? middle : middle + avatar / 2 + 4,
        fontSize: Math.max(MIN_FONT, fontToFit(word, place.room - PADDING, MAX_FONT)),
      }}
    >
      <SyllableMatch text={word} syllable={syllable} className="bg-success/25" />
    </span>
  );
}
