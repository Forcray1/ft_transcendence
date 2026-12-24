import { useEffect } from "react";
import { APP_NAME } from "../lib/app";

const BLINK_MS = 900;

// The browser tab's title while the page is on screen, then the app's name again.
// urgent: something waits for the user ("À toi !"). If they are on another
// tab, the title then blinks between it and the page's title.
export function useTitle(title, urgent = null) {
  useEffect(() => {
    const usual = `${title} · ${APP_NAME}`;
    document.title = urgent ?? usual;
    if (!urgent) return undefined;
    let shown = true;
    const timer = setInterval(() => {
      shown = !document.hidden || !shown;
      document.title = shown ? urgent : usual;
    }, BLINK_MS);
    return () => clearInterval(timer);
  }, [title, urgent]);

  useEffect(
    () => () => {
      document.title = APP_NAME;
    },
    [],
  );
}
