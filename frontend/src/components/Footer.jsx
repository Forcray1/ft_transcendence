import { Link } from "react-router-dom";

// Links shown at the bottom of every page, logged in or not.
// When the Terms of Service page exists, add: { to: "/terms", label: "Conditions d'utilisation" }
const LINKS = [{ to: "/privacy", label: "Politique de confidentialité" }];

export default function Footer() {
  return (
    <footer className="flex justify-center gap-6 border-t-2 border-line p-5 text-sm text-muted">
      {LINKS.map((link) => (
        <Link key={link.to} to={link.to} className="hover:text-fg">
          {link.label}
        </Link>
      ))}
    </footer>
  );
}