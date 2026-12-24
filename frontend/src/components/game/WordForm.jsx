import { useEffect, useRef, useState } from "react";
import { useSocket, useSocketEvent } from "../../context/SocketContext";
import { REJECT_REASON } from "../../lib/labels";
import { prefersReducedMotion } from "../../lib/motion";
import { normalizeWord } from "../../lib/words";
import * as ui from "../../lib/ui";
import { ArrowRightIcon, CheckIcon } from "../icons";

const TYPING_INTERVAL = 100; // game.typing: at most 10 per second (protocol section 6)
const RESEND_MS = 1000; // the same word twice in less than this: Enter was pressed twice
const LATE_MS = 3000; // how long "trop tard" stays on screen

// The word input of a living player. The server decides: this only sends
// game.submit_word and game.typing, and gives hints while typing (is the
// syllable there? was the word already played?).
//   word, onWord: what I am typing, also shown under the bomb
//   turn: useRoom's turn; its key changes with every turn
//   turnsBefore: living players who play before me, 0 when it is my turn
//   status: what happens now, said when there is nothing more important
//   onFocusChange: the input gets or loses the focus (for the phone's keyboard)
export default function WordForm({
  formRef,
  meId,
  word,
  onWord,
  myTurn,
  turn,
  syllable,
  usedWords,
  danger,
  status,
  turnsBefore,
  onFocusChange,
}) {
  const { client } = useSocket();
  const [rejection, setRejection] = useState(null); // my last refused word
  const inputRef = useRef(null);
  const typingTimer = useRef(null);
  const lastTypingSent = useRef(0);
  const lastSubmit = useRef({ word: "", at: 0 });

  // A new turn: the input is emptied and the last refusal no longer applies. If
  // it is mine, the input takes the focus, ready to type.
  useEffect(() => {
    onWord("");
    lastSubmit.current = { word: "", at: 0 };
    // Sent too late, after the explosion: the answer comes with the next
    // player's turn, and must still be read.
    setRejection((last) => (last?.reason === "not_your_turn" && !myTurn ? last : null));
    if (!myTurn) return;
    inputRef.current?.focus();
    // On Android, felt without looking at the screen. Browsers only allow it
    // once the user has touched the page.
    if (navigator.userActivation?.hasBeenActive) navigator.vibrate?.(60);
  }, [myTurn, turn?.key, onWord]);

  // My turn, but the focus is elsewhere (the volume was changed, the rules were
  // open): the first letter typed goes to the input anyway.
  useEffect(() => {
    if (!myTurn) return undefined;
    function onKeyDown({ key, target, ctrlKey, metaKey, altKey }) {
      const letter = key.length === 1 && key !== " " && !ctrlKey && !metaKey && !altKey;
      if (letter && !target.closest("input:not([type=range]), textarea, select, dialog")) inputRef.current.focus();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [myTurn]);

  useEffect(() => {
    if (rejection?.reason !== "not_your_turn") return undefined;
    const timer = setTimeout(() => setRejection(null), LATE_MS);
    return () => clearTimeout(timer);
  }, [rejection]);

  useEffect(() => () => clearTimeout(typingTimer.current), []);

  // My word refused: the input shakes and turns red; accepted: a green flash.
  useSocketEvent("game.word_rejected", ({ player, word: refused, reason }) => {
    if (player !== meId) return;
    setRejection({ word: refused, reason });
    const input = inputRef.current;
    flashInput(input, false);
    // Selected: the next letter replaces it, no need to erase it by hand.
    // Unless the player is already typing something else.
    if (normalizeWord(input.value) === normalizeWord(refused)) input.select();
  });
  useSocketEvent("game.word_accepted", ({ player }) => {
    if (player === meId) flashInput(inputRef.current, true);
  });

  // Sends what I type, at most every TYPING_INTERVAL ms, and always the last value.
  function sendTyping(text) {
    clearTimeout(typingTimer.current);
    const wait = TYPING_INTERVAL - (Date.now() - lastTypingSent.current);
    const send = () => {
      lastTypingSent.current = Date.now();
      client.send("game.typing", { text });
    };
    if (wait <= 0) send();
    else typingTimer.current = setTimeout(send, wait);
  }

  // Outside of my turn the input stays enabled but keeps nothing: a disabled
  // input would lose the focus, and phones would close their keyboard after
  // every turn.
  function onChange(event) {
    if (!myTurn) return;
    const text = event.target.value;
    onWord(text);
    setRejection(null);
    sendTyping(text);
  }

  function onSubmit(event) {
    event.preventDefault();
    const played = word.trim();
    if (!played || !myTurn) return;
    const now = Date.now();
    if (lastSubmit.current.word === played && now - lastSubmit.current.at < RESEND_MS) return;
    lastSubmit.current = { word: played, at: now };
    client.send("game.submit_word", { word: played });
  }

  const typed = normalizeWord(word);
  const found = myTurn && typed.includes(syllable);
  const alreadyUsed = found && usedWords.includes(typed);

  let message = status;
  let tone = myTurn ? (danger ? "text-danger" : "text-fuse") : "text-muted";
  if (rejection) {
    message = `« ${rejection.word} » : ${REJECT_REASON[rejection.reason] ?? "refusé"}`;
    tone = "text-danger";
  } else if (alreadyUsed) {
    message = `« ${word.trim()} » a déjà été joué, trouve autre chose !`;
    tone = "text-fuse";
  }

  let placeholder = "Tape ton mot...";
  if (!myTurn) placeholder = turnsBefore === 1 ? "Prépare-toi..." : "Patience...";

  return (
    <form
      ref={formRef}
      onSubmit={onSubmit}
      className="flex flex-col gap-3 border-t-2 border-line bg-panel px-4 py-4 sm:px-5"
    >
      <div className="flex items-baseline justify-between gap-3 text-sm font-medium">
        <p className={`min-w-0 truncate ${tone}`} aria-live="polite">
          {message}
        </p>
        {!myTurn && (
          <span className={`shrink-0 text-xs ${turnsBefore === 1 ? "text-fuse" : "text-muted"}`}>
            {turnsBefore === 1 ? "Tu es le prochain !" : `Toi dans ${turnsBefore} tours`}
          </span>
        )}
      </div>
      <div className="flex gap-2 sm:gap-3">
        <SyllableHint syllable={syllable} active={myTurn} found={found} alreadyUsed={alreadyUsed} />
        <label htmlFor="word" className="sr-only">
          Ton mot
        </label>
        <input
          id="word"
          ref={inputRef}
          value={word}
          onChange={onChange}
          onFocus={() => onFocusChange(true)}
          onBlur={() => onFocusChange(false)}
          aria-disabled={!myTurn}
          maxLength={40}
          autoComplete="off"
          autoCapitalize="off"
          autoCorrect="off"
          enterKeyHint="send"
          spellCheck={false}
          placeholder={placeholder}
          aria-invalid={Boolean(rejection)}
          className={`${ui.input} min-w-0 text-lg ${myTurn ? "" : "opacity-50"} ${
            alreadyUsed ? "border-fuse!" : found ? "border-success!" : ""
          }`}
        />
        <button type="submit" disabled={!myTurn} className={`${ui.button} shrink-0 max-sm:px-4`}>
          <span className="sr-only sm:not-sr-only">Valider</span>
          <ArrowRightIcon size={20} className="sm:hidden" />
        </button>
      </div>
    </form>
  );
}

// The syllable to place, next to the input: it turns green once it is in the word.
function SyllableHint({ syllable, active, found, alreadyUsed }) {
  let look = "border-line text-lilac";
  if (alreadyUsed) look = "border-fuse bg-fuse/15 text-fuse";
  else if (found) look = "border-success bg-success/15 text-success";
  if (!active) look = "border-line text-line";
  return (
    <span
      aria-hidden="true"
      className={`relative flex min-w-16 shrink-0 items-center justify-center rounded-xl border-2 px-3 font-display text-lg uppercase transition-colors ${look}`}
    >
      {syllable}
      {active && found && !alreadyUsed && (
        <span className="absolute -top-2 -right-2 flex size-5 animate-bump items-center justify-center rounded-full bg-success text-ink-deep motion-reduce:animate-none">
          <CheckIcon size={13} />
        </span>
      )}
    </span>
  );
}

// Feedback on the input after Enter, with the Web Animations API (replays
// every time, without touching React state): a colored ring, and a shake
// when the word is refused (no shake with "reduce motion").
function flashInput(input, accepted) {
  if (!input?.animate) return;
  const color = getComputedStyle(document.documentElement).getPropertyValue(
    accepted ? "--color-success" : "--color-danger",
  );
  input.animate([{ borderColor: color, boxShadow: `0 0 0 3px ${color}` }, {}], { duration: 700, easing: "ease-out" });
  if (!accepted && !prefersReducedMotion()) {
    input.animate(
      [
        { transform: "none" },
        { transform: "translateX(-6px)" },
        { transform: "translateX(6px)" },
        { transform: "translateX(-3px)" },
        { transform: "none" },
      ],
      { duration: 320, easing: "ease-in-out" },
    );
  }
}
