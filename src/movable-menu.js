// O puxador move o painel; a alça superior continua fechando por deslize.
export function bindMovableMenu(panel) {
  if (!panel || panel._moveDispose) return;
  const handle = document.createElement('button');
  handle.type = 'button';
  handle.className = 'menu-move-handle';
  handle.textContent = '⠿';
  handle.title = 'Arraste para mover o menu';
  handle.setAttribute('aria-label', 'Mover menu com as setas');
  panel.querySelector(':scope > .swipe-dismiss-handle')?.after(handle);
  if (!handle.isConnected && !panel.contains(handle)) panel.prepend(handle);
  let drag = null, original = null;
  const mobile = () => matchMedia('(max-width: 900px), (pointer: coarse)').matches;
  const moveTo = (left, top) => {
    const r = panel.getBoundingClientRect();
    if (!original) {
      original = {};
      for (const k of ['position','left','top','right','bottom','transform']) original[k] = panel.style[k];
    }
    Object.assign(panel.style, {position:'fixed', left:'0px', top:'0px', right:'auto', bottom:'auto', transform:'none'});
    const zero = panel.getBoundingClientRect();
    const scale = panel.offsetWidth ? zero.width / panel.offsetWidth : 1;
    const x = Math.max(8, Math.min(left, innerWidth - r.width - 8));
    const y = Math.max(8, Math.min(top, innerHeight - r.height - 8));
    panel.style.left = (x - zero.left) / (scale || 1) + 'px';
    panel.style.top = (y - zero.top) / (scale || 1) + 'px';
  };
  const down = e => {
    if (!mobile() || e.button !== 0) return;
    e.preventDefault();
    const r = panel.getBoundingClientRect();
    drag = {id:e.pointerId, x:e.clientX, y:e.clientY, left:r.left, top:r.top};
    handle.setPointerCapture(e.pointerId);
  };
  const move = e => {
    if (!drag || drag.id !== e.pointerId) return;
    moveTo(drag.left + e.clientX - drag.x, drag.top + e.clientY - drag.y);
  };
  const end = () => { drag = null; };
  const key = e => {
    if (!mobile() || !['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.key)) return;
    e.preventDefault();
    const r = panel.getBoundingClientRect();
    moveTo(r.left + (e.key === 'ArrowRight' ? 16 : e.key === 'ArrowLeft' ? -16 : 0),
      r.top + (e.key === 'ArrowDown' ? 16 : e.key === 'ArrowUp' ? -16 : 0));
  };
  panel._resetMove = () => {
    drag = null;
    if (original) { Object.assign(panel.style, original); original = null; }
  };
  handle.addEventListener('pointerdown', down);
  handle.addEventListener('pointermove', move);
  handle.addEventListener('pointerup', end);
  handle.addEventListener('pointercancel', end);
  handle.addEventListener('lostpointercapture', end);
  handle.addEventListener('keydown', key);
  panel._moveDispose = () => {
    panel._resetMove();
    handle.remove();
    delete panel._moveDispose;
    delete panel._resetMove;
  };
}
export function resetMovableMenu(panel) { panel?._resetMove?.(); }
