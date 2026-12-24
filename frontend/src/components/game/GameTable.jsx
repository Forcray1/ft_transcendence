import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useSocketEvent } from "../../context/SocketContext";
import { prefersReducedMotion } from "../../lib/motion";
import { Particles } from "../../lib/particles";
import { linePath, tableLayout } from "../../lib/table";
import Bomb from "./Bomb";
import PlayedWord from "./PlayedWord";
import PlayerSeat, { avatarOffset } from "./PlayerSeat";
import WordBanner from "./WordBanner";

// The table: the players around it, the bomb thrown from one to the next, and
// the explosions. Only a drawing of what useRoom says: it sends nothing.
//
// The seats turn clockwise in the order of play. Mine is always at the bottom,
// next to the word input; a spectator sees the first player at the top.
//   fuse: how far the fuse and the danger are, for the Bomb
//   text, rejection: what the current player is typing, or their refused word
//   height: in pixels, or null for the usual one (as much as the screen allows)
//   children: drawn in the middle when the game is over
export default function GameTable({
  game,
  turn,
  fuse,
  text,
  rejection,
  settings,
  memberOf,
  meId,
  streaks,
  lastWords,
  blast,
  notice,
  height,
  children,
}) {
  const tableRef = useRef(null);
  const canvasRef = useRef(null);
  const bombRef = useRef(null); // the bomb's place, which slides from player to player
  const tossRef = useRef(null); // inside it: jumps when it is thrown
  const particles = useRef(null); // null with "reduce motion"
  const [area, setArea] = useState(null); // { width, height } of the table, once measured

  useLayoutEffect(() => {
    const table = tableRef.current;
    const measure = () => setArea({ width: table.clientWidth, height: table.clientHeight });
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(table);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (prefersReducedMotion()) return undefined;
    particles.current = new Particles(canvasRef.current);
    return () => {
      particles.current.stop();
      particles.current = null;
    };
  }, []);
  useEffect(() => {
    if (area) particles.current?.resize(area.width, area.height);
  }, [area]);

  const count = game.players.length;
  const myIndex = game.players.findIndex((p) => p.id === meId);
  const layout = useMemo(
    () => (area?.width ? tableLayout({ ...area, count, first: myIndex }) : null),
    [area, count, myIndex],
  );

  const over = game.finished === true;
  const currentIndex = over ? -1 : game.players.findIndex((p) => p.id === game.current_player);
  const nextIndex = nextAlive(game.players, currentIndex);
  // Between the explosion and the next turn, there is no bomb.
  const exploded = Boolean(blast && turn && blast.key > turn.key);

  // The bomb is thrown to the next player: a jump while it slides there.
  useEffect(() => {
    if (!turn || prefersReducedMotion()) return;
    tossRef.current?.animate(
      [
        { transform: "none" },
        { transform: "scale(1.12) rotate(-7deg)", offset: 0.4 },
        { transform: "scale(0.96)", offset: 0.8 },
        { transform: "none" },
      ],
      { duration: 420, easing: "ease-out" },
    );
  }, [turn]);

  // Center of an element, in the table's coordinates.
  function placeOf(element) {
    const box = element.getBoundingClientRect();
    const table = tableRef.current.getBoundingClientRect();
    return { x: box.left - table.left + box.width / 2, y: box.top - table.top + box.height / 2 };
  }

  // These run before React draws the next turn: the bomb is still where it was.
  useSocketEvent("game.explosion", ({ player }) => {
    if (!particles.current || !bombRef.current || !layout) return;
    const { x, y } = placeOf(bombRef.current);
    particles.current.explosion(x, y, layout.bomb);
    const seat = layout.seats[game.players.findIndex((p) => p.id === player)];
    if (seat) particles.current.heartbreak(seat.x, seat.y + avatarOffset(layout.size));
    shake(tableRef.current);
  });
  useSocketEvent("game.word_accepted", () => {
    if (!particles.current || !bombRef.current || !layout) return;
    const { x, y } = placeOf(bombRef.current);
    particles.current.hit(x, y + layout.bomb / 2);
  });

  const rim = layout && avatarOffset(layout.size);
  const offset = layout?.seats[currentIndex]?.offset ?? { x: 0, y: 0 };

  return (
    <div
      ref={tableRef}
      // The usual height: what is left of the window under the header and above
      // the word input, so that the whole game is visible without scrolling.
      className="relative h-[clamp(20rem,calc(100dvh-22.5rem),35rem)] overflow-hidden"
      style={height ? { height } : undefined}
    >
      {layout && (
        <>
          <svg className="absolute inset-0 size-full" aria-hidden="true">
            <path d={linePath(layout, 0, 1, rim + 9)} className="fill-ink-deep" />
            <path
              d={linePath(layout, 0, 1, rim)}
              strokeWidth="4"
              strokeLinejoin="round"
              className={`fill-ink transition-colors ${game.players.filter((p) => p.alive).length === 2 && count > 2 && !over ? "stroke-fuse/40" : "stroke-line"}`}
            />
            {/* The order of play: from the current player to the next one */}
            {nextIndex >= 0 && (
              <path
                d={linePath(
                  layout,
                  layout.shares[currentIndex],
                  layout.shares[nextIndex] + (nextIndex < currentIndex ? 1 : 0),
                  rim,
                )}
                fill="none"
                strokeWidth="4"
                strokeLinecap="round"
                strokeDasharray="1 13"
                className="animate-march stroke-lilac motion-reduce:animate-none"
              />
            )}
          </svg>

          {!over && currentIndex >= 0 && (
            <div
              key={turn?.bomb ?? 0}
              ref={bombRef}
              className={`absolute z-10 transition-transform duration-[420ms] ease-[cubic-bezier(0.3,1.2,0.5,1)] motion-reduce:transition-none ${exploded ? "invisible" : ""}`}
              style={{
                left: layout.center.x - layout.bomb / 2,
                top: layout.center.y - layout.bomb / 2,
                transform: `translate(${offset.x}px, ${offset.y}px)`,
              }}
            >
              <div ref={tossRef}>
                <div className={turn?.bomb ? "animate-drop motion-reduce:animate-none" : ""}>
                  <Bomb
                    syllable={game.syllable}
                    size={layout.bomb}
                    fuse={fuse}
                    onSpark={(element, tension) => {
                      if (!particles.current) return;
                      const { x, y } = placeOf(element);
                      particles.current.spark(x, y, tension);
                    }}
                  />
                </div>
              </div>
              <div className="absolute left-1/2 -translate-x-1/2" style={{ top: layout.banner.top }}>
                <WordBanner
                  text={text}
                  syllable={game.syllable}
                  rejection={rejection}
                  height={layout.banner.height}
                  maxWidth={area.width - 2 * Math.abs(offset.x) - 16}
                />
              </div>
            </div>
          )}

          <ul aria-label="Joueurs autour de la table">
            {game.players.map((player, index) => {
              const { x, y } = layout.seats[index];
              return (
                <li
                  key={player.id}
                  className="absolute -translate-x-1/2 -translate-y-1/2 transition-[left,top] duration-300 motion-reduce:transition-none"
                  style={{ left: x, top: y }}
                >
                  <PlayerSeat
                    member={memberOf(player.id)}
                    player={player}
                    maxLives={settings.lives}
                    size={layout.size}
                    isCurrent={index === currentIndex}
                    isNext={index === nextIndex}
                    isWinner={over && player.id === game.winner}
                    isMe={player.id === meId}
                    streak={streaks[player.id]}
                    blast={blast}
                  />
                </li>
              );
            })}
          </ul>

          {/* Over every seat but under the bomb: never on the next syllable */}
          {game.players.map((player, index) => {
            const played = lastWords[player.id];
            if (!played) return null;
            return (
              <PlayedWord
                key={played.key} // a new one per word replays its animation
                word={played.word}
                syllable={played.syllable}
                seat={layout.seats[index]}
                layout={layout}
              />
            );
          })}
        </>
      )}

      {/* Over the seats but under the bomb (z-10): the debris of an explosion
          never hides the next syllable. */}
      <canvas
        ref={canvasRef}
        className="pointer-events-none absolute inset-0 z-5 size-full motion-reduce:hidden"
        aria-hidden="true"
      />
      {notice && !over && <Notice key={notice.key} notice={notice} game={game} memberOf={memberOf} meId={meId} />}
      {over && children}
    </div>
  );
}

