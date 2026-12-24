// Small stroke icons. They take the text color (currentColor), so a parent's
// text-* class colors them. Decorative by default: hidden from screen readers.

function Icon({ size = 18, className = "", children }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
    >
      {children}
    </svg>
  );
}

const HEART_PATH =
  "M12 21s-7.5-4.6-9.6-9.2C.9 8.4 3 4.5 6.8 4.5c2.1 0 3.6 1.1 4.2 2.4h2c.6-1.3 2.1-2.4 4.2-2.4 3.8 0 5.9 3.9 4.4 7.3C19.5 16.4 12 21 12 21z";

// A life: full (filled) or lost (outline only).
export function Heart({ full = true, size = 16 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <path
        d={HEART_PATH}
        className={full ? "fill-heart" : "fill-none stroke-line"}
        strokeWidth={full ? 0 : 2.5}
      />
    </svg>
  );
}

export const UsersIcon = (props) => (
  <Icon {...props}>
    <circle cx="9" cy="8" r="3.5" />
    <path d="M2.5 20c.8-3.5 3.4-5.5 6.5-5.5s5.7 2 6.5 5.5" />
    <path d="M16 4.5a3.5 3.5 0 0 1 0 7M18 14.8c2 .7 3.2 2.5 3.5 5.2" />
  </Icon>
);

export const EyeIcon = (props) => (
  <Icon {...props}>
    <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z" />
    <circle cx="12" cy="12" r="3" />
  </Icon>
);

export const LinkIcon = (props) => (
  <Icon {...props}>
    <path d="M10 14a5 5 0 0 0 7.1 0l3-3a5 5 0 0 0-7.1-7.1l-1.2 1.2" />
    <path d="M14 10a5 5 0 0 0-7.1 0l-3 3a5 5 0 0 0 7.1 7.1l1.2-1.2" />
  </Icon>
);

export const PlusIcon = (props) => (
  <Icon {...props}>
    <path d="M12 5v14M5 12h14" />
  </Icon>
);

export const SearchIcon = (props) => (
  <Icon {...props}>
    <circle cx="11" cy="11" r="6.5" />
    <path d="M20 20l-4.2-4.2" />
  </Icon>
);

export const CheckIcon = (props) => (
  <Icon {...props}>
    <path d="M5 12.5l4.5 4.5L19 7.5" />
  </Icon>
);

export const ArrowRightIcon = (props) => (
  <Icon {...props}>
    <path d="M5 12h14M13 6l6 6-6 6" />
  </Icon>
);

export const DoorIcon = (props) => (
  <Icon {...props}>
    <path d="M14 4h4a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-4" />
    <path d="M10 8l-4 4 4 4M6 12h10" />
  </Icon>
);

export const SoundOnIcon = (props) => (
  <Icon {...props}>
    <path d="M4 9h4l5-4v14l-5-4H4z" />
    <path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12" />
  </Icon>
);

export const SoundOffIcon = (props) => (
  <Icon {...props}>
    <path d="M4 9h4l5-4v14l-5-4H4z" />
    <path d="M17 9.5l5 5M22 9.5l-5 5" />
  </Icon>
);

// The chat (module #12): a speech bubble, and the cross that closes a notification.
export const ChatIcon = (props) => (
  <Icon {...props}>
    <path d="M4 5h16a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1h-9l-5 4v-4H4a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1z" />
  </Icon>
);

export const CloseIcon = (props) => (
  <Icon {...props}>
    <path d="M6 6l12 12M18 6L6 18" />
  </Icon>
);

// Achievements and the leaderboard (module #10).
export const TrophyIcon = (props) => (
  <Icon {...props}>
    <path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0V4z" />
    <path d="M7 6H4v1a3 3 0 0 0 3 3M17 6h3v1a3 3 0 0 1-3 3" />
  </Icon>
);

export const LockIcon = (props) => (
  <Icon {...props}>
    <rect x="5" y="11" width="14" height="10" rx="2" />
    <path d="M8 11V7a4 4 0 0 1 8 0v4" />
  </Icon>
);

// The rules of the game.
export const HelpIcon = (props) => (
  <Icon {...props}>
    <circle cx="12" cy="12" r="9" />
    <path d="M9.4 9.3a2.7 2.7 0 1 1 3.9 2.6c-.9.5-1.3 1-1.3 1.9M12 17h.01" />
  </Icon>
);

// Play again with the same people.
export const ReplayIcon = (props) => (
  <Icon {...props}>
    <path d="M4 12a8 8 0 1 0 2.6-5.9" />
    <path d="M4 4v5h5" />
  </Icon>
);

// The highlights of a game: the quickest answer, the longest word, the last bomb.
export const BoltIcon = (props) => (
  <Icon {...props}>
    <path d="M13 3L5 13.5h6L10 21l8.5-11H12z" />
  </Icon>
);

export const RulerIcon = (props) => (
  <Icon {...props}>
    <rect x="2.5" y="8" width="19" height="8" rx="1.5" />
    <path d="M7 8v3M11 8v4M15 8v3M19 8v2" />
  </Icon>
);

export const BombIcon = (props) => (
  <Icon {...props}>
    <circle cx="10.5" cy="14" r="7" />
    <path d="M15.5 9l2-2M17 6.5c.4-2 2.6-2.6 4-1.5" />
  </Icon>
);

// Several words in a row without an explosion. Filled, like the hearts.
export function FlameIcon({ size = 16, className = "" }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className={className}>
      <path d="M12.5 2c.6 3.4-1 5-2.6 6.8C8.2 10.7 6 12.7 6 16a6 6 0 0 0 12 0c0-2.3-1-4.1-2.2-5.6-.3 1.2-.9 2-1.9 2.4.8-3.9-.2-8.1-1.4-10.8z" />
    </svg>
  );
}

// The winner.
export function CrownIcon({ size = 24, className = "" }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className={className}>
      <path d="M3 7.5l4.6 3.7L12 4l4.4 7.2L21 7.5 19.3 17H4.7z" />
      <rect x="4.7" y="18.3" width="14.6" height="2.5" rx="1" />
    </svg>
  );
}

// The app's mark: a syllable ring with its fuse spark.
export function LogoMark({ size = 28 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
      <circle cx="16" cy="16" r="12" fill="none" strokeWidth="4" className="stroke-primary" />
      <path d="M16 4a12 12 0 0 1 11 7.2" fill="none" strokeWidth="4" strokeLinecap="round" className="stroke-fuse" />
      <circle cx="27" cy="11" r="3" className="fill-fuse" />
    </svg>
  );
}
