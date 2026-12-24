import { useEffect, useRef } from "react";
import { prefersReducedMotion } from "../../lib/motion";

// The drawing, in a 240 x 240 box: a round body, its neck and a curved fuse.
const BODY = { x: 114, y: 134, r: 88 };
const FUSE_PATH = "M176 56 C184 40 184 22 200 18 S228 26 224 46";
const NECK = { x: 176, y: 56 }; // where the fuse enters the bomb

// Colors of the ring: violet while the bomb cannot explode, then yellow, then
// red. The body beats between its usual color and a dark red.
const RING_CALM = "var(--color-primary-deep)";
const RING_HOT = [[0xff, 0xd2, 0x3f], [0xff, 0x5a, 0x6e]]; // --color-fuse, a strong --color-danger
const BODY_HOT = [[0x0a, 0x06, 0x13], [0x55, 0x12, 0x2c]]; // --color-ink-deep, a dark red

// Once the fuse is burnt out the bomb swells and shakes, faster and faster.
const PULSE_MS = { slow: 760, fast: 210 };
const PULSE_SCALE = { slow: 0.025, fast: 0.07 };
const SHAKE_FROM = 0.45; // shakes past this tension
const SHAKE_PX = 5; // shake amplitude at tension 1

const lerp = (from, to, t) => from + (to - from) * t;
const mix = ([from, to], t) => `rgb(${from.map((c, i) => Math.round(lerp(c, to[i], t))).join(",")})`;

// An 8-branch star of radius 1, for the spark.
const STAR = Array.from({ length: 16 }, (_, i) => {
  const angle = (i / 16) * 2 * Math.PI;
  const radius = i % 2 ? 0.45 : 1;
  return `${(Math.cos(angle) * radius).toFixed(3)},${(Math.sin(angle) * radius).toFixed(3)}`;
}).join(" ");

const CALM = { burn: 0, tension: 0 };

