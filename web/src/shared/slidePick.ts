import { haptic } from './haptic';

const ITEM = 'button:not(:disabled)';
/** Menus and rows of buttons (call controls) that are picked by sliding a finger. */
const ZONE = '[role="menu"], [data-slide-pick]';

/**
 * In a menu or a row of call buttons, a finger put down on one item and slid to another lights up the item under it,
 * and letting go there picks that item. Touch browsers keep :hover and :active on the first item otherwise.
 */
export function installSlidePick(): () => void {
  let menu: HTMLElement | null = null;
  let start: HTMLElement | null = null;
  let over: HTMLElement | null = null;
  /** A menu that scrolls keeps a moving finger for scrolling: the light goes out instead of following it. */
  let scrolls = false;
  const mark = (el: HTMLElement | null) => {
    if (el === over) return;
    if (over) delete over.dataset.hover;
    over = el;
    if (over) over.dataset.hover = '';
  };
  const reset = () => {
    mark(null);
    if (menu) delete menu.dataset.slide;
    menu = start = null;
  };
  const down = (e: TouchEvent) => {
    reset();
    const target = e.target instanceof Element ? e.target : null;
    const m = target?.closest<HTMLElement>(ZONE);
    if (!m || e.touches.length > 1) return;
    menu = m;
    start = target!.closest<HTMLElement>(ITEM);
    menu.dataset.slide = '';
    // The item under the finger lights up as soon as it is down, as under a mouse.
    mark(start && m.contains(start) ? start : null);
    scrolls = m.scrollHeight > m.clientHeight + 1;
  };
  const move = (e: TouchEvent) => {
    if (!menu) return;
    const t = e.touches[0];
    if (!t) return;
    if (scrolls) return reset();
    if (e.cancelable) e.preventDefault();
    const el = document.elementFromPoint(t.clientX, t.clientY)?.closest<HTMLElement>(ITEM) ?? null;
    const next = el && menu.contains(el) ? el : null;
    if (next !== over && next) haptic();
    mark(next);
  };
  const up = (e: TouchEvent) => {
    if (!menu) return;
    const picked = over;
    const moved = picked !== start;
    reset();
    if (e.type === 'touchcancel' || !moved) return;
    // The browser would click the item the finger started on, or nothing; pick the one under it instead.
    if (e.cancelable) e.preventDefault();
    picked?.click();
  };
  window.addEventListener('touchstart', down, { passive: true });
  window.addEventListener('touchmove', move, { passive: false });
  window.addEventListener('touchend', up);
  window.addEventListener('touchcancel', up);
  return () => {
    window.removeEventListener('touchstart', down);
    window.removeEventListener('touchmove', move);
    window.removeEventListener('touchend', up);
    window.removeEventListener('touchcancel', up);
  };
}
