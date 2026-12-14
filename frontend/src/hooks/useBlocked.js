import { useCallback, useEffect, useState } from "react";
import { blockUser, getBlock, unblockUser } from "../api/blocks";

// Did I block this user, and a way to change it.
//   blocked  null while it loads, then true or false
//   toggle   blocks, or unblocks
// Without a userId nothing is loaded (a hook cannot be called conditionally).
export function useBlocked(userId) {
  const [blocked, setBlocked] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    setBlocked(null);
    setError(null);
    if (!userId) return undefined;
    let cancelled = false;
    getBlock(userId)
      .then((result) => {
        if (!cancelled) setBlocked(result.blocked);
      })
      .catch((e) => {
        if (!cancelled) setError(e.message);
      });
    return () => {
      cancelled = true;
    };
  }, [userId]);

  const toggle = useCallback(async () => {
    if (!userId || blocked === null || busy) return;
    setBusy(true);
    setError(null);
    try {
      if (blocked) await unblockUser(userId);
      else await blockUser(userId);
      setBlocked(!blocked);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }, [userId, blocked, busy]);

  return { blocked, busy, error, toggle };
}
