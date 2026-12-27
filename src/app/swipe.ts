// Swiping a panel down at the bottom of a phone's screen. It follows the finger, and springs back after a short drag.
const FAR = 90, QUICK = .4; // dots, and dots a millisecond: a clear pull, or a flick (estimates)
/** `on` says whether the panel is at the bottom now, and `close` runs once it's swiped away. */
export function swipe(panel: HTMLElement, on: () => boolean, close: () => void) {
  let from: { x: number; y: number } | null = null, pulling = false, down = 0, speed = 0, last = 0, began = 0;
  const move = (y: number, ms: number) => { panel.style.transition = ms ? `transform ${ms}ms ease-out` : 'none'; panel.style.transform = y ? `translateY(${y}px)` : ''; };
  panel.addEventListener('touchstart', e => {
    const t = e.touches[0]!;
    // a panel that's scrolled down scrolls back up first, and in a box a finger moves the cursor
    from = e.touches.length === 1 && on() && panel.scrollTop <= 0 && !(e.target instanceof HTMLInputElement) ? { x: t.clientX, y: t.clientY } : null;
    if (pulling) move(0, 200);
    pulling = false; down = speed = 0; last = began = e.timeStamp;
  }, { passive: true });
  panel.addEventListener('touchmove', e => {
    if (!from) return;
    const t = e.touches[0]!, x = t.clientX - from.x, y = t.clientY - from.y;
    if (!pulling) {
      if (Math.hypot(x, y) < 4) return;
      if (y <= Math.abs(x)) { from = null; return; } // up is a scroll, and sideways is the row of products
      pulling = true;
    }
    e.preventDefault();
    const now = Math.max(0, y), ms = Math.max(1, e.timeStamp - last);
    speed = now < down ? 0 : Math.max((now - down) / ms, now / (e.timeStamp - began)); down = now; last = e.timeStamp; move(down, 0);
  }, { passive: false });
  const end = (e: TouchEvent) => {
    if (!pulling) return;
    pulling = false; from = null;
    const away = e.type === 'touchend' && down > 0 && (down > Math.min(FAR, panel.offsetHeight / 3) || (speed > QUICK && e.timeStamp - last < 100));
    if (!away) { move(0, 200); return; }
    move(panel.offsetHeight, 160);
    setTimeout(() => { close(); move(0, 0); }, 160);
  };
  panel.addEventListener('touchend', end); panel.addEventListener('touchcancel', end);
}
