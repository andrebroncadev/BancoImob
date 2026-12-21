// O gesto só começa no topo de um painel e preserva a rolagem vertical normal.
export function isDismissDrag(dx, dy) {
  return dy > 5 && dy > Math.abs(dx) * 1.4;
}

export function bindSwipeDismiss(panel, close) {
  if (!panel) return () => {};
  let gesture = null;
  let restoreTimer = 0;
  const originalTranslate = panel.style.translate;
  const originalTransition = panel.style.transition;
  const reset = () => {
    gesture = null;
    clearTimeout(restoreTimer);
    panel.style.transition = 'translate .18s ease-out';
    panel.style.translate = originalTranslate || '0 0';
    restoreTimer = setTimeout(() => {
      panel.style.translate = originalTranslate;
      panel.style.transition = originalTransition;
    }, 200);
  };
  const start = event => {
    if (!matchMedia('(max-width: 900px), (pointer: coarse)').matches ||
        event.touches.length !== 1 || panel.scrollTop > 1) return;
    const target = event.target;
    if (target instanceof Element && target.closest('input,textarea,select,[contenteditable],button,a,.menu-move-handle')) return;
    const touch = event.touches[0];
    gesture = { x: touch.clientX, y: touch.clientY, time: Date.now(), dy: 0, active: false };
  };
  const move = event => {
    if (!gesture || event.touches.length !== 1) return;
    const touch = event.touches[0];
    const dx = touch.clientX - gesture.x, dy = touch.clientY - gesture.y;
    if (!gesture.active && (dy < -5 || Math.abs(dx) > 12 && Math.abs(dx) > dy)) {
      gesture = null;
      return;
    }
    if (!isDismissDrag(dx, dy)) return;
    gesture.active = true;
    gesture.dy = dy;
    if (event.cancelable) event.preventDefault();
    panel.style.transition = 'none';
    panel.style.translate = '0 ' + Math.min(dy * .8, 260) + 'px';
  };
  const end = event => {
    if (!gesture) return;
    const current = gesture;
    gesture = null;
    if (!current.active) return;
    if (event.cancelable) event.preventDefault();
    const speed = current.dy / Math.max(1, Date.now() - current.time);
    const shouldClose = current.dy >= 72 || current.dy >= 32 && speed >= .55;
    reset();
    if (shouldClose) close();
  };
  const cancel = () => { if (gesture?.active) reset(); else gesture = null; };
  panel.addEventListener('touchstart', start, { passive: true, capture: true });
  panel.addEventListener('touchmove', move, { passive: false, capture: true });
  panel.addEventListener('touchend', end, { passive: false, capture: true });
  panel.addEventListener('touchcancel', cancel, { passive: true, capture: true });
  return () => {
    panel.removeEventListener('touchstart', start, { capture: true });
    panel.removeEventListener('touchmove', move, { capture: true });
    panel.removeEventListener('touchend', end, { capture: true });
    panel.removeEventListener('touchcancel', cancel, { capture: true });
    clearTimeout(restoreTimer);
    panel.style.translate = originalTranslate;
    panel.style.transition = originalTransition;
  };
}

export function addSwipeHandle(panel) {
  if (!panel || panel.querySelector(':scope > .swipe-dismiss-handle')) return;
  const handle = document.createElement('div');
  handle.className = 'swipe-dismiss-handle';
  handle.setAttribute('aria-hidden', 'true');
  panel.prepend(handle);
}
