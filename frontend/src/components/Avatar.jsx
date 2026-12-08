const DEFAULT_AVATAR = "/api/media/defaults/default_avatar.svg";

// `className` adds classes from the parent, for example "mx-auto" to center it.
export default function Avatar({ src, name, size = 64, className = "" }) {
  return (
    <img
      src={src || DEFAULT_AVATAR}
      alt={`Avatar de ${name}`}
      width={size}
      height={size}
      className={`shrink-0 rounded-full object-cover ${className}`}
      onError={(event) => {
        // If the file is missing, fall back once (the check avoids an endless loop).
        if (!event.currentTarget.src.endsWith("default_avatar.svg")) {
          event.currentTarget.src = DEFAULT_AVATAR;
        }
      }}
    />
  );
}
