import { DIFFICULTY_LABEL } from "../../lib/labels";
import { CheckIcon, Heart } from "../icons";

// Settings of the next game (module #7). The host changes them between games
// (room.settings); everyone else sees them. Limits: docs/protocol.md, Settings.
const LIVES = { min: 1, max: 10 };
const TURN_SECONDS = [3, 5, 8, 10, 12, 15, 20, 25, 30, 45, 60, 90, 120];

// Ready-made games: every setting at once. "Classique" is the server's default.
const PRESETS = [
  {
    name: "Rapide",
    description: "Une seule vie, ça va vite",
    settings: { lives: 1, min_turn_seconds: 5, max_turn_seconds: 10, difficulty: "medium" },
  },
  {
    name: "Classique",
    description: "Équilibré, pour commencer",
    settings: { lives: 2, min_turn_seconds: 10, max_turn_seconds: 20, difficulty: "medium" },
  },
  {
    name: "Survie",
    description: "5 vies, syllabes rares",
    settings: { lives: 5, min_turn_seconds: 5, max_turn_seconds: 15, difficulty: "hard" },
  },
];

const matches = (preset, settings) =>
  Object.entries(preset.settings).every(([key, value]) => settings[key] === value);

const selectClass =
  "rounded-lg border-2 border-line bg-ink-deep px-2 py-1.5 text-sm text-fg focus:border-primary focus:outline-none";

export default function RoomSettings({ room, editable, onChange }) {
  const { settings, visibility } = room;

  return (
    <section className="rounded-3xl border-2 border-line bg-panel p-5">
      <h2 className="mb-4 flex items-baseline justify-between gap-3">
        <span className="font-display text-sm tracking-widest text-muted">Réglages</span>
        {!editable && <span className="text-sm font-medium text-lilac">{presetName(settings)}</span>}
      </h2>
      {editable && <Presets settings={settings} onChange={onChange} />}
      <dl className="flex flex-col gap-4 text-sm">
        <Row label="Vies">
          {editable ? (
            <div className="flex items-center gap-2">
              <StepButton
                label="Une vie de moins"
                disabled={settings.lives <= LIVES.min}
                onClick={() => onChange({ lives: settings.lives - 1 })}
              >
                −
              </StepButton>
              <span className="flex w-10 items-center justify-center gap-1 tabular-nums">
                <Heart size={12} />
                {settings.lives}
              </span>
              <StepButton
                label="Une vie de plus"
                disabled={settings.lives >= LIVES.max}
                onClick={() => onChange({ lives: settings.lives + 1 })}
              >
                +
              </StepButton>
            </div>
          ) : (
            <span className="flex items-center gap-1 tabular-nums">
              <Heart size={12} />
              {settings.lives}
            </span>
          )}
        </Row>

        <Row label="Durée d'un tour">
          {editable ? (
            <div className="flex items-center gap-2">
              <label htmlFor="min-turn" className="sr-only">
                Minimum (secondes)
              </label>
              <select
                id="min-turn"
                value={settings.min_turn_seconds}
                onChange={(e) => onChange({ min_turn_seconds: Number(e.target.value) })}
                className={selectClass}
              >
                {secondsOptions(settings.min_turn_seconds)
                  .filter((s) => s <= settings.max_turn_seconds)
                  .map((s) => (
                    <option key={s} value={s}>
                      {s} s
                    </option>
                  ))}
              </select>
              <span className="text-muted">à</span>
              <label htmlFor="max-turn" className="sr-only">
                Maximum (secondes)
              </label>
              <select
                id="max-turn"
                value={settings.max_turn_seconds}
                onChange={(e) => onChange({ max_turn_seconds: Number(e.target.value) })}
                className={selectClass}
              >
                {secondsOptions(settings.max_turn_seconds)
                  .filter((s) => s >= settings.min_turn_seconds)
                  .map((s) => (
                    <option key={s} value={s}>
                      {s} s
                    </option>
                  ))}
              </select>
            </div>
          ) : (
            <span className="tabular-nums">
              {settings.min_turn_seconds} à {settings.max_turn_seconds} s
            </span>
          )}
        </Row>

        <Row label="Difficulté">
          {editable ? (
            <Segmented
              label="Difficulté"
              value={settings.difficulty}
              options={Object.entries(DIFFICULTY_LABEL)}
              onChange={(difficulty) => onChange({ difficulty })}
            />
          ) : (
            <span>{DIFFICULTY_LABEL[settings.difficulty]}</span>
          )}
        </Row>

        <Row label="Visibilité">
          {editable ? (
            <Segmented
              label="Visibilité"
              value={visibility}
              options={[
                ["public", "Publique"],
                ["private", "Privée"],
              ]}
              onChange={(value) => onChange({ visibility: value })}
            />
          ) : (
            <span>{visibility === "public" ? "Publique" : "Privée"}</span>
          )}
        </Row>
      </dl>
      {editable && visibility === "private" && (
        <p className="mt-4 text-xs text-muted">Une room privée n'apparaît pas dans la liste : partage son lien.</p>
      )}
    </section>
  );
}

const presetName = (settings) => PRESETS.find((preset) => matches(preset, settings))?.name ?? "Personnalisé";

// One click for a whole kind of game. The rows below change one setting at a time.
function Presets({ settings, onChange }) {
  return (
    <div
      className="mb-5 flex flex-col gap-2 border-b-2 border-line pb-5"
      role="group"
      aria-label="Parties prêtes à jouer"
    >
      {PRESETS.map((preset) => {
        const active = matches(preset, settings);
        return (
          <button
            key={preset.name}
            type="button"
            onClick={() => onChange(preset.settings)}
            aria-pressed={active}
            className={`flex items-center gap-3 rounded-xl border-2 px-3 py-2 text-left transition ${
              active ? "border-primary bg-primary/15" : "border-line bg-ink-deep hover:border-primary"
            }`}
          >
            <span className="min-w-0 flex-1">
              <span className={`block font-display text-sm ${active ? "text-lilac" : ""}`}>{preset.name}</span>
              <span className="block text-xs text-muted">{preset.description}</span>
            </span>
            {active && <CheckIcon size={18} className="shrink-0 text-lilac" />}
          </button>
        );
      })}
    </div>
  );
}

// The usual values, plus the current one if the server has another.
function secondsOptions(current) {
  return [...new Set([...TURN_SECONDS, current])].sort((a, b) => a - b);
}

function Row({ label, children }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <dt className="text-muted">{label}</dt>
      <dd>{children}</dd>
    </div>
  );
}

function StepButton({ label, disabled, onClick, children }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      className="flex size-8 items-center justify-center rounded-lg border-2 border-line bg-ink-deep text-base hover:border-primary disabled:opacity-40"
    >
      {children}
    </button>
  );
}

function Segmented({ label, value, options, onChange }) {
  return (
    <div className="flex rounded-lg border-2 border-line bg-ink-deep p-0.5" role="group" aria-label={label}>
      {options.map(([key, text]) => (
        <button
          key={key}
          type="button"
          onClick={() => onChange(key)}
          aria-pressed={value === key}
          className={`rounded-md px-2.5 py-1 text-xs font-medium transition ${
            value === key ? "bg-primary text-white" : "text-muted hover:text-fg"
          }`}
        >
          {text}
        </button>
      ))}
    </div>
  );
}
