import { Link } from "react-router-dom";

// Links shown at the bottom of every page, logged in or not.
// When the Terms of Service page exists, add: { to: "/terms", label: "Terms of Service" }
const LINKS = [{ to: "/privacy", label: "Privacy Policy" }];

export default function Footer() {
  return (
    <footer className="footer">
      {LINKS.map((link) => (
        <Link key={link.to} to={link.to}>
          {link.label}
        </Link>
      ))}
    </footer>
  );
}