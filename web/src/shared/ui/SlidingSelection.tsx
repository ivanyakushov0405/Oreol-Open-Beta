import { useLayoutEffect, useRef } from 'react';

export function SlidingSelection({ value }: { value: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const previous = useRef(value);
  useLayoutEffect(() => {
    const indicator = ref.current;
    const group = indicator?.parentElement;
    if (!indicator || !group) return;
    let pointer: { x: number; y: number } | null = null;
    let frame = 0;
    const moving = new Set<string>();
    const draw = () => {
      if (!pointer) return;
      const bounds = indicator.getBoundingClientRect();
      const x = pointer.x - bounds.left;
      const y = pointer.y - bounds.top;
      indicator.style.setProperty('--selection-gx', `${x}px`);
      indicator.style.setProperty('--selection-gy', `${y}px`);
      indicator.toggleAttribute('data-glow', x >= 0 && x <= bounds.width && y >= 0 && y <= bounds.height);
    };
    const tick = () => {
      frame = 0;
      draw();
      if (pointer && moving.size) frame = requestAnimationFrame(tick);
    };
    const move = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return;
      pointer = { x: e.clientX, y: e.clientY };
      if (!frame) tick();
    };
    const leave = () => {
      pointer = null;
      indicator.removeAttribute('data-glow');
      cancelAnimationFrame(frame);
      frame = 0;
    };
    const start = (e: TransitionEvent) => {
      if (e.target !== indicator) return;
      moving.add(e.propertyName);
      if (!frame && pointer) frame = requestAnimationFrame(tick);
    };
    const finish = (e: TransitionEvent) => {
      if (e.target === indicator) moving.delete(e.propertyName);
    };
    group.addEventListener('pointermove', move);
    group.addEventListener('pointerenter', move);
    group.addEventListener('pointerleave', leave);
    indicator.addEventListener('transitionrun', start);
    indicator.addEventListener('transitionend', finish);
    indicator.addEventListener('transitioncancel', finish);
    return () => {
      leave();
      group.removeEventListener('pointermove', move);
      group.removeEventListener('pointerenter', move);
      group.removeEventListener('pointerleave', leave);
      indicator.removeEventListener('transitionrun', start);
      indicator.removeEventListener('transitionend', finish);
      indicator.removeEventListener('transitioncancel', finish);
    };
  }, []);
  useLayoutEffect(() => {
    const indicator = ref.current;
    const group = indicator?.parentElement;
    const selected = group?.querySelector<HTMLElement>('button.on');
    if (!indicator || !group || !selected) return;
    indicator.toggleAttribute('data-slide', previous.current !== value);
    previous.current = value;
    const place = () => {
      indicator.style.width = `${selected.offsetWidth}px`;
      indicator.style.transform = `translateX(${selected.offsetLeft}px)`;
    };
    place();
    const observer = new ResizeObserver(place);
    observer.observe(group);
    group.querySelectorAll('button').forEach((button) => observer.observe(button));
    return () => observer.disconnect();
  }, [value]);
  return <span className="sliding-selection" aria-hidden="true" ref={ref} />;
}
