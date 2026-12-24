// Geometry of the game table: where the seats go around the bomb, and how big
// everything is. Pure functions: the same players on the same screen always
// give the same table, with 2 or 16 players, on a phone or a wide screen.
//
// Coordinates are pixels from the table's top-left corner, y going down.

// Seat sizes, from the most comfortable to the smallest. w and h: the box kept
// free for the seat; avatar: its picture; banner: height of the word being
// typed, under the bomb; bomb: the smallest bomb this size is used with (below
// that, smaller seats give the bomb more room instead).
export const SEAT_SIZES = {
  lg: { w: 112, h: 112, avatar: 56, banner: 40, bomb: 190 },
  md: { w: 84, h: 88, avatar: 44, banner: 36, bomb: 126 },
  sm: { w: 58, h: 68, avatar: 34, banner: 32, bomb: 104 },
  xs: { w: 36, h: 36, avatar: 30, banner: 26, bomb: 84 }, // the avatar only, with its lives
};

const MARGIN = 10; // between a seat and the table's edge
const BOMB_MARGIN = 12; // between the bomb and the nearest seat, 6 once it has moved
const BANNER_AT = 0.93; // middle of the word banner, in bomb sizes from the bomb's top
const BANNER_HALF = 70; // half the width of a usual word
const BOMB_MAX = 232;
const BOMB_MIN = 64;
const MAX_OFFSET = 110; // how far the bomb moves toward the current player
const WIDE = 1.25; // width / height from which two players sit face to face

// The seats follow a rounded rectangle rather than an ellipse: its sides are
// longer, so more seats fit. 2 would be an ellipse, more is squarer.
const SQUARENESS = 3.4;
const SAMPLES = 360;

const LETTER = 0.8; // average width of a Bungee capital, in font sizes

const power = (value) => Math.sign(value) * Math.abs(value) ** (2 / SQUARENESS);

// The line the seats are on, clockwise from the top: its points, and the
// distance walked at each point.
function outline(rx, ry) {
  const points = [];
  let length = 0;
  for (let i = 0; i <= SAMPLES; i++) {
    const angle = (i / SAMPLES) * 2 * Math.PI - Math.PI / 2;
    const x = rx * power(Math.cos(angle));
    const y = ry * power(Math.sin(angle));
    if (i > 0) length += Math.hypot(x - points[i - 1].x, y - points[i - 1].y);
    points.push({ x, y, at: length });
  }
  return { points, length };
}

// The point of the line at `share` (0 to 1) of its length. Seats at regular
// shares are at regular distances, which regular angles would not give.
function pointAt({ points, length }, share) {
  const at = (((share % 1) + 1) % 1) * length;
  let i = 1;
  while (points[i].at < at) i++;
  const [a, b] = [points[i - 1], points[i]];
  const t = b.at === a.at ? 0 : (at - a.at) / (b.at - a.at);
  return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
}

const overlap = (a, b, size) => Math.abs(a.x - b.x) < size.w + 2 && Math.abs(a.y - b.y) < size.h + 2;

// From the bomb's center, moved by (x, y), to the nearest point of a seat's box.
const distanceTo = (seat, size, x = 0, y = 0) =>
  Math.hypot(Math.max(0, Math.abs(seat.x - x) - size.w / 2), Math.max(0, Math.abs(seat.y - y) - size.h / 2));

// How far below the bomb's center the word banner goes.
const bannerReach = (bomb, size) => (BANNER_AT - 0.5) * bomb + size.banner / 2;

// Does the bomb, moved by (x, y), leave `margin` pixels between it (and its
// word banner) and every seat?
function isClear(seats, size, bomb, margin, x = 0, y = 0) {
  const reach = bannerReach(bomb, size) + margin;
  return seats.every((seat) => {
    if (distanceTo(seat, size, x, y) < bomb / 2 + margin) return false;
    const underBanner = Math.abs(seat.x - x) < size.w / 2 + BANNER_HALF;
    return !(underBanner && seat.y > y && seat.y - size.h / 2 < y + reach);
  });
}

