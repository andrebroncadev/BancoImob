/* ===== Elástico abençoado + melhorias (2026-12-18) =====
 * Overscroll tipo iOS de verdade: resistência progressiva (quanto mais
 * puxa, menos anda; ~150px de dedo ≈ 74px de tela na página), spring
 * ~0,5s com respiro de overshoot, interrompível (segurar no meio da
 * volta retoma de onde está, sem salto), clique suprimido após puxada.
 * Onde: página das listas (Imóveis/Proprietários/Acessos/Equipe/
 * Revisão Rápida/Preços e datas), slider de proprietários, galeria de
 * fotos do cartão e da Revisão, modais/popups com rolagem, anúncio.
 * Não briga com slide options, swipe de aba/foto nem menu •••: eixo
 * horizontal claro numa lista vertical desiste; vertical num slider
 * horizontal passa a rolar (e esticar) a página/modal.
 * Rolagem normal não é tocada: preventDefault só depois da ponta.
 * Só transform via rAF; will-change só durante o gesto; touchstart
 * passive. prefers-reduced-motion desliga o elástico.
 * Puxe-para-atualizar mora aqui também: é o mesmo gesto no topo da
 * página, com progresso no indicador; soltar armado atualiza de
 * verdade (callback do main.js), sem conflitar com a volta elástica. */

/*BI_ELASTIC_MATH_START*/
export const BI_ELASTIC_MATH = (() => {
  /* Resistência progressiva: derivada cai exponencialmente.
     Puxar 50px rende ~35px de tela; 150px rende ~74px; teto macio. */
  function resist(raw, maxPull) {
    if (!raw) return 0;
    const a = Math.abs(raw);
    return Math.sign(raw) * maxPull * (1 - Math.exp(-a / (maxPull * 1.15)));
  }
  function inverseResist(visual, maxPull) {
    if (!visual) return 0;
    const ratio = Math.min(.985, Math.abs(visual) / maxPull);
    return Math.sign(visual) * (-maxPull * 1.15 * Math.log(1 - ratio));
  }
  /* Um passo do gesto. state={raw,scroll,maxScroll,manual}
     raw = quanto já passou da ponta (px de dedo, com sinal);
     manual = nós estamos rolando na mão (depois de voltar do
     elástico, o navegador não retoma a rolagem sozinho neste toque).
     Devolve novo estado + se devemos segurar o gesto (preventDefault). */
  function pullStep(state, delta) {
    let { raw, scroll, maxScroll, manual } = state;
    const clampScroll = v => Math.max(0, Math.min(maxScroll, v));
    function scrollStep(d) {
      const desired = -d;
      const next = clampScroll(scroll + desired);
      const actual = next - scroll;
      scroll = next;
      const leftover = -(desired - actual);
      if (leftover) raw = leftover;
      return true;
    }
    let prevent = false;
    if (raw !== 0) {
      const nextRaw = raw + delta;
      if ((raw > 0 && nextRaw <= 0) || (raw < 0 && nextRaw >= 0)) {
        raw = 0; manual = true;
        prevent = scrollStep(nextRaw);
      } else { raw = nextRaw; prevent = true; }
    } else if (manual) {
      prevent = scrollStep(delta);
    } else if ((scroll <= 0 && delta > 0) || (scroll >= maxScroll - .5 && delta < 0)) {
      raw = delta; prevent = true;
    }
    return { raw, scroll, maxScroll, manual, prevent };
  }
  /* Spring da volta: amortecimento um tiquinho abaixo do crítico
     (zeta ~0.69) — passa uns px do zero e assenta em ~0,5s. */
  function springStep(state, dtMs) {
    const k = 180, c = 18.5;
    let { x, v } = state;
    const steps = 4, dt = Math.min(32, Math.max(1, dtMs)) / 1000 / steps;
    for (let i = 0; i < steps; i++) {
      const a = -k * x - c * v;
      v += a * dt; x += v * dt;
    }
    return { x, v, done: Math.abs(x) < .4 && Math.abs(v) < 14 };
  }
  /* Puxe-para-atualizar: arma a partir de ~64px visuais no topo. */
  const PTR_ARM_VISUAL = 64;
  function ptrProgress(visual) {
    return Math.max(0, Math.min(1, visual / PTR_ARM_VISUAL));
  }
  return { resist, inverseResist, pullStep, springStep, ptrProgress, PTR_ARM_VISUAL };
})();
/*BI_ELASTIC_MATH_END*/

