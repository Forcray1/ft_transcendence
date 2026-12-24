import { useState } from "react";
import * as ui from "../../lib/ui";
import { HelpIcon } from "../icons";
import Modal from "../Modal";
import Rules from "./Rules";

// Opens the rules in a window. settings: those of the room, or null in the lobby.
// label: shown next to the icon; without it, the icon alone.
export default function RulesButton({ settings = null, label = null }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Règles du jeu"
        title="Règles du jeu"
        className={`${ui.buttonSmall} ${label ? "" : "max-sm:px-2.5 sm:px-3"}`}
      >
        <HelpIcon size={18} />
        {label}
      </button>
      {open && (
        <Modal title="Règles du jeu" onClose={() => setOpen(false)}>
          <Rules settings={settings} />
        </Modal>
      )}
    </>
  );
}
