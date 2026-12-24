import { useEffect, useId, useRef } from "react";
import { CloseIcon } from "./icons";

// A window over the page. The browser's own <dialog> keeps the keyboard focus
// inside, closes with Escape and gives the focus back to the button that
// opened it. A click outside closes it too.
export default function Modal({ title, onClose, children }) {
  const dialogRef = useRef(null);
  const pressedOutside = useRef(false);
  const titleId = useId();

  useEffect(() => {
    // Already open when React's development mode runs effects twice.
    if (!dialogRef.current.open) dialogRef.current.showModal();
  }, []);

  const close = () => dialogRef.current.close(); // then the "close" event calls onClose

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      onClose={onClose}
      // The content fills the dialog: a click on the dialog itself is on its
      // backdrop. It must also start there: selecting text may end outside.
      onPointerDown={(event) => (pressedOutside.current = event.target === dialogRef.current)}
      onClick={(event) => pressedOutside.current && event.target === dialogRef.current && close()}
      className="m-auto max-h-[85dvh] w-[min(32rem,calc(100vw-2rem))] animate-rise overflow-y-auto overscroll-contain rounded-3xl border-2 border-line bg-panel text-fg shadow-[0_8px_0_var(--color-ink-deep)] backdrop:bg-ink-deep/80 motion-reduce:animate-none"
    >
      <div className="flex flex-col gap-5 p-6 sm:p-7">
        <header className="flex items-start justify-between gap-4">
          <h2 id={titleId} className="font-display text-2xl text-balance">
            {title}
          </h2>
          <button
            type="button"
            onClick={close}
            className="-m-2 flex size-10 shrink-0 items-center justify-center rounded-lg text-muted transition hover:bg-raised hover:text-fg"
            aria-label="Fermer"
          >
            <CloseIcon size={20} />
          </button>
        </header>
        {children}
      </div>
    </dialog>
  );
}
