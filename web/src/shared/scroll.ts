/** cubic-bezier(.2, .8, .2, 1), the app's ease-out, as a function of time. */
export function easeOut(t: number) {
  const b = (u: number, a: number, c: number) => 3 * a * u * (1 - u) ** 2 + 3 * c * u * u * (1 - u) + u ** 3;
  let lo = 0;
  let hi = 1;
  for (let i = 0; i < 24; i++) {
    const mid = (lo + hi) / 2;
    if (b(mid, 0.2, 0.2) < t) lo = mid;
    else hi = mid;
  }
  return b((lo + hi) / 2, 0.8, 1);
}

const running = new WeakMap<HTMLElement, () => void>();

/**
 * Scrolls to `top` on the ease-out curve: it moves at once and slows down into place, like a flick.
 * The native smooth scroll has no curve to choose. Longer ways take a little longer, within bounds.
 * A finger, the wheel or a new call stops it where it is.
 */
export function scrollEase(el: HTMLElement, top: number) {
  running.get(el)?.();
  const from = el.scrollTop;
  const max = () => Math.max(0, el.scrollHeight - el.clientHeight);
  const to = Math.max(0, Math.min(max(), top));
  const dist = to - from;
  if (Math.abs(dist) < 1) return;
  const ms = Math.max(260, Math.min(620, 180 + Math.sqrt(Math.abs(dist)) * 9));
  const t0 = performance.now();
  let raf = 0;
  const stop = () => {
    cancelAnimationFrame(raf);
    el.removeEventListener('wheel', stop);
    el.removeEventListener('touchstart', stop);
    el.removeEventListener('pointerdown', stop);
    if (running.get(el) === stop) running.delete(el);
  };
  const step = (now: number) => {
    const p = Math.min(1, (now - t0) / ms);
    // The end is read every frame: rows that load or grow meanwhile must not leave it short of the bottom.
    el.scrollTop = Math.min(max(), from + dist * easeOut(p));
    if (p < 1) raf = requestAnimationFrame(step);
    else stop();
  };
  el.addEventListener('wheel', stop, { passive: true });
  el.addEventListener('touchstart', stop, { passive: true });
  el.addEventListener('pointerdown', stop);
  running.set(el, stop);
  raf = requestAnimationFrame(step);
}
