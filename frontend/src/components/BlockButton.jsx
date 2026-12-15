import { useBlocked } from "../hooks/useBlocked";
import * as ui from "../lib/ui";

// "Bloquer" / "Débloquer". Give it the result of useBlocked (`block`) when the page
// needs to know the state too (the chat page), or just a `userId` (the profile page).
// `className` changes the look of the button (the profile page makes it discreet).
export default function BlockButton({ userId, block, className = ui.buttonSmall }) {
  const own = useBlocked(block ? undefined : userId);
  const { blocked, busy, error, toggle } = block ?? own;

  return (
    <>
      <button
        type="button"
        onClick={toggle}
        disabled={blocked === null || busy}
        className={className}
      >
        {blocked ? "Débloquer" : "Bloquer"}
      </button>
      {error && (
        <p role="alert" className={`${ui.errorText} w-full text-sm`}>
          {error}
        </p>
      )}
    </>
  );
}
