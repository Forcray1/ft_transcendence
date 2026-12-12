import { useEffect, useState } from "react";
import { acceptRequest, searchUsers, sendRequest } from "../api/friends";
import * as ui from "../lib/ui";
import { CheckIcon, PlusIcon, SearchIcon } from "./icons";
import UserRow from "./UserRow";

// Search users by name and send them a friend request.
// `onChange` is called after each change, so the friend lists reload.
export default function UserSearch({ onChange }) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState([]);
  const [searched, setSearched] = useState(false);
  const [error, setError] = useState(null);
  const [busyId, setBusyId] = useState(null);

  // Search 300 ms after the user stops typing, not at every key.
  useEffect(() => {
    const text = query.trim();
    if (text.length < 2) {
      setResults([]);
      setSearched(false);
      setError(null);
      return undefined;
    }

    let cancelled = false;
    const timer = setTimeout(() => {
      searchUsers(text)
        .then((found) => {
          if (cancelled) return;
          setResults(found);
          setSearched(true);
          setError(null);
        })
        .catch((e) => {
          if (!cancelled) setError(e.message);
        });
    }, 300);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [query]);

  async function act(item, action) {
    setBusyId(item.id);
    setError(null);
    try {
      const result = await action(); // { relationship }
      setResults((list) => list.map((other) => (other.id === item.id ? { ...other, ...result } : other)));
      if (onChange) onChange();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusyId(null);
    }
  }

  return (
    <section className={`${ui.panel} flex flex-col gap-4`}>
      <label htmlFor="user-search" className={ui.h2}>
        Ajouter un ami
      </label>
      <div className="relative">
        <SearchIcon className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-muted" />
        <input
          id="user-search"
          className={`${ui.input} pl-11`}
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Cherche un pseudo"
          maxLength={30}
          autoComplete="off"
          spellCheck={false}
        />
      </div>

      {error && <p role="alert" className={ui.errorText}>{error}</p>}
      {searched && results.length === 0 && (
        <p className="text-muted" aria-live="polite">
          Personne ne s'appelle comme ça.
        </p>
      )}

      {results.length > 0 && (
        <ul className="flex flex-col gap-3">
          {results.map((item) => (
            <UserRow key={item.id} user={item}>
              {item.relationship === "none" && (
                <button
                  type="button"
                  className={ui.buttonSmallPrimary}
                  onClick={() => act(item, () => sendRequest(item.id))}
                  disabled={busyId === item.id}
                >
                  <PlusIcon size={16} />
                  Ajouter
                </button>
              )}
              {item.relationship === "request_sent" && <span className="text-sm text-muted">Demande envoyée</span>}
              {item.relationship === "request_received" && (
                <button
                  type="button"
                  className={ui.buttonSmallPrimary}
                  onClick={() => act(item, () => acceptRequest(item.id))}
                  disabled={busyId === item.id}
                >
                  <CheckIcon size={16} />
                  Accepter
                </button>
              )}
              {item.relationship === "friends" && (
                <span className="rounded-full bg-success/15 px-3 py-1 text-sm font-medium text-success">Ami</span>
              )}
            </UserRow>
          ))}
        </ul>
      )}
    </section>
  );
}
