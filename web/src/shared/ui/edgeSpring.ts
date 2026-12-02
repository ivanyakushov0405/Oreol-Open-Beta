import { useEffect, useRef, type RefObject } from 'react';

/**
 * A list shorter than the screen does not scroll, so the finger got nothing: the list follows it with resistance
 * and springs back on release, as a scrolling list does at its ends on a phone.
 */
export function useEdgeSpring(ref: RefObject<HTMLElement | null>, onStart?: () => void) {
  const startRef = useRef(onStart);
  startRef.current = onStart;
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let from: { x: number; y: number } | null = null;
    let on = false;
    const reach = () => el.clientHeight * 0.3;
    const down = (e: TouchEvent) => {
      from = null;
      on = false;
      if (e.touches.length !== 1 || el.scrollHeight - el.clientHeight > 1) return;
      from = { x: e.touches[0].clientX, y: e.touches[0].clientY };
    };
    const move = (e: TouchEvent) => {
      if (!from || e.defaultPrevented) return;
      const t = e.touches[0];
      const dx = t.clientX - from.x;
      const dy = t.clientY - from.y;
      if (!on) {
        if (Math.abs(dy) < 8) return;
        // A sideways move is a swipe (reply, back): not ours.
        if (Math.abs(dx) > Math.abs(dy)) return void (from = null);
        on = true;
        startRef.current?.();
        el.style.transition = 'none';
      }
      if (e.cancelable) e.preventDefault();
      const d = reach();
      // The farther it goes, the harder it pulls back (the curve phones use at scroll ends).
      const off = Math.sign(dy) * (1 - 1 / ((Math.abs(dy) * 0.55) / d + 1)) * d;
      el.style.transform = `translateY(${off}px)`;
    };
    const up = () => {
      if (!on) return void (from = null);
      from = null;
      on = false;
      el.style.transition = 'transform .5s cubic-bezier(.25, 1.25, .5, 1)';
      el.style.transform = '';
      const done = () => {
        el.style.transition = '';
        el.removeEventListener('transitionend', done);
      };
      el.addEventListener('transitionend', done);
    };
    el.addEventListener('touchstart', down, { passive: true });
    el.addEventListener('touchmove', move, { passive: false });
    el.addEventListener('touchend', up);
    el.addEventListener('touchcancel', up);
    return () => {
      el.removeEventListener('touchstart', down);
      el.removeEventListener('touchmove', move);
      el.removeEventListener('touchend', up);
      el.removeEventListener('touchcancel', up);
    };
  }, [ref]);
}
