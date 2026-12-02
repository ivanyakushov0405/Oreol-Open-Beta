const presses = new WeakMap<Element, Animation>();
const pointerStarts = new WeakMap<Element, number>();
const NAVIGATION_LEAD_MS = 180;

// Individual scale composes with the header's swipe and entrance transforms.
export function springPress(el: Element, strength = 1) {
  presses.get(el)?.cancel();
  const back = el.matches('.pill-btn.glass');
  const resizeGlass = back && CSS.supports('-moz-appearance', 'none');
  // The smaller circle needs more relative travel to make the spring as visible as the title's.
  const intensity = back ? 1.35 : strength;
  const size = (factor: number) => resizeGlass
    ? { '--back-face-inset': `${22 * (1 - factor)}px` }
    : { scale: String(factor) };
  const press = el.animate(
    [
      { ...size(1), easing: 'cubic-bezier(.22, .65, .35, 1)' },
      { ...size(1 - .07 * intensity), offset: .3, easing: 'ease-in-out' },
      { ...size(1 + .03 * intensity), offset: .65, easing: 'ease-in-out' },
      size(1),
    ],
    { duration: 340 },
  );
  presses.set(el, press);
}

export function springPointerDown(e: { button: number; isPrimary: boolean }, el: Element, strength = 1) {
  if (e.button !== 0 || !e.isPrimary) return;
  pointerStarts.set(el, performance.now());
  springPress(el, strength);
}

export function springNavigate(e: { currentTarget: Element; isTrusted: boolean; detail: number }, navigate: () => void, strength = 1) {
  if (!e.isTrusted) return navigate();
  const el = e.currentTarget;
  const started = e.detail > 0 ? pointerStarts.get(el) : undefined;
  pointerStarts.delete(el);
  if (started === undefined) springPress(el, strength);
  if (el.matches('.pill-btn.glass')) return navigate();
  const wait = started === undefined ? NAVIGATION_LEAD_MS : NAVIGATION_LEAD_MS - (performance.now() - started);
  if (wait <= 0) return navigate();
  const press = presses.get(el);
  // Start the screen transition as the button returns toward its resting size.
  window.setTimeout(() => {
    if (el.isConnected && presses.get(el) === press) navigate();
  }, wait);
}
