import { useState } from "react";
import { MIN_STREAK } from "../../lib/highlights";
import { SEAT_SIZES } from "../../lib/table";
import Avatar from "../Avatar";
import { FlameIcon, Heart } from "../icons";

const MAX_HEARTS = 5; // more lives than this: one heart and the number

// Look of each seat size (lib/table.js gives the pixels).
const LOOK = {
  lg: { ring: "ring-4 ring-offset-4", name: "text-sm", heart: 14, gap: "gap-1.5 pt-1.5" },
  md: { ring: "ring-4 ring-offset-3", name: "text-xs", heart: 12, gap: "gap-1 pt-1.5" },
  sm: { ring: "ring-3 ring-offset-2", name: "text-[11px] leading-3.5", heart: 10, gap: "gap-0.5 pt-1" },
  xs: { ring: "ring-2 ring-offset-1", heart: 10, gap: "pt-0.5" },
};

// From the seat's center to its avatar's center, for what is drawn around it.
export function avatarOffset(size) {
  const { h, avatar } = SEAT_SIZES[size];
  const top = { lg: 6, md: 6, sm: 4, xs: 2 }[size];
  return top + avatar / 2 - h / 2;
}

// One player around the table.
// member: from room.state.members (memberOf); player: from game.players (lives, alive).
// size: "lg", "md", "sm" or "xs" (lib/table.js).
// isWinner: the game is over and this player won. streak: words in a row.
// blast: { player, key }, the last explosion.
export default function PlayerSeat({
  member,
  player,
  maxLives,
  size,
  isCurrent,
  isNext,
  isWinner = false,
  isMe,
  streak = 0,
  blast,
}) {
  const out = !player.alive;
  const look = LOOK[size];
  const { w, h, avatar } = SEAT_SIZES[size];

  // A lost life: the heart that just emptied bursts. Compared with the lives
  // of the previous render (React's "store the previous prop in state").
  const [prevLives, setPrevLives] = useState(player.lives);
  const [lost, setLost] = useState(null); // { index, key }
  if (player.lives !== prevLives) {
    setPrevLives(player.lives);
    if (player.lives < prevLives) setLost({ index: player.lives, key: (lost?.key ?? 0) + 1 });
  }

  let ring = "";
  if (isCurrent || isWinner) ring = `${look.ring} ring-fuse ring-offset-panel`;
  else if (isMe) ring = "ring-2 ring-primary ring-offset-2 ring-offset-panel";
  else if (isNext) ring = "ring-2 ring-line ring-offset-2 ring-offset-panel";

  // One tag at a time under the avatar, the most important first.
  let tag = null;
  if (member.left) tag = "parti";
  else if (!member.connected) tag = "hors ligne";

  const hit = blast?.player === player.id; // the last explosion was theirs
  const lives = `${player.lives} vie${player.lives > 1 ? "s" : ""} restante${player.lives > 1 ? "s" : ""}`;

  return (
    <div className={`flex flex-col items-center text-center ${look.gap}`} style={{ width: w, height: h }}>
      <div className={`relative ${isCurrent ? "animate-turn motion-reduce:animate-none" : ""}`}>
        {/* A new key per explosion replays the hit on the avatar */}
        <div key={hit ? blast.key : "calm"} className={hit ? "animate-hit motion-reduce:animate-none" : ""}>
          <Avatar
            src={member.avatar_url}
            name={member.display_name}
            size={avatar}
            className={`transition-shadow ${out ? "opacity-40 grayscale" : ""} ${ring}`}
          />
        </div>

        {out && (
          <span
            className={`absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 -rotate-12 animate-stamp rounded-md border-2 border-danger bg-ink-deep px-1 font-display leading-tight text-danger motion-reduce:animate-none ${
              size === "lg" ? "text-sm" : size === "md" ? "text-xs" : "text-[9px]"
            }`}
          >
            KO
          </span>
        )}
        {tag && size !== "xs" && (
          <span className="absolute -bottom-1.5 left-1/2 -translate-x-1/2 rounded-full bg-raised px-1.5 text-[10px] font-medium whitespace-nowrap text-muted ring-2 ring-panel">
            {tag}
          </span>
        )}
        {streak >= MIN_STREAK && !out && !isWinner && size !== "xs" && (
          <span
            key={streak}
            title={`${streak} mots d'affilée`}
            className="absolute -top-1 -right-3 flex animate-bump items-center rounded-full bg-fuse px-1 text-[11px] leading-4 font-bold text-ink-deep tabular-nums ring-2 ring-panel motion-reduce:animate-none"
          >
            <FlameIcon size={11} />
            {streak}
          </span>
        )}
        {size === "xs" && !out && (
          <span className="absolute -right-1.5 -bottom-1 flex h-3.5 min-w-3.5 items-center justify-center rounded-full bg-heart px-0.5 text-[10px] leading-none font-bold text-ink-deep tabular-nums">
            {player.lives}
          </span>
        )}
      </div>

      {size === "xs" ? (
        <span className="sr-only">{`${member.display_name}, ${out ? "éliminé" : lives}`}</span>
      ) : (
        <>
          <span
            className={`flex max-w-full shrink-0 gap-1 font-medium ${look.name} ${
              out ? "text-muted line-through" : ""
            }`}
          >
            <span className="truncate">{member.display_name}</span>
            {isMe && size === "lg" && <span className="text-muted">(toi)</span>}
          </span>
          {out ? (
            <span className="sr-only">éliminé</span>
          ) : (
            <Lives
              lives={player.lives}
              max={maxLives}
              lost={lost}
              size={look.heart}
              label={lives}
              last={player.lives === 1 && maxLives > 1}
            />
          )}
        </>
      )}
    </div>
  );
}

// Every heart of the player, or one heart and the number when there are many.
// lost: { index, key } of the heart that just emptied; last: only one life left.
function Lives({ lives, max, lost, size, label, last }) {
  const beat = last ? "animate-heartbeat motion-reduce:animate-none" : "";
  if (max > MAX_HEARTS || size < 12) {
    return (
      <span
        className="flex items-center gap-1 text-xs leading-none text-muted tabular-nums"
        role="img"
        aria-label={label}
      >
        <span className={`relative ${beat}`}>
          <Heart full={lives > 0} size={size} />
          {lost && <LostHeart key={lost.key} size={size} />}
        </span>
        {lives}
      </span>
    );
  }
  return (
    <span className="flex gap-0.5" role="img" aria-label={label}>
      {Array.from({ length: max }, (_, i) => (
        <span key={i} className={`relative ${i === 0 ? beat : ""}`}>
          <Heart full={i < lives} size={size} />
          {lost?.index === i && <LostHeart key={lost.key} size={size} />}
        </span>
      ))}
    </span>
  );
}

function LostHeart({ size }) {
  return (
    <span className="absolute inset-0 animate-heart-pop motion-reduce:hidden">
      <Heart full size={size} />
    </span>
  );
}
