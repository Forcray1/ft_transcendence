import { useSoundSettings } from "../../hooks/useGameSounds";
import { play } from "../../lib/sound";
import * as ui from "../../lib/ui";
import { SoundOffIcon, SoundOnIcon } from "../icons";

// Sound of the game: a button to mute, and the volume next to it. On phones
// only the button: they have volume keys, and the header has little room.
export default function SoundControl() {
  const { muted, volume, setMuted, setVolume } = useSoundSettings();
  const silent = muted || volume === 0;

  function toggle() {
    // Unmuting with the slider at 0 would still be silent.
    if (silent && volume === 0) setVolume(50);
    setMuted(!silent);
  }

  function onVolume(event) {
    const value = Number(event.target.value);
    setVolume(value);
    if (muted && value > 0) setMuted(false);
  }

  return (
    <div className="flex items-center gap-2">
      <button
        type="button"
        onClick={toggle}
        // A toggle: fixed name, its state says whether the sound is on.
        aria-pressed={!silent}
        aria-label="Son"
        title={silent ? "Activer le son" : "Couper le son"}
        className={`${ui.buttonSmall} max-sm:px-2.5 sm:px-3`}
      >
        {silent ? <SoundOffIcon size={18} /> : <SoundOnIcon size={18} />}
      </button>
      <input
        type="range"
        min="0"
        max="100"
        step="5"
        value={muted ? 0 : volume}
        onChange={onVolume}
        // Released: hear the volume that was just chosen.
        onPointerUp={() => play("volume")}
        onKeyUp={() => play("volume")}
        aria-label="Volume"
        title="Volume"
        // slider: styles.css. The part before the thumb is filled with --filled.
        className="slider hidden w-20 md:block"
        style={{ "--filled": `${muted ? 0 : volume}%` }}
      />
    </div>
  );
}
