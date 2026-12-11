import { useState } from "react";

const COLORS = ["bg-primary", "bg-lilac", "bg-fuse", "bg-heart", "bg-success"];
const PIECES = 42;
const START_DELAY = 0.7; // seconds: with the victory card, after the last explosion

// One burst of flat confetti falling over the board, then nothing.
// The parent must be `relative`. Hidden with "reduce motion".
// Every piece starts above the board, at its own height, and the board clips
// them: nothing shows while they wait for their delay, and they enter the
// board one by one like rain, never as a line.
export default function Confetti() {
  // Drawn once: every piece gets its own place, color, speed and spin.
  const [pieces] = useState(() =>
    Array.from({ length: PIECES }, (_, i) => ({
      left: Math.random() * 100,
      above: 16 + Math.random() * 140, // px above the board's top edge
      color: COLORS[i % COLORS.length],
      size: 6 + Math.random() * 6,
      delay: START_DELAY + Math.random() * 0.5,
      duration: 1.6 + Math.random() * 1.2,
      drift: (Math.random() * 2 - 1) * 80,
      spin: (Math.random() * 2 - 1) * 720,
    })),
  );

  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden motion-reduce:hidden" aria-hidden="true">
      {pieces.map((p, i) => (
        <span
          key={i}
          className={`absolute animate-confetti ${p.color}`}
          style={{
            left: `${p.left}%`,
            top: -p.above,
            width: p.size,
            height: p.size * 0.6,
            animationDelay: `${p.delay}s`,
            animationDuration: `${p.duration}s`,
            "--drift": `${p.drift}px`,
            "--spin": `${p.spin}deg`,
          }}
        />
      ))}
    </div>
  );
}