// The bomb with the syllable to play on it.
//
// The server hides the turn duration (docs/protocol.md, section 4): this never
// shows the time left. It shows what the players may know, the room's settings:
//   fuse() -> { burn, tension }, read on every frame
//   burn     0 to 1: the fuse burns down during the minimum duration, when the
//            bomb cannot explode yet
//   tension  0 to 1: the spark is inside, the bomb can explode any moment. It
//            grows until the maximum duration.
// lit: false puts the fuse out (the game is over, the demo has stopped).
// onSpark(element): called about 30 times per second with the spark's element,
// for the flying sparks (GameTable). size: in pixels.
export default function Bomb({ syllable, size, fuse = null, lit = true, onSpark = null }) {
  const bodyRef = useRef(null);
  const ringRef = useRef(null);
  const fillRef = useRef(null);
  const fuseRef = useRef(null);
  const sparkRef = useRef(null);
  const props = useRef({ fuse, onSpark });
  props.current = { fuse, onSpark };

  // Drawn on every frame without React re-renders: only a few attributes change.
  useEffect(() => {
    const still = prefersReducedMotion();
    const length = fuseRef.current.getTotalLength();
    fuseRef.current.style.strokeDasharray = `${length} ${length}`;
    let frame;
    let last = performance.now();
    let pulse = 0; // phase of the pulse, in turns
    let sinceSpark = 0;

    function draw(now) {
      // The bomb left the page (a new one after an explosion): React removes
      // the elements before it runs this effect's cleanup.
      if (!fuseRef.current) return;
      const elapsed = now - last;
      last = now;
      const { burn, tension } = props.current.fuse?.() ?? CALM;
      const hot = burn >= 1;

      // What is left of the fuse, and the spark at its end.
      const left = length * (1 - Math.min(1, burn));
      fuseRef.current.style.strokeDashoffset = `${length - left}`;
      const at = hot ? NECK : fuseRef.current.getPointAtLength(left);
      const flicker = still ? 1 : 0.8 + Math.random() * 0.4;
      const spark = (hot ? lerp(15, 22, tension) : 12) * flicker;
      const turn = still ? 0 : (now / 4) % 360;
      sparkRef.current.setAttribute("transform", `translate(${at.x} ${at.y}) rotate(${turn}) scale(${spark})`);

      ringRef.current.style.stroke = hot ? mix(RING_HOT, tension) : RING_CALM;
      const anger = hot ? lerp(0.5, 1, tension) : 0;
      if (!still) {
        pulse += hot ? elapsed / lerp(PULSE_MS.slow, PULSE_MS.fast, tension) : 0;
        const beat = hot ? Math.max(0, Math.sin(pulse * 2 * Math.PI)) : 0;
        fillRef.current.style.fill = mix(BODY_HOT, anger * lerp(0.3, 1, beat));
        const scale = 1 + beat * lerp(PULSE_SCALE.slow, PULSE_SCALE.fast, tension);
        const shake = tension < SHAKE_FROM ? 0 : ((tension - SHAKE_FROM) / (1 - SHAKE_FROM)) * SHAKE_PX;
        const [x, y] = [Math.random() * 2 - 1, Math.random() * 2 - 1].map((v) => v * shake);
        bodyRef.current.style.transform = `translate(${x}px, ${y}px) scale(${scale})`;
        sinceSpark += elapsed;
        if (sinceSpark > 33) {
          sinceSpark = 0;
          props.current.onSpark?.(sparkRef.current, tension);
        }
      } else {
        fillRef.current.style.fill = mix(BODY_HOT, anger * 0.6);
      }
      frame = requestAnimationFrame(draw);
    }

    if (lit) frame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frame);
  }, [lit]);

  return (
    <div ref={bodyRef} className="relative" style={{ width: size, height: size }}>
      <svg viewBox="0 0 240 240" className="absolute inset-0 size-full overflow-visible" aria-hidden="true">
        {/* The hard shadow of the design system */}
        <circle cx={BODY.x} cy={BODY.y + 9} r={BODY.r + 5} className="fill-ink-deep" />
        <path d={FUSE_PATH} fill="none" strokeWidth="8" strokeLinecap="round" className="stroke-raised" />
        <path ref={fuseRef} d={FUSE_PATH} fill="none" strokeWidth="8" className="stroke-lilac" />
        <rect
          x="-24"
          y="-15"
          width="48"
          height="30"
          rx="8"
          strokeWidth="5"
          transform="translate(171 63) rotate(38)"
          className="fill-line stroke-ink-deep"
        />
        <circle ref={fillRef} cx={BODY.x} cy={BODY.y} r={BODY.r} className="fill-ink-deep" />
        <circle
          ref={ringRef}
          cx={BODY.x}
          cy={BODY.y}
          r={BODY.r}
          fill="none"
          strokeWidth="10"
          className="stroke-primary-deep"
        />
        {/* The shine: flat strokes, no gradient */}
        <path
          d="M49 134 A65 65 0 0 1 82 77"
          fill="none"
          strokeWidth="9"
          strokeLinecap="round"
          className="stroke-line"
        />
        <circle cx="99" cy="71" r="4.5" className="fill-line" />
        {lit && (
          <g ref={sparkRef} transform={`translate(${NECK.x} ${NECK.y}) scale(0)`}>
            <polygon points={STAR} className="fill-fuse" />
            <circle r="0.4" className="fill-fg" />
          </g>
        )}
      </svg>
      <p
        className="absolute font-display leading-none whitespace-nowrap uppercase"
        style={{
          left: `${(BODY.x / 240) * 100}%`,
          top: `${(BODY.y / 240) * 100}%`,
          fontSize: size * 0.235,
          transform: "translate(-50%, -50%)",
        }}
      >
        <span className="sr-only">Syllabe : </span>
        {syllable}
      </p>
    </div>
  );
}