// Index of the next living player after `index`, in the order of play, or -1.
function nextAlive(players, index) {
  if (index < 0) return -1;
  for (let step = 1; step < players.length; step++) {
    const next = (index + step) % players.length;
    if (players[next].alive) return next;
  }
  return -1;
}

// The whole table jolts when the bomb explodes.
function shake(table) {
  table.animate(
    [
      { transform: "none" },
      { transform: "translate(-9px, 5px)" },
      { transform: "translate(8px, -6px)" },
      { transform: "translate(-5px, -3px)" },
      { transform: "translate(3px, 2px)" },
      { transform: "none" },
    ],
    { duration: 380, easing: "ease-out" },
  );
}

// A ribbon across the top of the table, for a moment: a player is out, or only
// two are left. It never covers the syllable, the next player is already playing.
function Notice({ notice, game, memberOf, meId }) {
  const nameOf = (id) => (id === meId ? "toi" : memberOf(id).display_name);
  const alive = game.players.filter((p) => p.alive);
  const duel = notice.kind === "duel" && alive.length === 2;
  return (
    <p
      role="status"
      className={`pointer-events-none absolute inset-x-0 top-3 z-30 flex animate-ribbon items-center justify-center gap-3 border-y-2 px-4 py-2 text-center font-display text-lg opacity-0 motion-reduce:animate-glimpse sm:text-xl ${
        duel ? "border-fuse bg-fuse text-ink-deep" : "border-line bg-raised text-fg"
      }`}
    >
      {duel
        ? `Duel final\u00a0: ${nameOf(alive[0].id)} contre ${nameOf(alive[1].id)}`
        : `${notice.player === meId ? "Tu es" : `${memberOf(notice.player).display_name} est`} K.-O.\u00a0!`}
    </p>
  );
}
