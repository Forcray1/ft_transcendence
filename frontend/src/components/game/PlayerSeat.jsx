import Avatar from "../Avatar";
import { Heart } from "../icons";

// One player around the table.
// member: from room.state.members; player: from game.players (lives, alive).
// isWinner: the game is over and this player won.
export default function PlayerSeat({ member, player, maxLives, isCurrent, isWinner = false, isMe, typing }) {
  const out = !player.alive;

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
      ) : (
        <div className="flex gap-0.5" role="img" aria-label={`${player.lives} vie${player.lives > 1 ? "s" : ""} restante${player.lives > 1 ? "s" : ""}`}>
          {Array.from({ length: maxLives }, (_, i) => (
            <Heart key={i} full={i < player.lives} size={14} />
          ))}
        </div>
      )}

      {/* What the current player is typing, live (game.typing) */}
      {isCurrent && (
        <span className="h-7 max-w-full truncate font-display text-lg uppercase text-fuse">
          {typing}
          <span className="animate-pulse text-muted motion-reduce:animate-none">_</span>
        </span>
      )}
    </div>
  );
}