// The biggest bomb that fits in the middle of the seats.
function biggestBomb(seats, size, height) {
  const highest = Math.min(BOMB_MAX, height - 2 * MARGIN);
  for (let bomb = highest; bomb > BOMB_MIN; bomb -= 2) {
    if (isClear(seats, size, bomb, BOMB_MARGIN)) return bomb;
  }
  return BOMB_MIN;
}

// How much the bomb moves toward `seat`: as far as it can (up to MAX_OFFSET)
// without touching this seat or its neighbors.
function offsetToward(seat, seats, size, bomb) {
  const distance = Math.hypot(seat.x, seat.y) || 1;
  for (let move = MAX_OFFSET; move > 0; move -= 2) {
    const [x, y] = [(seat.x / distance) * move, (seat.y / distance) * move];
    if (isClear(seats, size, bomb, BOMB_MARGIN / 2, x, y)) return { x, y };
  }
  return { x: 0, y: 0 };
}

// The whole table for `count` players on a `width` x `height` area.
//   first: index of the player who sits at the bottom, near the word input (me),
//          or -1 for a spectator: the first player is then at the top.
// Returns:
//   size    "lg", "md", "sm" or "xs"; seat: its entry of SEAT_SIZES
//   bomb    the bomb's size; center: the middle of the table
//   banner  { top, height } of the word being typed, from the top of the bomb
//   seats   [{ x, y, offset: { x, y } }]: the seat's center, and how much the
//           bomb moves toward it when it is this player's turn
//   line, shares   the line the seats are on, and each seat's place on it (linePath)
export function tableLayout({ width, height, count, first = -1 }) {
  let layout = null;
  for (const [name, size] of Object.entries(SEAT_SIZES)) {
    const line = outline(width / 2 - size.w / 2 - MARGIN, height / 2 - size.h / 2 - MARGIN);
    // Two players on a wide table: face to face, left and right.
    const faceToFace = count === 2 && width > height * WIDE;
    const start = first < 0 ? (faceToFace ? 0.75 : 0) : (faceToFace ? 0.75 : 0.5) - first / count;
    const shares = Array.from({ length: count }, (_, i) => start + i / count);
    const seats = shares.map((share) => pointAt(line, share));

    const bomb = biggestBomb(seats, size, height);
    const crowded = seats.some((seat, i) => seats.slice(i + 1).some((other) => overlap(seat, other, size)));
    layout = { size: name, seat: size, bomb, line, shares, seats };
    if (!crowded && bomb >= size.bomb) break;
    // Too tight: try smaller seats. The last size is kept whatever happens.
  }

  const { seat: size, bomb, line, shares, seats } = layout;
  const center = { x: width / 2, y: height / 2 };
  return {
    size: layout.size,
    seat: size,
    bomb,
    banner: { top: BANNER_AT * bomb - size.banner / 2, height: size.banner },
    center,
    line,
    shares,
    seats: seats.map((seat) => ({
      x: center.x + seat.x,
      y: center.y + seat.y,
      offset: offsetToward(seat, seats, size, bomb),
    })),
  };
}

// Font size for `word` (Bungee capitals) to fit in `width` pixels, `highest` at most.
export const fontToFit = (word, width, highest) => Math.min(highest, width / (LETTER * Math.max(1, word.length)));

// SVG path along the line, between two shares of it (clockwise).
// dy: moved down by this much, so the path goes through the avatars.
export function linePath({ line, center }, from, to, dy = 0) {
  const steps = Math.max(2, Math.ceil((to - from) * 120));
  const points = Array.from({ length: steps + 1 }, (_, i) => pointAt(line, from + ((to - from) * i) / steps));
  return points
    .map((p, i) => `${i ? "L" : "M"}${(center.x + p.x).toFixed(1)} ${(center.y + p.y + dy).toFixed(1)}`)
    .join("");
}