export const biHaptic = pattern => {
  try { if (navigator.vibrate) navigator.vibrate(pattern); } catch (e) {}
};

const reducedMq = typeof matchMedia === 'function'
  ? matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };

/* ---------- Indicador do puxe-para-atualizar ---------- */
let ptrEl = null, ptrBusy = false, ptrArmedHaptic = false;
function ptrIndicator() {
  if (ptrEl && ptrEl.isConnected) return ptrEl;
  ptrEl = document.createElement('div');
  ptrEl.className = 'bi-ptr';
  ptrEl.setAttribute('role', 'status');
  ptrEl.setAttribute('aria-live', 'polite');
  ptrEl.innerHTML = '<span class="bi-ptr-ring" aria-hidden="true"></span><span class="bi-ptr-label">Puxe para atualizar</span>';
  document.body.appendChild(ptrEl);
  return ptrEl;
}
function ptrShow(progress, armed) {
  if (ptrBusy) return;
  const el = ptrIndicator();
  el.classList.add('show');
  el.classList.toggle('armed', armed);
  el.style.setProperty('--bi-ptr-p', String(progress));
  el.querySelector('.bi-ptr-label').textContent =
    armed ? 'Solte para atualizar' : 'Puxe para atualizar';
  if (armed && !ptrArmedHaptic) { ptrArmedHaptic = true; biHaptic(8); }
  if (!armed) ptrArmedHaptic = false;
}
function ptrHide() {
  ptrArmedHaptic = false;
  if (ptrEl && !ptrBusy) ptrEl.classList.remove('show', 'armed');
}
async function ptrRun(refresh) {
  if (ptrBusy || !refresh) return;
  ptrBusy = true;
  const el = ptrIndicator();
  el.classList.add('show', 'busy');
  el.classList.remove('armed');
  el.querySelector('.bi-ptr-label').textContent = 'Atualizando…';
  biHaptic(10);
  try {
    await refresh();
    el.querySelector('.bi-ptr-label').textContent = 'Atualizado ✓';
    biHaptic(12);
  } catch (e) {
    el.querySelector('.bi-ptr-label').textContent = 'Não deu para atualizar';
  }
  setTimeout(() => {
    ptrBusy = false;
    el.classList.remove('show', 'busy');
  }, 750);
}

