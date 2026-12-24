// The game's flying bits, drawn on one canvas over the table: the sparks of
// the fuse, the explosion, the burst of an accepted word. Flat shapes only, in
// the colors of the design system. The canvas is only redrawn while something
// is moving.

const TAU = 2 * Math.PI;
const MAX_STEP = 0.05; // seconds: a tab that was hidden does not jump ahead
const MAX_PARTICLES = 400;

const between = (min, max) => min + Math.random() * (max - min);
const pick = (list) => list[Math.floor(Math.random() * list.length)];

// A piece of the bomb: an irregular polygon around (0, 0), of radius ~1.
function shardShape() {
  const corners = 4 + Math.floor(Math.random() * 2);
  return Array.from({ length: corners }, (_, i) => {
    const angle = (i / corners) * TAU + between(-0.35, 0.35);
    const radius = between(0.6, 1.1);
    return [Math.cos(angle) * radius, Math.sin(angle) * radius];
  });
}

export class Particles {
  #canvas;
  #ctx;
  #colors;
  #list = [];
  #frame = 0;
  #last = 0;
  #width = 0;
  #height = 0;
  #ratio = 1;

  constructor(canvas) {
    this.#canvas = canvas;
    this.#ctx = canvas.getContext("2d");
    // Read once per color: they never change while the page is open.
    const style = getComputedStyle(document.documentElement);
    const known = {};
    this.#colors = (names) => names.map((name) => (known[name] ??= style.getPropertyValue(`--color-${name}`).trim()));
  }

  // To call when the table's size changes, in CSS pixels.
  resize(width, height) {
    this.#width = width;
    this.#height = height;
    this.#ratio = Math.min(2, window.devicePixelRatio || 1);
    this.#canvas.width = Math.round(width * this.#ratio);
    this.#canvas.height = Math.round(height * this.#ratio);
  }

  // The bomb explodes at (x, y). `size`: the bomb's size.
  explosion(x, y, size) {
    const [fuse, fg, heart, danger] = this.#colors(["fuse", "fg", "heart", "danger"]);
    const pieces = this.#colors(["ink-deep", "primary-deep", "primary", "line"]);
    const smoke = this.#colors(["raised", "line"]);
    for (let i = 0; i < 10; i++) {
      const angle = Math.random() * TAU;
      const speed = between(20, 130);
      this.#add({
        shape: "circle", x, y, color: pick(smoke), life: between(0.7, 1.2),
        vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed - 40, drag: 1.5,
        size: size * between(0.08, 0.14), grow: size * between(0.12, 0.2),
      });
    }
    this.#add({ shape: "circle", x, y, color: fuse, life: 0.2, size: size * 0.42, grow: size * 2 });
    this.#add({ shape: "circle", x, y, color: fg, life: 0.12, size: size * 0.3, grow: size * 1.6 });
    this.#add({
      shape: "ring", x, y, color: fuse, life: 0.5, size: size * 0.4, grow: size * 2.4, thickness: size * 0.09,
    });
    for (let i = 0; i < 16; i++) {
      const angle = (i / 16) * TAU + between(-0.2, 0.2);
      const speed = between(1.4, 4) * size;
      this.#add({
        shape: "shard", points: shardShape(), x, y, color: pick(pieces), life: between(0.8, 1.3),
        vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed - size * 0.6, gravity: 1100, drag: 1.2,
        size: size * between(0.05, 0.1), spin: between(-12, 12),
      });
    }
    this.#burst(x, y, 26, [fuse, fuse, fg, heart, danger], {
      speed: [size, size * 4.5], size: [3, 7], life: [0.3, 0.8],
    });
  }

  // A few sparks at the end of the burning fuse. `anger`: 0 (calm) to 1.
  spark(x, y, anger = 0) {
    const colors = this.#colors(["fuse", "fuse", "fg"]);
    const count = Math.random() < 0.6 + anger ? 1 + Math.round(anger * 2) : 0;
    this.#burst(x, y, count, colors, { speed: [30, 110 + anger * 160], size: [2, 3.5 + anger * 2], life: [0.2, 0.5] });
  }

  // A word was accepted: a small green burst where it was.
  hit(x, y) {
    this.#burst(x, y, 16, this.#colors(["success", "success", "lilac", "fg"]), {
      speed: [80, 320], size: [3, 6], life: [0.3, 0.6],
    });
  }

  // A life lost: bits of heart around a seat.
  heartbreak(x, y) {
    this.#burst(x, y, 12, this.#colors(["heart", "heart", "danger"]), {
      speed: [60, 220], size: [3, 6], life: [0.4, 0.8],
    });
  }

  stop() {
    cancelAnimationFrame(this.#frame);
    this.#frame = 0;
    this.#list = [];
  }

  // `count` small squares thrown in every direction.
  #burst(x, y, count, colors, { speed, size, life }) {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * TAU;
      const v = between(...speed);
      this.#add({
        shape: "square", x, y, color: pick(colors), life: between(...life),
        vx: Math.cos(angle) * v, vy: Math.sin(angle) * v, gravity: 500, drag: 2,
        size: between(...size), spin: between(-10, 10),
      });
    }
  }

  #add(particle) {
    if (this.#list.length >= MAX_PARTICLES) this.#list.shift();
    const still = { vx: 0, vy: 0, gravity: 0, drag: 0, grow: 0, spin: 0, angle: Math.random() * TAU };
    this.#list.push({ ...still, age: 0, ...particle });
    if (!this.#frame) {
      this.#last = performance.now();
      this.#frame = requestAnimationFrame(this.#draw);
    }
  }

  #draw = (now) => {
    const dt = Math.min(MAX_STEP, Math.max(0, (now - this.#last) / 1000));
    this.#last = now;
    const ctx = this.#ctx;
    ctx.setTransform(this.#ratio, 0, 0, this.#ratio, 0, 0);
    ctx.clearRect(0, 0, this.#width, this.#height);

    this.#list = this.#list.filter((p) => (p.age += dt) < p.life);
    for (const p of this.#list) {
      const slow = Math.exp(-p.drag * dt);
      p.vx *= slow;
      p.vy = p.vy * slow + p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.angle += p.spin * dt;
      p.size += p.grow * dt;
      const left = 1 - p.age / p.life;
      // Solid for most of its life, then gone quickly: flat colors, not a haze.
      ctx.globalAlpha = Math.min(1, left * 2.5);
      ctx.fillStyle = p.color;
      ctx.strokeStyle = p.color;
      ctx.beginPath();
      if (p.shape === "circle") {
        ctx.arc(p.x, p.y, p.size, 0, TAU);
        ctx.fill();
      } else if (p.shape === "ring") {
        ctx.lineWidth = Math.max(0.5, p.thickness * left);
        ctx.arc(p.x, p.y, p.size, 0, TAU);
        ctx.stroke();
      } else {
        const cos = Math.cos(p.angle) * p.size;
        const sin = Math.sin(p.angle) * p.size;
        for (const [px, py] of p.points ?? SQUARE) ctx.lineTo(p.x + px * cos - py * sin, p.y + px * sin + py * cos);
        ctx.closePath();
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
    this.#frame = this.#list.length ? requestAnimationFrame(this.#draw) : 0;
  };
}

const SQUARE = [
  [-0.5, -0.5],
  [0.5, -0.5],
  [0.5, 0.5],
  [-0.5, 0.5],
];
