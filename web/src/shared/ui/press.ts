/**
 * Elastic press for the header buttons: it swells and settles on every tap, however short. Uses the `scale` property,
 * so the header's own transform animations (the swipe bump, the chat menu morph) play on top of it.
 */
/** `grow` is how much it swells: a wide element (the title pill) needs less to look the same. */
export function springPress(el: Element, grow = 0.16) {
  el.animate(
    [{ scale: '1' }, { scale: String(1 + grow), offset: 0.32 }, { scale: String(1 - grow / 4), offset: 0.68 }, { scale: '1' }],
    { duration: 440, easing: 'cubic-bezier(.3, .7, .4, 1)' },
  );
}