/* ---------- Motor elástico ---------- */
export function installElastic(opts = {}) {
  if (document.documentElement.dataset.biElastic) return;
  document.documentElement.dataset.biElastic = '1';
  const M = BI_ELASTIC_MATH;
  let spring = null;    /* {apply,clear,x,v,raf,target} */
  let momentum = null;  /* {raf} */
  let suppressClickUntil = 0;
  document.addEventListener('click', e => {
    if (Date.now() < suppressClickUntil) {
      e.preventDefault(); e.stopPropagation(); suppressClickUntil = 0;
    }
  }, true);

  function cancelSpring(clearIt) {
    if (!spring) return null;
    cancelAnimationFrame(spring.raf);
    const s = spring; spring = null;
    if (clearIt) s.clear();
    return s;
  }
  function cancelMomentum() {
    if (momentum) { cancelAnimationFrame(momentum.raf); momentum = null; }
  }
  function startSpring(apply, clear, x, v, target) {
    cancelSpring(true);
    const s = { apply, clear, x, v, target, raf: 0, last: performance.now() };
    spring = s;
    const frame = now => {
      if (spring !== s) return;
      const next = M.springStep(s, now - s.last);
      s.last = now; s.x = next.x; s.v = next.v;
      if (next.done) { spring = null; clear(); return; }
      apply(s.x);
      s.raf = requestAnimationFrame(frame);
    };
    s.raf = requestAnimationFrame(frame);
  }

  /* Quem rola na vertical neste toque (modal/popup/página). */
  function verticalConfig(target) {
    const grid = target.closest('.photo-grid');
    if (grid && grid.classList.contains('open')) {
      const body = grid.querySelector('.photo-grid-body');
      if (body) return { el: body, axis: 'y', target: body, varPull: true, maxPull: 88, modal: true };
      return null;
    }
    const legal = target.closest('.bronca-legal-modal');
    if (legal) {
      const panel = legal.querySelector('.bronca-legal-panel') || legal;
      return { el: panel, axis: 'y', target: panel, maxPull: 92, modal: true };
    }
    const settings = target.closest('#unifiedSettingsPage');
    if (settings) return { el: settings, axis: 'y', target: settings.querySelector('.usp-inner') || settings, varPull: !!settings.querySelector('.usp-inner'), maxPull: 92, modal: true };
    const drawer = target.closest('#unifiedSettingsDrawer');
    if (drawer && drawer.classList.contains('open'))
      return { el: drawer, axis: 'y', target: drawer, varPull: true, maxPull: 80, modal: true };
    const nested = target.closest('.analytics-sheet-list,.cal-home-list');
    if (nested) return { el: nested, axis: 'y', target: nested, varPull: true, maxPull: 80, modal: true };
    const backdrop = target.closest('.backdrop,.crop-backdrop,.room-backdrop');
    if (backdrop) {
      const modal = backdrop.querySelector('.modal,.broker-crop-dialog,.room-sheet') || backdrop;
      /* Arrastar foto p/ reordenar e recorte têm gesto próprio. */
      if (target.closest('[data-photo-drag],.crop-stage,.broker-crop-stage')) return null;
      return { el: modal, axis: 'y', target: modal, maxPull: 92, modal: true };
    }
    const menu = target.closest('.menu.menu-portal,.ctx-menu,.profile-menu');
    if (menu) return { el: menu, axis: 'y', target: menu, varPull: true, maxPull: 64, modal: true };
    if (document.body.style.overflow === 'hidden') return null;
    if (document.querySelector('.backdrop,.crop-backdrop,.room-backdrop,.photo-grid.open,.lightbox.open')) return null;
    const content = document.querySelector('#content,.public-listing,.page,main.container');
    if (content && content.contains(target))
      return { el: document.scrollingElement || document.documentElement, axis: 'y', target: content, varPull: true, maxPull: 104, page: true };
    return null;
  }
  function resolveScroller(target) {
    if (!target || !target.closest) return null;
    /* Termos (modal bloqueante) e índice de bolinhas têm gesto próprio:
       sem elástico nem puxe-para-atualizar neles. No índice, o dedo na
       barrinha só pula/marca a letra; fora dela a página volta ao normal. */
    if (target.closest('input,select,textarea,iframe,[contenteditable="true"],.cal-alpha-rail,.home-alpha-rail,.terms-backdrop,.lb-scrub,.lightbox,#unifiedSettingsBackdrop,.menu-scrim')) return null;
    const horiz = target.closest('.owner-cards,.cover-gallery,.review-gallery-track,.strip,.room-chips');
    if (horiz) return { el: horiz, axis: 'x', target: horiz, varPull: true, maxPull: 84 };
    return verticalConfig(target);
  }
  function metrics(cfg) {
    if (cfg.axis === 'x')
      return { scroll: cfg.el.scrollLeft, max: Math.max(0, cfg.el.scrollWidth - cfg.el.clientWidth) };
    const max = cfg.page
      ? Math.max(0, cfg.el.scrollHeight - innerHeight)
      : Math.max(0, cfg.el.scrollHeight - cfg.el.clientHeight);
    return { scroll: cfg.el.scrollTop, max };
  }
  function setScroll(cfg, value) {
    if (cfg.axis === 'x') cfg.el.scrollLeft = value; else cfg.el.scrollTop = value;
  }
  function applyVisual(cfg, visual) {
    cfg.target.classList.add('bi-elastic-active');
    if (cfg.varPull) {
      cfg.target.style.setProperty(cfg.axis === 'x' ? '--bi-pull-x' : '--bi-pull-y', visual.toFixed(1) + 'px');
    } else {
      cfg.target.style.transform = cfg.axis === 'x'
        ? 'translate3d(' + visual.toFixed(1) + 'px,0,0)'
        : 'translate3d(0,' + visual.toFixed(1) + 'px,0)';
    }
  }
  function clearVisual(cfg) {
    cfg.target.classList.remove('bi-elastic-active');
    cfg.target.style.removeProperty('--bi-pull-x');
    cfg.target.style.removeProperty('--bi-pull-y');
    if (!cfg.varPull) cfg.target.style.transform = '';
  }

  let g = null; /* gesto atual */
  document.addEventListener('touchstart', e => {
    if (reducedMq.matches || e.touches.length !== 1) { g = null; return; }
    cancelMomentum();
    const cfg = resolveScroller(e.target);
    if (!cfg) { g = null; return; }
    /* Interromper a volta: segurar no meio retoma da posição atual. */
    let startRaw = 0;
    if (spring && spring.target === cfg.target) {
      const s = cancelSpring(false);
      startRaw = M.inverseResist(s.x, cfg.maxPull);
    } else cancelSpring(true);
    const t = e.touches[0], m = metrics(cfg);
    g = {
      cfg, target: e.target, startX: t.clientX, startY: t.clientY,
      lastX: t.clientX, lastY: t.clientY, lastT: performance.now(),
      axisLocked: false, dead: false,
      state: { raw: startRaw, scroll: m.scroll, maxScroll: m.max, manual: false },
      visual: M.resist(startRaw, cfg.maxPull),
      maxVisual: Math.abs(M.resist(startRaw, cfg.maxPull)),
      velocity: 0, raf: 0, pending: null, hapticEdge: false
    };
    if (startRaw) applyVisual(cfg, g.visual);
  }, { passive: true });

  function scheduleApply(gesture, visual) {
    gesture.pending = visual;
    if (gesture.raf) return;
    gesture.raf = requestAnimationFrame(() => {
      gesture.raf = 0;
      if (gesture.pending !== null) applyVisual(gesture.cfg, gesture.pending);
      gesture.pending = null;
    });
  }

  document.addEventListener('touchmove', e => {
    if (!g || g.dead || e.touches.length !== 1) return;
    const t = e.touches[0];
    const dxTotal = t.clientX - g.startX, dyTotal = t.clientY - g.startY;
    if (!g.axisLocked) {
      if (Math.max(Math.abs(dxTotal), Math.abs(dyTotal)) < 7) return;
      const horizontal = Math.abs(dxTotal) > Math.abs(dyTotal) * 1.15;
      const vertical = Math.abs(dyTotal) > Math.abs(dxTotal) * 1.15;
      if (g.cfg.axis === 'x' && vertical) {
        /* Dedo foi pra cima/baixo num slider: quem rola (e estica)
           é a página/modal por trás dele. */
        const vert = verticalConfig(g.target);
        if (!vert) { g.dead = true; return; }
        clearVisual(g.cfg); g.cfg = vert;
        const m = metrics(vert);
        g.state = { raw: 0, scroll: m.scroll, maxScroll: m.max, manual: false };
        g.axisLocked = true;
      } else if (g.cfg.axis === 'y' && horizontal) {
        /* Slide options / swipe de aba / swipe de foto mandam. */
        g.dead = true; ptrHide(); return;
      } else if (horizontal || vertical) g.axisLocked = true;
      else return;
      g.lastX = t.clientX; g.lastY = t.clientY; g.lastT = performance.now();
      return;
    }
    const now = performance.now(), dt = Math.max(1, now - g.lastT);
    const delta = g.cfg.axis === 'x' ? t.clientX - g.lastX : t.clientY - g.lastY;
    g.lastX = t.clientX; g.lastY = t.clientY; g.lastT = now;
    if (!delta) return;
    g.velocity = g.velocity * .65 + (delta / dt) * .35;
    if (!g.state.manual && g.state.raw === 0) {
      const m = metrics(g.cfg);
      g.state.scroll = m.scroll; g.state.maxScroll = m.max;
    }
    const next = M.pullStep(g.state, delta);
    g.state = next;
    if (next.prevent) {
      e.preventDefault();
      if (next.manual || next.raw !== 0) setScroll(g.cfg, next.scroll);
    }
    g.visual = M.resist(next.raw, g.cfg.maxPull);
    g.maxVisual = Math.max(g.maxVisual, Math.abs(g.visual));
    if (Math.abs(g.visual) > 36 && !g.hapticEdge) { g.hapticEdge = true; biHaptic(6); }
    if (next.raw !== 0 || g.visual !== 0) scheduleApply(g, g.visual);
    else if (g.pending !== null || g.cfg.target.classList.contains('bi-elastic-active')) scheduleApply(g, 0);
    /* Puxe-para-atualizar: só no topo da página, puxando pra baixo. */
    if (g.cfg.page && opts.onPullRefresh && (!opts.canPullRefresh || opts.canPullRefresh())) {
      if (g.visual > 6) ptrShow(M.ptrProgress(g.visual), g.visual >= M.PTR_ARM_VISUAL);
      else ptrHide();
    }
  }, { passive: false });

  function release(cancelled) {
    if (!g) return;
    const gesture = g; g = null;
    if (gesture.raf) cancelAnimationFrame(gesture.raf);
    const { cfg, state } = gesture;
    if (gesture.maxVisual > 14) suppressClickUntil = Date.now() + 420;
    const ptrArmed = !cancelled && cfg.page && opts.onPullRefresh &&
      (!opts.canPullRefresh || opts.canPullRefresh()) &&
      gesture.visual >= M.PTR_ARM_VISUAL && navigator.onLine;
    if (reducedMq.matches) { clearVisual(cfg); ptrHide(); return; }
    if (state.raw !== 0 || gesture.visual !== 0) {
      const x = M.resist(state.raw, cfg.maxPull);
      const v = cancelled ? 0 : Math.max(-900, Math.min(900, gesture.velocity * 1000 * .42));
      startSpring(val => applyVisual(cfg, val), () => clearVisual(cfg), x, v, cfg.target);
      if (ptrArmed) ptrRun(opts.onPullRefresh); else ptrHide();
      return;
    }
    clearVisual(cfg); ptrHide();
    /* Voltou do elástico e soltou com embalo: continua rolando e, se
       bater na outra ponta com força, estica um pouquinho. */
    if (!cancelled && state.manual && Math.abs(gesture.velocity) > .32) {
      let scrollV = -gesture.velocity, last = performance.now();
      const m = { raf: 0 }; momentum = m;
      const frame = now => {
        if (momentum !== m) return;
        const dt = Math.min(32, now - last); last = now;
        scrollV *= Math.exp(-dt / 300);
        const cur = metrics(cfg);
        const wanted = cur.scroll + scrollV * dt;
        const clamped = Math.max(0, Math.min(cur.max, wanted));
        setScroll(cfg, clamped);
        if (clamped !== wanted && Math.abs(scrollV) > .25) {
          momentum = null;
          const pull = -Math.sign(scrollV) * Math.min(34, Math.abs(scrollV) * 16);
          startSpring(val => applyVisual(cfg, val), () => clearVisual(cfg), pull, 0, cfg.target);
          return;
        }
        if (Math.abs(scrollV) < .02) { momentum = null; return; }
        m.raf = requestAnimationFrame(frame);
      };
      m.raf = requestAnimationFrame(frame);
    }
  }
  document.addEventListener('touchend', () => release(false), { passive: true });
  document.addEventListener('touchcancel', () => release(true), { passive: true });
  if (reducedMq.addEventListener) reducedMq.addEventListener('change', () => {
    if (reducedMq.matches) { cancelSpring(true); cancelMomentum(); ptrHide(); }
  });
}

