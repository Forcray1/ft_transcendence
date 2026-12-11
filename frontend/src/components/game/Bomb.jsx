import { useEffect, useRef } from "react";

// One full turn of the fuse: calm, and when the bomb can explode any moment.
const CALM_TURN_MS = 1400;
const ANGRY_TURN_MS = 350;
const SPARK_RADIUS = { calm: 11, angry: 17 };
const SHAKE_FROM = 0.6; // the bomb starts shaking past this tension
const SHAKE_PX = 5; // shake amplitude at tension 1

// Ring color: the usual border color, then the danger red.
const RING_CALM = [0x34, 0x22, 0x5a]; // --color-line
const RING_ANGRY = [0xff, 0x6b, 0x81]; // --color-danger

function mix(from, to, t) {
  return `rgb(${from.map((c, i) => Math.round(c + (to[i] - c) * t)).join(",")})`;
}

function prefersReducedMotion() {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

// The syllable to play, inside a ring with a burning fuse.
// The server hides the turn duration (docs/protocol.md, section 4), so there is
// no countdown. `tension()` returns 0 while the bomb cannot explode yet, then
// grows to 1 as the end of the possible range gets closer: the fuse speeds up,
// the ring turns red and the bomb shakes. Without it the fuse stays calm.
// `small`: the size used outside the game (the demo). `spinning`: false stops the fuse.
export default function Bomb({ syllable, small = false, tension = null, spinning = true }) {
  const bodyRef = useRef(null);
  const fuseRef = useRef(null);
  const ringRef = useRef(null);
  const sparkRef = useRef(null);
  const tensionRef = useRef(tension);
  tensionRef.current = tension;
  const angle = useRef(0); // kept when the fuse stops, so it freezes where it is

  // Drawn on every frame without React re-renders: only a few attributes change.
  useEffect(() => {
    const still = prefersReducedMotion();
    let last = performance.now();
    let frame;
    function draw(now) {
      // The bomb left the page (a new one after an explosion): React removes
      // the elements before it runs this effect's cleanup.
      if (!fuseRef.current) return;
      const t = tensionRef.current ? Math.min(1, Math.max(0, tensionRef.current())) : 0;
      const turnMs = CALM_TURN_MS + (ANGRY_TURN_MS - CALM_TURN_MS) * t;
      if (spinning && !still) angle.current = (angle.current + ((now - last) / turnMs) * 360) % 360;
      last = now;
      fuseRef.current.style.transform = `rotate(${angle.current}deg)`;
      ringRef.current.style.stroke = mix(RING_CALM, RING_ANGRY, t);
      sparkRef.current.setAttribute("r", SPARK_RADIUS.calm + (SPARK_RADIUS.angry - SPARK_RADIUS.calm) * t);
      const shake = still || t < SHAKE_FROM ? 0 : ((t - SHAKE_FROM) / (1 - SHAKE_FROM)) * SHAKE_PX;
      bodyRef.current.style.transform = shake
        ? `translate(${(Math.random() * 2 - 1) * shake}px, ${(Math.random() * 2 - 1) * shake}px)`
        : "";
      frame = requestAnimationFrame(draw);
    }
    frame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frame);
  }, [spinning]);

  return (
    <div
      ref={bodyRef}
      className={`relative flex items-center justify-center ${small ? "size-36" : "size-48 sm:size-60"}`}
    >
      <svg viewBox="0 0 240 240" className="absolute inset-0 size-full" aria-hidden="true">
        <circle ref={ringRef} cx="120" cy="120" r="104" strokeWidth="12" className="fill-ink stroke-line" />
      </svg>

      {/* The arc and its spark turn around the ring. The spark sits at the end of the arc. */}
      <svg ref={fuseRef} viewBox="0 0 240 240" className="absolute inset-0 size-full" aria-hidden="true">
        <circle
          cx="120"
          cy="120"
          r="104"
          fill="none"
          strokeWidth="12"
          strokeLinecap="round"
          strokeDasharray="120 534"
          transform="rotate(-90 120 120)"
          className="stroke-fuse"
        />
        <circle
          ref={sparkRef}
          cx="215"
          cy="78"
          r={SPARK_RADIUS.calm}
          className={`fill-fuse ${spinning ? "animate-fuse-glow motion-reduce:animate-none" : ""}`}
        />
      </svg>

      <p className={`relative font-display uppercase ${small ? "text-4xl" : "text-5xl sm:text-6xl"}`}>
        <span className="sr-only">Syllabe : </span>
        {syllable}
      </p>
    </div>
  );
}
