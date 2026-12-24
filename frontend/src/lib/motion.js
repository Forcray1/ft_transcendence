// The system setting "reduce motion": the game then keeps its information
// (colors, texts, the fuse) and drops what shakes, flies or flashes.
export function prefersReducedMotion() {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}
