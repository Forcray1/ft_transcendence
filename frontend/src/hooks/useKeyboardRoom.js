import { useEffect, useState } from "react";

const KEYBOARD_MIN = 120; // px: a smaller change is the browser's address bar
const TABLE_MIN = 200;

// On a phone, the on-screen keyboard covers half of the page. While it is open
// for the word input, this gives the height left for the table, so the bomb and
// the input are visible together. null: no keyboard, the usual height.
//   active: the word input has the focus; formRef: what stays under the table.
export function useKeyboardRoom(active, formRef) {
  const [height, setHeight] = useState(null);

  useEffect(() => {
    // visualViewport: the part of the page that is really visible. It is the
    // only one that shrinks on every phone when the keyboard opens.
    const view = window.visualViewport;
    if (!view || !window.matchMedia("(pointer: coarse)").matches) return undefined;
    let { width } = view;
    // The keyboard may already be open (for the chat): the window is not reduced by it.
    let tallest = Math.max(view.height, window.innerHeight);

    function update() {
      if (view.width !== width) [width, tallest] = [view.width, view.height]; // the phone was turned
      tallest = Math.max(tallest, view.height);
      const open = active && tallest - view.height > KEYBOARD_MIN;
      setHeight(open ? Math.max(TABLE_MIN, view.height - (formRef.current?.offsetHeight ?? 0)) : null);
    }
    update();
    view.addEventListener("resize", update);
    return () => view.removeEventListener("resize", update);
  }, [active, formRef]);

  return active ? height : null;
}