/* ---------- Teclados certos (inputMode/autoComplete) ----------
 * Só atributos de teclado/autofill; nenhum valor é tocado (o WhatsApp
 * do proprietário continua token: nem ler, nem reescrever). */
export function enhanceFields(root = document) {
  const apply = scope => {
    const found = scope.querySelectorAll ? [...scope.querySelectorAll('input,select,textarea')] : [];
    if (scope.matches && scope.matches('input,select,textarea')) found.unshift(scope);
    found.forEach(el => {
      if (el.dataset.biEnhanced) return;
      el.dataset.biEnhanced = '1';
      const name = (el.name || el.id || '').toLowerCase();
      if (el.type === 'email') { el.inputMode = 'email'; el.autocomplete = el.autocomplete || 'email'; }
      if (el.type === 'tel') el.inputMode = 'tel';
      if (el.type === 'search' || el.id === 'search') {
        el.inputMode = 'search'; el.enterKeyHint = 'search';
        if (!el.autocomplete) el.autocomplete = 'off';
      }
      if (/cpf|cnpj|(^|[^a-z])rg([^a-z]|$)|cep|capacidade|dormitorios|suites|banheiros|vagas|distancia/.test(name))
        el.inputMode = 'numeric';
      if (/area|valor|preco|price/.test(name)) el.inputMode = 'decimal';
      if (name === 'cep') el.autocomplete = 'postal-code';
      if (name === 'uf') { el.autocomplete = 'address-level1'; el.autocapitalize = 'characters'; }
      if (name === 'city') el.autocomplete = 'address-level2';
      if (name === 'street') el.autocomplete = 'address-line1';
      if (name === 'bairro') el.autocomplete = 'address-level3';
      if (/ownername|display_name|^name$|cliente/.test(name)) {
        if (!el.autocomplete) el.autocomplete = 'name';
        el.autocapitalize = 'words';
      }
      if (/agency|account|pix/.test(name)) { el.autocomplete = 'off'; el.spellcheck = false; }
      if (/instagram/.test(name)) { el.autocomplete = 'off'; el.autocapitalize = 'none'; el.spellcheck = false; }
    });
  };
  apply(root);
  new MutationObserver(records => records.forEach(r => r.addedNodes.forEach(n => {
    if (n.nodeType === 1) apply(n);
  }))).observe(document.body, { childList: true, subtree: true });
}

