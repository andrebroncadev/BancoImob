// A mesma imagem participa da transição nas duas páginas.
let source;
function clearSource() {
  if (source) source.classList.remove('listing-transition-source');
  source = null;
}
window.addEventListener('pageshow', event => { if(event.persisted) setTimeout(clearSource, 500); else clearSource(); });

export function openListingFromCard(card, url, event) {
  if (event && (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button > 0)) {
    window.open(url, '_blank', 'noopener');
    return;
  }
  const cover = card?.querySelector('.cover') || card;
  if (!cover || matchMedia('(prefers-reduced-motion: reduce)').matches) {
    location.assign(url);
    return;
  }
  clearSource();
  if ('onpagereveal' in window && CSS.supports('view-transition-name', 'listing-hero')) {
    source = cover;
    cover.classList.add('listing-transition-source');
    location.assign(url);
    return;
  }
  // Em navegadores sem transições entre documentos, a capa cresce antes da navegação.
  const r = cover.getBoundingClientRect();
  const ghost = cover.cloneNode(true);
  ghost.removeAttribute('data-open-public');
  ghost.removeAttribute('tabindex');
  ghost.setAttribute('aria-hidden','true');
  Object.assign(ghost.style, {position:'fixed',left:r.left+'px',top:r.top+'px',width:r.width+'px',height:r.height+'px',margin:'0',zIndex:'100000',overflow:'hidden',pointerEvents:'none'});
  document.body.append(ghost);
  const width = Math.min(1120, window.innerWidth - 24);
  const animation = ghost.animate([
    {left:r.left+'px',top:r.top+'px',width:r.width+'px',height:r.height+'px',borderRadius:'14px'},
    {left:(innerWidth-width)/2+'px',top:'66px',width:width+'px',height:Math.min(innerHeight*.65,540)+'px',borderRadius:'18px'}
  ], {duration:280,easing:'cubic-bezier(.22,1,.36,1)',fill:'forwards'});
  animation.finished.catch(()=>{}).finally(()=>location.assign(url));
}
