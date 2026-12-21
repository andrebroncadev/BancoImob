export function navigateWithMotion(origin, update) {
  if (!origin || matchMedia('(prefers-reduced-motion: reduce)').matches) { update(); return; }
  const r = origin.getBoundingClientRect();
  const x = r.left + r.width/2, y = r.top + r.height/2;
  const radius = Math.hypot(Math.max(x,innerWidth-x), Math.max(y,innerHeight-y));
  if (document.startViewTransition) {
    const transition = document.startViewTransition(update);
    transition.ready.then(() => {
      document.documentElement.animate({clipPath:['circle(12px at '+x+'px '+y+'px)','circle('+radius+'px at '+x+'px '+y+'px)']},
        {duration:330,easing:'cubic-bezier(.22,1,.36,1)',pseudoElement:'::view-transition-new(root)'});
    }).catch(()=>{});
  } else {
    update();
    const content = document.querySelector('#content');
    if (content) {
      const c = content.getBoundingClientRect();
      content.animate([{transform:'translate('+(x-c.left-c.width/2)*.08+'px,'+(y-c.top-c.height/2)*.08+'px) scale(.96)',opacity:.65},{transform:'none',opacity:1}],
        {duration:300,easing:'cubic-bezier(.22,1,.36,1)'});
    }
  }
}
