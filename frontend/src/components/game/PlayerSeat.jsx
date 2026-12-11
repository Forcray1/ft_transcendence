import { useState } from "react";
import { REJECT_REASON } from "../../lib/labels";
import Avatar from "../Avatar";
import { Heart } from "../icons";
import SyllableMatch from "./SyllableMatch";

// One player around the table.
// member: from room.state.members; player: from game.players (lives, alive).
// isWinner: the game is over and this player won. syllable: highlighted in
// what the current player types. rejection: { reason, key } of their last
// refused word, shown under the seat for everyone.
export default function PlayerSeat({
  member,
  player,
  maxLives,
  isCurrent,
  isWinner = false,
  isMe,
  typing,
  syllable,
  rejection,
}) {
  const out = !player.alive;

  // A lost life: the heart that just emptied bursts. Compared with the lives
  // of the previous render (React's "store the previous prop in state").
  const [prevLives, setPrevLives] = useState(player.lives);
  const [lost, setLost] = useState(null); // { index, key }
  if (player.lives !== prevLives) {
    setPrevLives(player.lives);
    if (player.lives < prevLives) setLost({ index: player.lives, key: (lost?.key ?? 0) + 1 });
  }

  let ring = "";
  if (isCurrent || isWinner) ring = "ring-4 ring-fuse ring-offset-4 ring-offset-panel";
  else if (isMe) ring = "ring-2 ring-primary ring-offset-2 ring-offset-panel";

  return (
    <div className={`flex w-20 flex-col items-center gap-1.5 text-center sm:w-28 ${out ? "opacity-40" : ""}`}>
      <div className="relative">
        <Avatar
          src={member.avatar_url}
          name={member.display_name}
          size={56}
          className={`size-11 sm:size-14 ${ring}`}
        />
        {!member.connected && (
          <span className="absolute -right-2 -bottom-1 rounded-full bg-raised px-1.5 text-[10px] font-medium text-muted ring-2 ring-panel">
            hors ligne
          </span>
        )}
      </div>

      <span className={`max-w-full truncate text-sm font-medium ${out ? "line-through" : ""}`}>
        {member.display_name}
        {isMe && <span className="text-muted"> (toi)</span>}
      </span>

      {isWinner && <span className="text-xs font-medium tracking-widest text-fuse uppercase">Vainqueur</span>}
      {out ? (
        <span className="text-xs text-muted">éliminé</span>
      ) : isCurrent && rejection ? (
        // A refused word: the reason takes the hearts' place for a moment (same
        // height, so the seat never moves). A new key per refusal replays the
        // shake; one line, wider than the seat if needed, centered under it.
        <span
          key={rejection.key}
          className="h-3.5 animate-shake text-xs leading-3.5 font-medium whitespace-nowrap text-danger motion-reduce:animate-none"
        >
          {REJECT_REASON[rejection.reason] ?? "mot refusé"}
        </span>
      ) : (
        <div className="flex gap-0.5" role="img" aria-label={`${player.lives} vie${player.lives > 1 ? "s" : ""} restante${player.lives > 1 ? "s" : ""}`}>
          {Array.from({ length: maxLives }, (_, i) => (
            <span key={i} className="relative">
              <Heart full={i < player.lives} size={14} />
              {lost?.index === i && (
                <span key={lost.key} className="absolute inset-0 animate-heart-pop motion-reduce:hidden">
                  <Heart full size={14} />
                </span>
              )}
            </span>
          ))}
        </div>
      )}

      {/* What the current player is typing, live (game.typing) */}
      {isCurrent && (
        <span className="h-7 max-w-full truncate font-display text-lg uppercase text-fuse">
          <SyllableMatch text={typing} syllable={syllable} className="bg-fuse/25" />
          <span className="animate-pulse text-muted motion-reduce:animate-none">_</span>
        </span>
      )}

    </div>
  );
}
