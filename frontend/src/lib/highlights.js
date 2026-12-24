// The highlights of a finished game, from what this tab saw of it.
//
// moves, oldest first (useRoom):
//   { kind: "word", player, word, syllable, ms }   ms: time to answer, or null
//   { kind: "boom", player, syllable }             the bomb exploded

// Words in a row that make a streak: a flame during the game, a line in the result.
export const MIN_STREAK = 3;

// Hyphens do not count.
export const letterCount = (word) => word.replaceAll("-", "").length;

// The move with the highest score; the first one wins a tie.
function best(moves, score) {
  let found = null;
  for (const move of moves) {
    if (!found || score(move) > score(found)) found = move;
  }
  return found;
}

// The longest run of words of one player without an explosion of theirs.
function longestStreak(moves) {
  const running = {};
  let longest = null;
  for (const { kind, player } of moves) {
    running[player] = kind === "word" ? (running[player] ?? 0) + 1 : 0;
    if (running[player] >= MIN_STREAK && running[player] > (longest?.count ?? 0)) {
      longest = { player, count: running[player] };
    }
  }
  return longest;
}

// { longest, fastest, streak, fatal }: each one is null when there is nothing to say.
export function gameHighlights(moves) {
  const words = moves.filter((move) => move.kind === "word");
  return {
    longest: best(words, (move) => letterCount(move.word)),
    fastest: best(
      words.filter((move) => move.ms !== null),
      (move) => -move.ms,
    ),
    streak: longestStreak(moves),
    fatal: moves.filter((move) => move.kind === "boom").at(-1) ?? null,
  };
}
