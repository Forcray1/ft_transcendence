const DEFAULT_AVATAR = "/api/media/defaults/default_avatar.svg";

export default function Avatar({ src, name, size = 64 }) {
  return (
    <img
      src={src || DEFAULT_AVATAR}
      alt={`Avatar of ${name}`}
      width={size}
      height={size}
      style={{ borderRadius: "50%", objectFit: "cover" }}
      onError={(event) => {
        // If the file is missing, fall back once (the check avoids an endless loop).
        if (!event.currentTarget.src.endsWith("default_avatar.svg")) {
          event.currentTarget.src = DEFAULT_AVATAR;
        }
      }}
    />
  );
}
