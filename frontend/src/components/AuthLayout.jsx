import { APP_NAME } from "../lib/app";
import DemoRound from "./game/DemoRound";
import { LogoMark } from "./icons";

// Login and register pages: the game on the left (wide screens only), the
// form on the right. On a phone, only the logo above the form.
export default function AuthLayout({ children }) {
  return (
    <div className="grid items-center gap-10 lg:min-h-[70vh] lg:grid-cols-[minmax(0,1fr)_28rem] lg:gap-16">
      <div className="flex flex-col gap-10">
        <p className="flex items-center justify-center gap-3 lg:justify-start">
          <LogoMark size={36} />
          <span className="font-display text-2xl">{APP_NAME}</span>
        </p>
        <div className="hidden flex-col gap-10 lg:flex">
          <div>
            <p className="font-display text-5xl leading-[1.05] text-balance">
              Une syllabe. Un mot. <span className="text-fuse">Vite.</span>
            </p>
            <p className="mt-5 max-w-md text-lg leading-relaxed text-muted">
              Le jeu de mots multijoueur : jusqu'à 16 joueurs, une mèche qui brûle, et le dernier en vie gagne.
            </p>
          </div>
          <DemoRound />
        </div>
      </div>
      <div className="mx-auto w-full max-w-md">{children}</div>
    </div>
  );
}
