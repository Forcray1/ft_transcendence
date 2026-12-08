// The syllable to play, inside a ring with a burning fuse.
// The fuse only loops: the turn duration is hidden by the server, so there is
// no countdown on purpose (docs/protocol.md, section 4).
export default function Bomb({ syllable }) {
  return (
    <div className="relative flex size-48 items-center justify-center sm:size-60">
      <svg viewBox="0 0 240 240" className="absolute inset-0 size-full" aria-hidden="true">
        <circle cx="120" cy="120" r="104" strokeWidth="12" className="fill-ink stroke-line" />
      </svg>

      {/* The arc and its spark turn around the ring. The spark sits at the end of the arc. */}
      <svg
        viewBox="0 0 240 240"
        className="absolute inset-0 size-full animate-fuse-spin motion-reduce:animate-none"
        aria-hidden="true"
      >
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
        <circle cx="215" cy="78" r="11" className="animate-fuse-glow fill-fuse motion-reduce:animate-none" />
      </svg>

      <p className="relative font-display text-5xl uppercase sm:text-6xl">
        <span className="sr-only">Syllabe : </span>
        {syllable}
      </p>
    </div>
  );
}