/* ---------- Esc fecha popup e o foco volta pra quem abriu ---------- */
export function installFocusReturn() {
  let lastOpener = null;
  document.addEventListener('pointerdown', e => {
    const el = e.target.closest && e.target.closest('button,a,[tabindex],input,select,textarea');
    if (el && !el.closest('.backdrop,.crop-backdrop,.room-backdrop,.bronca-legal-modal')) lastOpener = el;
  }, { passive: true, capture: true });
  const openers = new WeakMap();
  new MutationObserver(records => {
    records.forEach(r => {
      r.addedNodes.forEach(n => {
        if (n.nodeType === 1 && n.matches && n.matches('.backdrop,.crop-backdrop,.room-backdrop,.bronca-legal-modal'))
          openers.set(n, (document.activeElement && document.activeElement !== document.body)
            ? document.activeElement : lastOpener);
      });
      r.removedNodes.forEach(n => {
        if (n.nodeType === 1 && openers.has(n)) {
          const opener = openers.get(n);
          openers.delete(n);
          if (opener && opener.isConnected && opener.focus) {
            try { opener.focus({ preventScroll: true }); } catch (e) {}
          }
        }
      });
    });
  }).observe(document.body, { childList: true });
}

/* ---------- Offline discreto, com tentar de novo ---------- */
export function installOffline(opts = {}) {
  let pill = null;
  const show = () => {
    if (!pill) {
      pill = document.createElement('div');
      pill.className = 'bi-offline';
      pill.setAttribute('role', 'status');
      pill.innerHTML = '<span>Sem conexão — mostrando o que já carregou.</span>';
      const btn = document.createElement('button');
      btn.type = 'button'; btn.textContent = 'Tentar de novo';
      btn.onclick = () => { biHaptic(8); if (opts.onRetry) opts.onRetry(); };
      pill.appendChild(btn);
      document.body.appendChild(pill);
    }
    pill.hidden = false;
  };
  const hide = () => { if (pill) pill.hidden = true; };
  if (!navigator.onLine) show();
  addEventListener('offline', show);
  addEventListener('online', () => {
    hide();
    if (opts.onOnline) opts.onOnline();
  });
}
