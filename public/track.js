/* BancoImob — inteligência do anúncio (leve, assíncrono).
 * Mede acesso, até onde a pessoa viu, fotos distintas abertas e cliques nos
 * elementos que já existem. Identificação é um visitor_id aleatório salvo
 * no aparelho/browser. Ao abrir o anúncio, um portão de entrada
 * convidativo pede o nome (autofill do navegador; informar o nome é a
 * única saída, uma vez por visitante; aparelho da equipe não vê). Sem
 * fingerprinting: só UA/tela/idioma padrão. */
(function () {
  'use strict';
  try {
    var UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
    var pathMatch = location.pathname.match(/\/imovel\/([0-9a-f-]{36})/i);
    var imovelId = (pathMatch && pathMatch[1]) || new URLSearchParams(location.search).get('id') || '';
    if (!UUID.test(imovelId)) return;

    /* ===== Elástico abençoado no anúncio (2026-12-18) =====
     * Mesmo motor do BancoImob (src/elastic.js), aqui embutido porque o
     * anúncio público é HTML do servidor e este é o script que ele e o
     * anúncio interno já carregam. Resistência progressiva, spring
     * ~0,5s interrompível, clique suprimido após puxada (double-tap de
     * like continua: toque sem arrastar não é puxada), reduced-motion
     * desliga. Onde: página do anúncio, faixa de fotos e chips de
     * cômodo nas pontas, grade de fotos. Lightbox fica fora: o deslize
     * de foto manda. */
    (function biElasticAnuncio() {
      try {
        var style = document.createElement('style');
        style.textContent =
          'html,body{overscroll-behavior-y:none}' +
          '.strip,.room-chips{overscroll-behavior-x:contain}' +
          '.photo-grid-body{overscroll-behavior:contain}' +
          '.bi-elastic-active{--bi-pull-x:0px;--bi-pull-y:0px}' +
          '.bi-elastic-active>*{transform:translate3d(var(--bi-pull-x,0px),var(--bi-pull-y,0px),0);transition:none!important;will-change:transform}';
        (document.head || document.documentElement).appendChild(style);
      } catch (e) {}

      /*BI_ELASTIC_MATH_START*/
      var M = (function () {
        function resist(raw, maxPull) {
          if (!raw) return 0;
          var a = Math.abs(raw);
          return Math.sign(raw) * maxPull * (1 - Math.exp(-a / (maxPull * 1.15)));
        }
        function inverseResist(visual, maxPull) {
          if (!visual) return 0;
          var ratio = Math.min(.985, Math.abs(visual) / maxPull);
          return Math.sign(visual) * (-maxPull * 1.15 * Math.log(1 - ratio));
        }
        function pullStep(state, delta) {
          var raw = state.raw, scroll = state.scroll,
            maxScroll = state.maxScroll, manual = state.manual;
          function clampScroll(v) { return Math.max(0, Math.min(maxScroll, v)); }
          function scrollStep(d) {
            var desired = -d;
            var next = clampScroll(scroll + desired);
            var actual = next - scroll;
            scroll = next;
            var leftover = -(desired - actual);
            if (leftover) raw = leftover;
            return true;
          }
          var prevent = false;
          if (raw !== 0) {
            var nextRaw = raw + delta;
            if ((raw > 0 && nextRaw <= 0) || (raw < 0 && nextRaw >= 0)) {
              raw = 0; manual = true;
              prevent = scrollStep(nextRaw);
            } else { raw = nextRaw; prevent = true; }
          } else if (manual) {
            prevent = scrollStep(delta);
          } else if ((scroll <= 0 && delta > 0) || (scroll >= maxScroll - .5 && delta < 0)) {
            raw = delta; prevent = true;
          }
          return { raw: raw, scroll: scroll, maxScroll: maxScroll, manual: manual, prevent: prevent };
        }
        function springStep(state, dtMs) {
          var k = 180, c = 18.5, x = state.x, v = state.v;
          var steps = 4, dt = Math.min(32, Math.max(1, dtMs)) / 1000 / steps;
          for (var i = 0; i < steps; i++) {
            var a = -k * x - c * v;
            v += a * dt; x += v * dt;
          }
          return { x: x, v: v, done: Math.abs(x) < .4 && Math.abs(v) < 14 };
        }
        return { resist: resist, inverseResist: inverseResist, pullStep: pullStep, springStep: springStep };
      })();
      /*BI_ELASTIC_MATH_END*/

      var reducedMq = window.matchMedia
        ? matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };
      var spring = null, momentum = null, suppressClickUntil = 0, g = null;
      document.addEventListener('click', function (e) {
        if (Date.now() < suppressClickUntil) {
          e.preventDefault(); e.stopPropagation(); suppressClickUntil = 0;
        }
      }, true);
      function cancelSpring(clearIt) {
        if (!spring) return null;
        cancelAnimationFrame(spring.raf);
        var s = spring; spring = null;
        if (clearIt) s.clear();
        return s;
      }
      function cancelMomentum() {
        if (momentum) { cancelAnimationFrame(momentum.raf); momentum = null; }
      }
      function startSpring(apply, clear, x, v, target) {
        cancelSpring(true);
        var s = { apply: apply, clear: clear, x: x, v: v, target: target, raf: 0, last: performance.now() };
        spring = s;
        var frame = function (now) {
          if (spring !== s) return;
          var next = M.springStep(s, now - s.last);
          s.last = now; s.x = next.x; s.v = next.v;
          if (next.done) { spring = null; clear(); return; }
          apply(s.x);
          s.raf = requestAnimationFrame(frame);
        };
        s.raf = requestAnimationFrame(frame);
      }
      function verticalConfig(target) {
        var grid = target.closest('.photo-grid');
        if (grid && grid.classList.contains('open')) {
          var body = grid.querySelector('.photo-grid-body');
          return body ? { el: body, axis: 'y', target: body, maxPull: 88 } : null;
        }
        if (document.body.style.overflow === 'hidden') return null;
        if (document.querySelector('.photo-grid.open,.lightbox.open,.bi-name-wrap')) return null;
        var content = document.querySelector('main.container,.page');
        if (content && content.contains(target))
          return { el: document.scrollingElement || document.documentElement, axis: 'y', target: content, maxPull: 104, page: true };
        return null;
      }
      function resolveScroller(target) {
        if (!target || !target.closest) return null;
        if (target.closest('input,select,textarea,iframe,[contenteditable="true"],.lightbox,.lb-scrub,.bi-name-wrap')) return null;
        var horiz = target.closest('.strip,.room-chips');
        if (horiz) return { el: horiz, axis: 'x', target: horiz, maxPull: 84 };
        return verticalConfig(target);
      }
      function metrics(cfg) {
        if (cfg.axis === 'x')
          return { scroll: cfg.el.scrollLeft, max: Math.max(0, cfg.el.scrollWidth - cfg.el.clientWidth) };
        var max = cfg.page
          ? Math.max(0, cfg.el.scrollHeight - window.innerHeight)
          : Math.max(0, cfg.el.scrollHeight - cfg.el.clientHeight);
        return { scroll: cfg.el.scrollTop, max: max };
      }
      function setScroll(cfg, value) {
        if (cfg.axis === 'x') cfg.el.scrollLeft = value; else cfg.el.scrollTop = value;
      }
      function applyVisual(cfg, visual) {
        cfg.target.classList.add('bi-elastic-active');
        cfg.target.style.setProperty(cfg.axis === 'x' ? '--bi-pull-x' : '--bi-pull-y', visual.toFixed(1) + 'px');
      }
      function clearVisual(cfg) {
        cfg.target.classList.remove('bi-elastic-active');
        cfg.target.style.removeProperty('--bi-pull-x');
        cfg.target.style.removeProperty('--bi-pull-y');
      }
      document.addEventListener('touchstart', function (e) {
        if (reducedMq.matches || e.touches.length !== 1) { g = null; return; }
        cancelMomentum();
        var cfg = resolveScroller(e.target);
        if (!cfg) { g = null; return; }
        var startRaw = 0;
        if (spring && spring.target === cfg.target) {
          var s = cancelSpring(false);
          startRaw = M.inverseResist(s.x, cfg.maxPull);
        } else cancelSpring(true);
        var t = e.touches[0], m = metrics(cfg);
        g = {
          cfg: cfg, target: e.target, startX: t.clientX, startY: t.clientY,
          lastX: t.clientX, lastY: t.clientY, lastT: performance.now(),
          axisLocked: false, dead: false,
          state: { raw: startRaw, scroll: m.scroll, maxScroll: m.max, manual: false },
          visual: M.resist(startRaw, cfg.maxPull),
          maxVisual: Math.abs(M.resist(startRaw, cfg.maxPull)),
          velocity: 0, raf: 0, pending: null
        };
        if (startRaw) applyVisual(cfg, g.visual);
      }, { passive: true });
      function scheduleApply(gesture, visual) {
        gesture.pending = visual;
        if (gesture.raf) return;
        gesture.raf = requestAnimationFrame(function () {
          gesture.raf = 0;
          if (gesture.pending !== null) applyVisual(gesture.cfg, gesture.pending);
          gesture.pending = null;
        });
      }
      document.addEventListener('touchmove', function (e) {
        if (!g || g.dead || e.touches.length !== 1) return;
        var t = e.touches[0];
        var dxTotal = t.clientX - g.startX, dyTotal = t.clientY - g.startY;
        if (!g.axisLocked) {
          if (Math.max(Math.abs(dxTotal), Math.abs(dyTotal)) < 7) return;
          var horizontal = Math.abs(dxTotal) > Math.abs(dyTotal) * 1.15;
          var vertical = Math.abs(dyTotal) > Math.abs(dxTotal) * 1.15;
          if (g.cfg.axis === 'x' && vertical) {
            var vert = verticalConfig(g.target);
            if (!vert) { g.dead = true; return; }
            clearVisual(g.cfg); g.cfg = vert;
            var m = metrics(vert);
            g.state = { raw: 0, scroll: m.scroll, maxScroll: m.max, manual: false };
            g.axisLocked = true;
          } else if (g.cfg.axis === 'y' && horizontal) { g.dead = true; return; }
          else if (horizontal || vertical) g.axisLocked = true;
          else return;
          g.lastX = t.clientX; g.lastY = t.clientY; g.lastT = performance.now();
          return;
        }
        var now = performance.now(), dt = Math.max(1, now - g.lastT);
        var delta = g.cfg.axis === 'x' ? t.clientX - g.lastX : t.clientY - g.lastY;
        g.lastX = t.clientX; g.lastY = t.clientY; g.lastT = now;
        if (!delta) return;
        g.velocity = g.velocity * .65 + (delta / dt) * .35;
        if (!g.state.manual && g.state.raw === 0) {
          var mm = metrics(g.cfg);
          g.state.scroll = mm.scroll; g.state.maxScroll = mm.max;
        }
        var next = M.pullStep(g.state, delta);
        g.state = next;
        if (next.prevent) {
          e.preventDefault();
          if (next.manual || next.raw !== 0) setScroll(g.cfg, next.scroll);
        }
        g.visual = M.resist(next.raw, g.cfg.maxPull);
        g.maxVisual = Math.max(g.maxVisual, Math.abs(g.visual));
        if (next.raw !== 0 || g.visual !== 0) scheduleApply(g, g.visual);
        else if (g.pending !== null || g.cfg.target.classList.contains('bi-elastic-active')) scheduleApply(g, 0);
      }, { passive: false });
      function release(cancelled) {
        if (!g) return;
        var gesture = g; g = null;
        if (gesture.raf) cancelAnimationFrame(gesture.raf);
        var cfg = gesture.cfg, state = gesture.state;
        if (gesture.maxVisual > 14) suppressClickUntil = Date.now() + 420;
        if (reducedMq.matches) { clearVisual(cfg); return; }
        if (state.raw !== 0 || gesture.visual !== 0) {
          var x = M.resist(state.raw, cfg.maxPull);
          var v = cancelled ? 0 : Math.max(-900, Math.min(900, gesture.velocity * 1000 * .42));
          startSpring(function (val) { applyVisual(cfg, val); },
            function () { clearVisual(cfg); }, x, v, cfg.target);
          return;
        }
        clearVisual(cfg);
        if (!cancelled && state.manual && Math.abs(gesture.velocity) > .32) {
          var scrollV = -gesture.velocity, last = performance.now();
          var m = { raf: 0 }; momentum = m;
          var frame = function (now) {
            if (momentum !== m) return;
            var dt = Math.min(32, now - last); last = now;
            scrollV *= Math.exp(-dt / 300);
            var cur = metrics(cfg);
            var wanted = cur.scroll + scrollV * dt;
            var clamped = Math.max(0, Math.min(cur.max, wanted));
            setScroll(cfg, clamped);
            if (clamped !== wanted && Math.abs(scrollV) > .25) {
              momentum = null;
              var pull = -Math.sign(scrollV) * Math.min(34, Math.abs(scrollV) * 16);
              startSpring(function (val) { applyVisual(cfg, val); },
                function () { clearVisual(cfg); }, pull, 0, cfg.target);
              return;
            }
            if (Math.abs(scrollV) < .02) { momentum = null; return; }
            m.raf = requestAnimationFrame(frame);
          };
          m.raf = requestAnimationFrame(frame);
        }
      }
      document.addEventListener('touchend', function () { release(false); }, { passive: true });
      document.addEventListener('touchcancel', function () { release(true); }, { passive: true });

      /* Esc fecha grade/lightbox (já fechava) e o foco volta pra quem
       * abriu; fechar no botão também devolve o foco. */
      var opener = null;
      document.addEventListener('click', function (e) {
        var t = e.target.closest && e.target.closest('#gallery-open,[data-room],#photo-count,#hero,[data-lb]');
        if (t && !t.closest('.photo-grid,.lightbox')) opener = t;
        if (e.target.closest && e.target.closest('#photo-grid-close,#lightbox-close,#lightbox-close-bottom')) {
          var back = opener;
          setTimeout(function () {
            if (back && back.isConnected && back.focus) {
              try { back.focus({ preventScroll: true }); } catch (err) {}
            }
          }, 60);
        }
      }, true);
      document.addEventListener('keydown', function (e) {
        if (e.key !== 'Escape' || !opener) return;
        var back = opener;
        setTimeout(function () {
          if (back && back.isConnected && back.focus &&
              !document.querySelector('.photo-grid.open,.lightbox.open')) {
            try { back.focus({ preventScroll: true }); } catch (err) {}
          }
        }, 60);
      });
    })();

    function store(kind, key) {
      try { return window[kind].getItem(key) || ''; } catch (e) { return ''; }
    }
    function save(kind, key, value) {
      try { window[kind].setItem(key, value); } catch (e) {}
    }
    function newId() {
      if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
      return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function (c) {
        var r = Math.random() * 16 | 0;
        return (c === 'x' ? r : (r & 0x3 | 0x8)).toString(16);
      });
    }
    var visitorId = store('localStorage', 'bancoimob:visitor-id');
    if (!visitorId) { visitorId = newId(); save('localStorage', 'bancoimob:visitor-id', visitorId); }
    var sessionId = store('sessionStorage', 'bancoimob:session-id');
    if (!sessionId) { sessionId = newId(); save('sessionStorage', 'bancoimob:session-id', sessionId); }
    var qs = new URLSearchParams(location.search);
    /* Nome informado voluntariamente na caixinha (Ok salva, Cancel não). */
    var visitorName = store('localStorage', 'bancoimob:visitor-name').replace(/\s+/g, ' ').trim().slice(0, 80);

    var ua = navigator.userAgent || '';
    function browserName() {
      if (/Edg\//.test(ua)) return 'Edge';
      if (/OPR\/|Opera/.test(ua)) return 'Opera';
      if (/SamsungBrowser/.test(ua)) return 'Samsung Internet';
      if (/CriOS|Chrome\//.test(ua)) return 'Chrome';
      if (/FxiOS|Firefox\//.test(ua)) return 'Firefox';
      if (/Safari\//.test(ua)) return 'Safari';
      return 'Outro';
    }
    function osName() {
      if (/Android/i.test(ua)) return 'Android';
      if (/iPhone|iPad|iPod/i.test(ua)) return 'iOS';
      if (/Windows/i.test(ua)) return 'Windows';
      if (/Mac OS X|Macintosh/i.test(ua)) return 'macOS';
      if (/Linux/i.test(ua)) return 'Linux';
      return 'Outro';
    }
    function deviceType() {
      if (/iPad|Tablet|PlayBook|Silk/i.test(ua) || (/Android/i.test(ua) && !/Mobile/i.test(ua))) return 'tablet';
      if (/Mobi|iPhone|iPod|Android.*Mobile|Windows Phone/i.test(ua)) return 'celular';
      return 'pc';
    }
    function utm(key) { return String(qs.get(key) || '').slice(0, 120); }
    var referrer = '';
    try {
      if (document.referrer) {
        var r = new URL(document.referrer);
        referrer = (r.origin + r.pathname).slice(0, 300);
      }
    } catch (e) {}
    var context = {
      imovel_id: imovelId,
      visitor_id: visitorId,
      session_id: sessionId,
      referrer: referrer,
      device_type: deviceType(),
      browser: browserName(),
      os: osName(),
      language: String(navigator.language || '').slice(0, 20),
      screen_width: Math.min(10000, screen.width || 0),
      screen_height: Math.min(10000, screen.height || 0),
      utm_source: utm('utm_source'),
      utm_medium: utm('utm_medium'),
      utm_campaign: utm('utm_campaign'),
      corretor: qs.get('corretor') || '',
      visitor_name: visitorName,
      /* Equipe logada neste aparelho (Andre/Érica): visita não vira push. */
      equipe: (function () {
        try {
          var ids = JSON.parse(store('localStorage', 'bancoimob:equipe-visitor-ids') || '[]');
          if (Array.isArray(ids) && ids.indexOf(visitorId) !== -1) return true;
          for (var i = 0; i < localStorage.length; i++) {
            var k = localStorage.key(i);
            if (k && /^sb-.+-auth-token$/.test(k) && (localStorage.getItem(k) || '').indexOf('access_token') !== -1) return true;
          }
        } catch (e) {}
        return false;
      })()
    };

    var queue = [];
    function send(events) {
      if (!events.length) return;
      var body = JSON.stringify({ events: events });
      try {
        if (navigator.sendBeacon && navigator.sendBeacon('/api/preview', new Blob([body], { type: 'application/json' }))) return;
      } catch (e) {}
      try {
        fetch('/api/preview', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: body, keepalive: true }).catch(function () {});
      } catch (e) {}
    }
    function flush() {
      if (!queue.length) return;
      var events = queue.splice(0, queue.length);
      send(events);
    }
    function push(type, extra) {
      var event = { type: type };
      for (var k in context) event[k] = context[k];
      if (extra) for (var j in extra) event[j] = extra[j];
      queue.push(event);
    }

    /* Tempo ativo: só conta com a aba visível. */
    var activeMs = 0;
    var visibleSince = document.visibilityState === 'visible' ? Date.now() : null;
    function activeSeconds() {
      var ms = activeMs + (visibleSince ? Date.now() - visibleSince : 0);
      return Math.min(86400, Math.round(ms / 1000));
    }

    /* Rolagem: maior % alcançado + seções vistas. */
    var maxScroll = 0;
    var sections = {};
    function sectionElements() {
      var out = [];
      var seen = {};
      document.querySelectorAll('[data-track-section]').forEach(function (el) {
        var name = el.getAttribute('data-track-section');
        if (name && !seen[name]) { seen[name] = true; out.push([name, el]); }
      });
      if (!seen.fotos) {
        var gallery = document.querySelector('#gallery-open');
        if (gallery) out.push(['fotos', gallery.closest('section') || gallery]);
      }
      if (!seen.descricao) {
        var desc = document.querySelector('.description');
        if (desc) out.push(['descricao', desc.closest('section') || desc]);
      }
      var footer = document.querySelector('.footer, footer');
      if (footer) out.push(['fim', footer]);
      return out;
    }
    /* Atividade estilo Shopify: tempo visível por seção do anúncio
     * (fotos, comodidades, descrição, avaliações, corretor). Só
     * comportamento dentro do anúncio, sem dado pessoal novo. */
    var sectionMs = {};
    var sectionTotals = {};
    var photoDwellTotals = {};
    var sectionVisibleSince = {};
    function sectionTick() {
      var now = Date.now();
      Object.keys(sectionVisibleSince).forEach(function (name) {
        if (sectionVisibleSince[name]) {
          sectionMs[name] = (sectionMs[name] || 0) + (now - sectionVisibleSince[name]);
          sectionVisibleSince[name] = document.visibilityState === 'visible' ? now : null;
        }
      });
    }
    function flushActivity() {
      sectionTick();
      Object.keys(sectionMs).forEach(function (name) {
        var seconds = Math.round(sectionMs[name] / 1000);
        if (seconds >= 2) {
          push('section_time', { detalhe: name, duration_seconds: seconds, sections: [name], scroll_pct: maxScroll });
          sectionTotals[name] = (sectionTotals[name] || 0) + seconds;
          sectionMs[name] = 0;
        }
      });
      flushPhotoDwell(true);
    }
    if (window.IntersectionObserver) {
      var sectionObserver = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          var name = entry.target.getAttribute('data-track-section');
          if (!name) return;
          sectionTick();
          if (entry.isIntersecting && entry.intersectionRatio >= 0.3) {
            sections[name] = true;
            if (!sectionVisibleSince[name] && document.visibilityState === 'visible') sectionVisibleSince[name] = Date.now();
          } else {
            sectionVisibleSince[name] = null;
          }
        });
      }, { threshold: [0, 0.3, 0.6] });
      document.querySelectorAll('[data-track-section]').forEach(function (el) { sectionObserver.observe(el); });
    }
    /* Foto onde a pessoa parou no slider + tempo nela. */
    var photoDwell = null;
    var ROOM_BY_LABEL = { 'Fachada': 'fachada', 'Piscina': 'piscina', 'Sala': 'sala', 'Cozinha': 'cozinha', 'Quarto': 'quarto', 'Suíte': 'suite', 'Banheiro': 'banheiro', 'Varanda': 'varanda', 'Churrasqueira': 'churrasqueira', 'Sauna': 'sauna', 'Área externa': 'area-externa', 'Garagem': 'garagem', 'Vista': 'vista', 'Outros': 'outros' };
    function flushPhotoDwell(keepCurrent) {
      if (!photoDwell) return;
      var seconds = Math.round((Date.now() - photoDwell.since) / 1000);
      if (seconds >= 2) {
        var extra = { max_photo_index: photoDwell.index + 1, photo_total: photoDwell.total, duration_seconds: seconds };
        if (photoDwell.ambiente) extra.ambiente = photoDwell.ambiente;
        photoDwellTotals[photoDwell.index] = (photoDwellTotals[photoDwell.index] || 0) + seconds;
        push('photo_view', extra);
      }
      photoDwell = keepCurrent ? { index: photoDwell.index, total: photoDwell.total, ambiente: photoDwell.ambiente, since: Date.now() } : null;
    }
    /* Faixa horizontal: registra navegação mesmo sem tocar em uma foto.
     * O tempo é medido na foto visível; a navegação só é aceita após gesto
     * real do visitante, nunca por rolagem automática do anúncio. */
    var galleryTrack = document.querySelector('#gallery-track');
    var galleryUserIntent = false;
    var galleryNavTimer = null;
    var galleryLastIndex = -1;
    function activeGalleryPhoto() {
      if (!galleryTrack) return null;
      var rect = galleryTrack.getBoundingClientRect();
      var center = rect.left + rect.width / 2;
      var figures = Array.prototype.filter.call(galleryTrack.querySelectorAll('figure[data-lb]'), function (figure) { return !figure.hidden; });
      if (!figures.length) return null;
      var best = null, bestDistance = Infinity;
      figures.forEach(function (figure) {
        var box = figure.getBoundingClientRect();
        var visible = Math.min(box.right, rect.right) - Math.max(box.left, rect.left);
        if (visible <= 0) return;
        var distance = Math.abs((box.left + box.right) / 2 - center);
        if (distance < bestDistance) { bestDistance = distance; best = figure; }
      });
      if (!best) return null;
      var index = Number(best.dataset.lb);
      if (!Number.isFinite(index) || index < 0) return null;
      var total = figures.length + 1;
      return { index: index, total: total, ambiente: best.dataset.ambiente || '' };
    }
    function beginGalleryIntent() {
      galleryUserIntent = true;
      if (galleryLastIndex < 0) {
        var first = activeGalleryPhoto();
        if (first) {
          galleryLastIndex = first.index;
          notePhoto(first.index, first.total);
          if (!photoDwell) photoDwell = { index: first.index, total: first.total, ambiente: first.ambiente, since: Date.now() };
        }
      }
    }
    if (galleryTrack) {
      galleryTrack.addEventListener('pointerdown', beginGalleryIntent, { passive: true });
      galleryTrack.addEventListener('touchstart', beginGalleryIntent, { passive: true });
      galleryTrack.addEventListener('wheel', beginGalleryIntent, { passive: true });
      galleryTrack.addEventListener('scroll', function () {
        if (!galleryUserIntent) return;
        if (galleryNavTimer) clearTimeout(galleryNavTimer);
        galleryNavTimer = setTimeout(function () {
          galleryNavTimer = null;
          galleryUserIntent = false;
          var active = activeGalleryPhoto();
          if (!active || active.index === galleryLastIndex) return;
          flushPhotoDwell(false);
          galleryLastIndex = active.index;
          notePhoto(active.index, active.total);
          photoDwell = { index: active.index, total: active.total, ambiente: active.ambiente, since: Date.now() };
          var nav = { max_photo_index: active.index + 1, photo_total: active.total };
          if (active.ambiente) nav.ambiente = active.ambiente;
          push('slider_nav', nav);
          flush();
        }, 500);
      }, { passive: true });
    }
    function exitReportDetail() {
      var sectionNames = { fotos: 'Fotos', descricao: 'Descrição', comodidades: 'Comodidades', calendario: 'Calendário', avaliacoes: 'Avaliações', corretor: 'Corretor', fim: 'Rodapé' };
      var topSection = Object.keys(sectionTotals).sort(function (a, b) { return sectionTotals[b] - sectionTotals[a]; })[0];
      var topPhotoKey = Object.keys(photoDwellTotals).sort(function (a, b) { return photoDwellTotals[b] - photoDwellTotals[a]; })[0];
      var parts = [];
      if (topSection) parts.push('Mais tempo: ' + (sectionNames[topSection] || topSection) + ' (' + sectionTotals[topSection] + 's)');
      if (topPhotoKey != null) parts.push('Foto ' + (Number(topPhotoKey) + 1) + ' (' + photoDwellTotals[topPhotoKey] + 's)');
      return parts.join(' · ').slice(0, 180);
    }
    function measureScroll() {
      var doc = document.documentElement;
      var total = Math.max(doc.scrollHeight, document.body ? document.body.scrollHeight : 0);
      var seen = window.scrollY + window.innerHeight;
      var pct = total > 0 ? Math.min(100, Math.round(seen / total * 100)) : 100;
      if (pct > maxScroll) maxScroll = pct;
      sectionElements().forEach(function (pair) {
        try {
          var rect = pair[1].getBoundingClientRect();
          if (rect.top < window.innerHeight * 0.85) sections[pair[0]] = true;
        } catch (e) {}
      });
      if (maxScroll >= 92) sections.fim = true;
    }
    var scrollQueued = false;
    window.addEventListener('scroll', function () {
      if (scrollQueued) return;
      scrollQueued = true;
      requestAnimationFrame(function () { scrollQueued = false; measureScroll(); });
    }, { passive: true });
    window.addEventListener('resize', measureScroll, { passive: true });

    /* Fotos: maior índice alcançado + quantidade distinta aberta
     * (hero, lightbox, grade e mosaico). */
    var maxPhoto = 0;
    var galleryClicks = 0;
    var photoTotal = 0;
    var viewedPhotos = {};
    /* Slider: índice atual da legenda, para detectar navegação
     * (Próxima/Anterior, deslize, barrinha, teclado) sem confundir
     * com a abertura. */
    var sliderCaptionIndex = -1;
    var sliderNavTimer = null;
    var sliderNavPending = null;
    function notePhoto(index, total) {
      if (Number.isFinite(index) && index >= 0) {
        maxPhoto = Math.max(maxPhoto, index + 1);
        viewedPhotos[index] = true;
      }
      if (Number.isFinite(total) && total > 0) photoTotal = Math.max(photoTotal, total);
    }
    function viewedPhotoCount() { return Object.keys(viewedPhotos).length; }
    /* Cliques só nos elementos que já existem; nenhum botão é criado. */
    function clickType(event) {
      var el = event.target.closest && event.target.closest('a,button,summary,[role="button"],[data-share],[data-copy-link],[data-expand],[data-location],[data-availability]');
      if (!el || el.id === 'gallery-open' || el.id === 'photo-count') return '';
      var href = String((el.getAttribute && el.getAttribute('href')) || '').toLowerCase();
      var label = String(((el.getAttribute && (el.getAttribute('aria-label') || el.getAttribute('title'))) || el.textContent || ''))
        .toLowerCase().replace(/\s+/g, ' ').trim();
      if (el.hasAttribute('data-share') || el.hasAttribute('data-copy-link') || /compartilhar|copiar link/.test(label)) return 'share_click';
      if (el.hasAttribute('data-location') || /^geo:/.test(href) || /(google\.[^/]+\/maps|maps\.google|goo\.gl\/maps|waze\.com)/.test(href) || /ver localiza|abrir (o )?mapa|como chegar/.test(label)) return 'location_click';
      if (/^tel:/.test(href)) return 'phone_click';
      if (/(wa\.me|api\.whatsapp|whatsapp\.com\/send)/.test(href) || /^mailto:/.test(href)) return 'contact_click';
      if (el.hasAttribute('data-availability') || /consultar disponibilidade|ver disponibilidade|checar datas/.test(label)) return 'availability_click';
      if (el.tagName === 'SUMMARY' || el.hasAttribute('data-expand') || el.hasAttribute('aria-expanded') || /^(ver mais|mostrar mais|expandir|ler mais)\b/.test(label)) return 'expand_click';
      return '';
    }
    document.addEventListener('click', function (event) {
      /* Double tap pra curtir segura o primeiro toque na foto por
       * 280ms; se vier o segundo, curte sem abrir o slider. */
      if (handlePhotoTap(event)) return;
      /* Tocar numa foto (mosaico, faixa ou grade da galeria) abre o
       * slider: registra a abertura, com o cômodo quando a foto é de
       * um cômodo ou a grade está filtrada por cômodo. */
      var figure = event.target.closest && event.target.closest('[data-lb],[data-grid-lb]');
      if (figure) {
        var globalIndex = Number(figure.dataset.lb != null ? figure.dataset.lb : figure.dataset.gridLb);
        var viewIndex = figure.dataset.gridPos != null ? Number(figure.dataset.gridPos) : globalIndex;
        notePhoto(globalIndex, 0);
        var sliderExtra = snapshot();
        sliderExtra.max_photo_index = (Number.isFinite(viewIndex) ? viewIndex : 0) + 1;
        var figureRoom = figure.dataset.gridRoom || figure.dataset.ambiente || '';
        if (figureRoom) sliderExtra.ambiente = figureRoom;
        push('slider_open', sliderExtra);
        flush();
        return;
      }
      if (event.target.closest && event.target.closest('#photo-count')) {
        notePhoto(0, 0);
        var counterExtra = snapshot();
        counterExtra.max_photo_index = 1;
        push('counter_click', counterExtra);
        flush();
        return;
      }
      /* Tocar no hero/capa também abre o slider. */
      if (event.target.closest && event.target.closest('#hero') &&
          !event.target.closest('[data-reactions]') &&
          !event.target.closest('.bi-heart-btn')) {
        notePhoto(0, 0);
        var heroExtra = snapshot();
        heroExtra.max_photo_index = 1;
        push('slider_open', heroExtra);
        flush();
        return;
      }
      if (event.target.closest && event.target.closest('#reserve-btn')) {
        push('reserve_click', snapshot());
        flush();
        return;
      }
      var amenityBtn = event.target.closest && event.target.closest('[data-amenity-room]');
      if (amenityBtn) {
        push('amenity_click', { detalhe: String(amenityBtn.dataset.amenity || '').slice(0, 80), ambiente: amenityBtn.dataset.amenityRoom, scroll_pct: maxScroll });
        flush();
        return;
      }
      var roomBtn = event.target.closest && event.target.closest('[data-room]');
      if (roomBtn) {
        var room = roomBtn.dataset.room;
        galleryClicks += 1;
        if (!room || room === '__all') {
          push('gallery_open', snapshot());
        } else {
          var roomExtra = snapshot();
          roomExtra.ambiente = room;
          push('room_click', roomExtra);
        }
        flush();
        return;
      }
      if (event.target.closest && event.target.closest('#gallery-open')) {
        galleryClicks += 1;
        push('gallery_open', snapshot());
        flush();
        return;
      }
      var type = clickType(event);
      if (type) {
        push(type, snapshot());
        flush();
      }
    }, true);
    function watchCaption() {
      var caption = document.querySelector('#lightbox-caption');
      if (!caption || caption.dataset.tracked) return;
      caption.dataset.tracked = '1';
      var box = document.querySelector('.lightbox, #lightbox');
      var read = function () {
        var m = String(caption.textContent || '').match(/(\d+)\s*\/\s*(\d+)/);
        if (!m) return;
        var index = Number(m[1]) - 1;
        var total = Number(m[2]);
        notePhoto(index, total);
        var roomMatch = String(caption.textContent || '').match(/·\s*(.+)$/);
        var roomSlug = roomMatch ? (ROOM_BY_LABEL[roomMatch[1].trim()] || '') : '';
        var boxOpenNow = Boolean(box && box.classList.contains('open'));
        if (boxOpenNow && (!photoDwell || photoDwell.index !== index)) {
          flushPhotoDwell(false);
          photoDwell = { index: index, total: total, ambiente: roomSlug, since: Date.now() };
        } else if (!boxOpenNow && photoDwell) {
          flushPhotoDwell(false);
        }
        var isOpen = Boolean(box && box.classList.contains('open'));
        if (!isOpen) { sliderCaptionIndex = -1; return; }
        if (sliderCaptionIndex >= 0 && index !== sliderCaptionIndex) {
          /* Navegou no slider: um evento por parada (arrastar a
           * barrinha gera vários índices; espera assentar). */
          if (sliderNavTimer) clearTimeout(sliderNavTimer);
          sliderNavPending = { index: index, total: total };
          sliderNavTimer = setTimeout(function () {
            sliderNavTimer = null;
            var pending = sliderNavPending;
            sliderNavPending = null;
            if (!pending) return;
            var navExtra = snapshot();
            navExtra.max_photo_index = pending.index + 1;
            navExtra.photo_total = pending.total;
            push('slider_nav', navExtra);
            flush();
          }, 700);
        }
        sliderCaptionIndex = index;
      };
      read();
      if (window.MutationObserver) {
        new MutationObserver(read).observe(caption, { childList: true, characterData: true, subtree: true });
        /* Fechar o slider zera a base: reabrir noutra foto é abertura,
         * não navegação. */
        if (box) new MutationObserver(function () {
          if (!box.classList.contains('open')) {
            sliderCaptionIndex = -1;
            /* Fechou logo depois de navegar: grava a navegação já. */
            if (sliderNavTimer) { clearTimeout(sliderNavTimer); sliderNavTimer = null; }
            if (sliderNavPending) {
              var navExtra = snapshot();
              navExtra.max_photo_index = sliderNavPending.index + 1;
              navExtra.photo_total = sliderNavPending.total;
              sliderNavPending = null;
              push('slider_nav', navExtra);
              flush();
            }
          } else {
            read();
          }
        }).observe(box, { attributes: true, attributeFilter: ['class'] });
      }
    }

    function snapshot() {
      measureScroll();
      return {
        duration_seconds: activeSeconds(),
        scroll_pct: maxScroll,
        sections: Object.keys(sections),
        max_photo_index: maxPhoto,
        photo_total: photoTotal,
        photos_viewed: viewedPhotoCount()
      };
    }
    var lastSnapshotKey = '';
    function pushEngagement(force) {
      var snap = snapshot();
      var key = [snap.duration_seconds, snap.scroll_pct, snap.max_photo_index, snap.photos_viewed, snap.sections.join(',')].join('|');
      if (!force && key === lastSnapshotKey) return;
      lastSnapshotKey = key;
      push('engagement', snap);
    }

    /* Like/dislike + coração: mutuamente exclusivos, removíveis,
     * persistem por visitante+imóvel no localStorage (mesma chave de
     * sempre); cada gesto vira evento distinto na mesma tabela de
     * acessos (like_click/dislike_click/reaction_remove) — sem SQL
     * novo. O coração pequeno e o double tap na foto mexem no mesmo
     * estado dos botões Gostei/Não gostei. */
    var reactionKey = 'bancoimob:reaction:' + imovelId;
    var reactionCurrent = store('localStorage', reactionKey);
    if (reactionCurrent !== 'like' && reactionCurrent !== 'dislike') reactionCurrent = '';
    var HEART_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"/></svg>';
    function paintReactions() {
      document.querySelectorAll('[data-reaction]').forEach(function (b) {
        var on = b.dataset.reaction === reactionCurrent;
        b.classList.toggle('is-active', on);
        b.setAttribute('aria-pressed', on ? 'true' : 'false');
      });
      document.querySelectorAll('.bi-heart-btn').forEach(function (b) {
        var on = reactionCurrent === 'like';
        b.classList.toggle('is-liked', on);
        b.setAttribute('aria-pressed', on ? 'true' : 'false');
        b.setAttribute('aria-label', on ? 'Descurtir este imóvel' : 'Curtir este imóvel');
      });
    }
    function setReaction(value) {
      var type;
      if (reactionCurrent === value) { reactionCurrent = ''; type = 'reaction_remove'; }
      else { reactionCurrent = value; type = value === 'like' ? 'like_click' : 'dislike_click'; }
      try {
        if (reactionCurrent) localStorage.setItem(reactionKey, reactionCurrent);
        else localStorage.removeItem(reactionKey);
      } catch (e) {}
      paintReactions();
      push(type, snapshot());
      flush();
    }
    function wireReactions() {
      var wrap = document.querySelector('[data-reactions]');
      if (!wrap || wrap.dataset.wired) return;
      wrap.dataset.wired = '1';
      paintReactions();
      wrap.addEventListener('click', function (event) {
        var btn = event.target.closest && event.target.closest('[data-reaction]');
        if (!btn) return;
        event.stopPropagation();
        setReaction(btn.dataset.reaction);
      });
    }
    /* Pedido de opinião no gesto de voltar: pequeno, opcional e sem
     * impedir a saída. Se a pessoa pular, segue para a página anterior. */
    var exitFeedbackShown = false;
    var exitFeedbackDone = false;
    var exitBackPending = false;
    function showExitFeedback() {
      if (exitFeedbackShown || exitFeedbackDone) return;
      exitFeedbackShown = true;
      var bar = document.createElement('div');
      bar.className = 'bi-exit-feedback';
      bar.setAttribute('role', 'dialog');
      bar.setAttribute('aria-label', 'Avaliação opcional do anúncio');
      bar.innerHTML = '<span>Gostou do anúncio? <small>(opcional)</small></span><button type="button" data-exit-feedback="like">Gostei</button><button type="button" data-exit-feedback="dislike">Não gostei</button><button type="button" class="bi-exit-skip">Pular</button>';
      document.body.appendChild(bar);
      bar.addEventListener('click', function (event) {
        var choice = event.target.closest && event.target.closest('[data-exit-feedback]');
        if (choice) {
          if (reactionCurrent !== choice.dataset.exitFeedback) setReaction(choice.dataset.exitFeedback);
          exitFeedbackDone = true;
          bar.remove();
          if (exitBackPending) history.go(-2);
          return;
        }
        if (event.target.closest && event.target.closest('.bi-exit-skip')) {
          exitFeedbackDone = true;
          bar.remove();
          if (exitBackPending) history.go(-2);
        }
      });
    }
    try {
      history.pushState({ bancoimobExitGuard: true }, '', location.href);
      window.addEventListener('popstate', function () {
        if (exitFeedbackDone) return;
        exitBackPending = true;
        try { history.pushState({ bancoimobExitGuard: true }, '', location.href); } catch (e) {}
        showExitFeedback();
      });
    } catch (e) {}
    /* Coração pequeno tocável: no canto da capa e no slider. Curte e
     * descurte (o double tap, não: ele só curte). */
    function heartCss() {
      if (document.querySelector('#bi-heart-css')) return;
      var style = document.createElement('style');
      style.id = 'bi-heart-css';
      style.textContent =
        '#hero,[data-lb],[data-grid-lb],#lightbox-img{touch-action:manipulation}' +
        '.bi-heart-btn{position:absolute;z-index:5;top:14px;right:14px;width:46px;height:46px;border-radius:50%;border:1px solid rgba(255,255,255,.55);background:rgba(10,20,34,.45);backdrop-filter:blur(8px);display:grid;place-items:center;cursor:pointer;padding:0;-webkit-tap-highlight-color:transparent;transition:transform .15s ease,background-color .2s ease}' +
        '.bi-heart-btn svg{width:23px;height:23px;fill:none;stroke:#fff;stroke-width:1.9;stroke-linejoin:round;transition:fill .2s ease,stroke .2s ease}' +
        '.bi-heart-btn:active{transform:scale(.9)}' +
        '.bi-heart-btn.is-liked{background:rgba(247,245,239,.92);border-color:#b49350}' +
        '.bi-heart-btn.is-liked svg{fill:#b49350;stroke:#b49350}' +
        '.bi-heart-btn.bi-heart-lb{position:absolute;top:14px;left:14px;right:auto;z-index:10}' +
        '.bi-heart-burst{position:fixed;z-index:220;width:96px;height:96px;margin:-48px 0 0 -48px;pointer-events:none}' +
        '.bi-heart-burst>svg{width:100%;height:100%;fill:#fff;filter:drop-shadow(0 10px 26px rgba(8,19,34,.5));animation:bi-heart-pop .85s cubic-bezier(.22,1.36,.36,1) forwards}' +
        '.bi-heart-burst i{position:absolute;left:50%;top:50%;width:8px;height:8px;margin:-4px;border-radius:50%;background:#e8d6aa;animation:bi-heart-particle .7s ease-out forwards}' +
        '@keyframes bi-heart-pop{0%{opacity:0;transform:scale(.2) rotate(-14deg)}28%{opacity:1;transform:scale(1.18) rotate(4deg)}45%{transform:scale(1) rotate(0)}72%{opacity:1;transform:scale(1.04) translateY(-6px)}100%{opacity:0;transform:scale(1.12) translateY(-26px)}}' +
        '@keyframes bi-heart-particle{0%{opacity:1;transform:translate(0,0) scale(1)}100%{opacity:0;transform:translate(var(--dx),var(--dy)) scale(.35)}}' +
        '@media (prefers-reduced-motion:reduce){.bi-heart-burst>svg{animation:bi-heart-fade .3s ease forwards}.bi-heart-burst i{display:none}@keyframes bi-heart-fade{from{opacity:0}to{opacity:0}}}';
      document.head.appendChild(style);
    }
    function makeHeartBtn(extraClass) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'bi-heart-btn' + (extraClass ? ' ' + extraClass : '');
      b.innerHTML = HEART_SVG;
      b.addEventListener('click', function (event) {
        event.preventDefault();
        event.stopPropagation();
        setReaction('like');
        if (reactionCurrent === 'like' && b.animate &&
            !(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches)) {
          b.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.22,.86)', offset: .4 }, { transform: 'scale(1)' }],
            { duration: 320, easing: 'cubic-bezier(.22,1.36,.36,1)' });
        }
      });
      return b;
    }
    function wireHeart() {
      heartCss();
      var hero = document.querySelector('#hero');
      if (hero && !hero.querySelector('.bi-heart-btn')) hero.appendChild(makeHeartBtn(''));
      var lb = document.querySelector('#lightbox');
      if (lb && !lb.querySelector('.bi-heart-btn')) lb.appendChild(makeHeartBtn('bi-heart-lb'));
      paintReactions();
    }
    /* Coração grande explodindo no ponto do toque, estilo Instagram. */
    function heartBurst(x, y) {
      var el = document.createElement('div');
      el.className = 'bi-heart-burst';
      el.style.left = x + 'px';
      el.style.top = y + 'px';
      var particles = '';
      for (var k = 0; k < 6; k++) {
        var angle = (Math.PI * 2 * k) / 6 + 0.4;
        particles += '<i style="--dx:' + Math.round(Math.cos(angle) * 64) + 'px;--dy:' +
          Math.round(Math.sin(angle) * 64) + 'px"></i>';
      }
      el.innerHTML = HEART_SVG + particles;
      document.body.appendChild(el);
      setTimeout(function () { el.remove(); }, 900);
    }
    function likeFromDoubleTap(x, y) {
      heartBurst(x, y);
      try { if (navigator.vibrate) navigator.vibrate(12); } catch (e) {}
      /* Double tap só curte, nunca descurte; já curtido, só o efeito. */
      if (reactionCurrent !== 'like') setReaction('like');
      else paintReactions();
    }
    /* Double tap sem brigar com swipe/scroll: o clique que abre o
     * slider é segurado 280ms. Segundo toque na mesma foto = curte e
     * não abre. Sem segundo toque, o clique é refeito e abre como
     * sempre (single tap igual, só 280ms depois). Deslizar (passar
     * foto na faixa ou rolar a página) cancela o toque segurado. No
     * slider aberto, toque simples na foto não faz nada hoje, então
     * não segura: só detecta o segundo toque. */
    var pendingTap = null;
    var replayingTap = false;
    var lastLbTap = null;
    var lastPointerDown = null;
    document.addEventListener('pointerdown', function (event) {
      lastPointerDown = { x: event.clientX, y: event.clientY };
    }, true);
    document.addEventListener('touchmove', function (event) {
      if (!pendingTap || !event.touches.length) return;
      var dx = event.touches[0].clientX - pendingTap.x;
      var dy = event.touches[0].clientY - pendingTap.y;
      if (Math.abs(dx) > 12 || Math.abs(dy) > 12) {
        clearTimeout(pendingTap.timer);
        pendingTap = null;
      }
    }, { passive: true });
    function replayTap(el) {
      if (!el || !el.isConnected) return;
      replayingTap = true;
      try {
        el.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, view: window }));
      } finally { replayingTap = false; }
    }
    function photoSurface(event) {
      var t = event.target;
      if (!t.closest) return null;
      if (t.closest('[data-reactions],.bi-heart-btn,button,a,iframe,#photo-count,#gallery-open,.lb-scrub,.lightbox-bar,.photo-grid-head')) return null;
      var fig = t.closest('[data-lb],[data-grid-lb]');
      if (fig) return { el: fig, hold: true };
      var lbImg = t.closest('#lightbox-img');
      if (lbImg) return { el: lbImg, hold: false };
      var hero = t.closest('#hero');
      if (hero) return { el: hero, hold: true };
      return null;
    }
    function handlePhotoTap(event) {
      if (replayingTap) return false;
      var surf = photoSurface(event);
      if (!surf) return false;
      var x = event.clientX, y = event.clientY;
      /* Clique depois de arrastar (swipe/scroll) não é toque. */
      if (lastPointerDown && Math.hypot(x - lastPointerDown.x, y - lastPointerDown.y) > 24) {
        event.preventDefault();
        event.stopPropagation();
        return true;
      }
      if (!surf.hold) {
        var now = Date.now();
        if (lastLbTap && now - lastLbTap.t < 350 &&
            Math.hypot(x - lastLbTap.x, y - lastLbTap.y) < 70) {
          lastLbTap = null;
          event.preventDefault();
          event.stopPropagation();
          likeFromDoubleTap(x, y);
          return true;
        }
        lastLbTap = { t: now, x: x, y: y };
        return false;
      }
      event.preventDefault();
      event.stopPropagation();
      if (pendingTap && pendingTap.el === surf.el) {
        clearTimeout(pendingTap.timer);
        pendingTap = null;
        likeFromDoubleTap(x, y);
        return true;
      }
      if (pendingTap) { clearTimeout(pendingTap.timer); pendingTap = null; }
      pendingTap = {
        el: surf.el, x: x, y: y,
        timer: setTimeout(function () {
          var p = pendingTap;
          pendingTap = null;
          if (p) replayTap(p.el);
        }, 280)
      };
      return true;
    }
    function wire() {
      wireReactions();
      wireHeart();
      watchCaption();
      measureScroll();
      if (document.querySelector('#hero img, .hero-photo')) notePhoto(0, 0);
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', wire);
    else wire();
    /* O anúncio interno renderiza depois de buscar os dados. */
    if (window.MutationObserver) {
      var mo = new MutationObserver(function () { wire(); });
      mo.observe(document.documentElement, { childList: true, subtree: true });
      setTimeout(function () { mo.disconnect(); }, 30000);
    }

    /* Portão de entrada do nome, do jeito que o Andre pediu: a pessoa
     * precisa informar o nome para ver o anúncio, mas a tela convida em
     * vez de barrar — anúncio desfocado atrás, "Como podemos te
     * chamar?", botão grande "Ver o anúncio", sem Cancel, sem fechar
     * tocando fora e sem Esc. Primeiro nome basta (mínimo 2 letras).
     * O campo recebe foco ao aparecer para o navegador mostrar de
     * imediato a sugestão de preenchimento (autofill). Aparece ~1s após
     * abrir, só no anúncio público, com a aba visível e sem
     * galeria/lightbox aberta (espera fechar, tentando por até ~2min).
     * Quem já informou o nome nunca vê de novo; quem cancelou na
     * caixinha antiga vê o portão (chave de estado nova, v2, ignora o
     * dismissed antigo); aparelho marcado como equipe não vê. Se o
     * localStorage estiver bloqueado, a flag na sessionStorage evita
     * reabrir na mesma sessão depois de confirmar. */
    var nameBoxState = store('localStorage', 'bancoimob:name-box-v2');
    var nameBoxSessionDone = store('sessionStorage', 'bancoimob:name-box-v2');
    var nameBoxShown = false;
    function isTeamDevice() {
      try {
        var ids = JSON.parse(store('localStorage', 'bancoimob:equipe-visitor-ids') || '[]');
        return Array.isArray(ids) && ids.indexOf(visitorId) !== -1;
      } catch (e) { return false; }
    }
    function nameBoxEligible() {
      return Boolean(pathMatch) && !visitorName && !nameBoxState &&
        !nameBoxSessionDone && !nameBoxShown && !isTeamDevice();
    }
    var nameBoxPrevOverflow = null;
    function closeNameBox() {
      var wrap = document.querySelector('.bi-name-wrap');
      if (wrap) wrap.remove();
      document.removeEventListener('keydown', nameBoxKeys, true);
      if (nameBoxPrevOverflow) {
        document.documentElement.style.overflow = nameBoxPrevOverflow.doc;
        if (document.body) document.body.style.overflow = nameBoxPrevOverflow.body;
        nameBoxPrevOverflow = null;
      }
    }
    function nameBoxKeys(event) {
      /* Portão: Esc não fecha; Tab fica preso entre campo e botão. */
      if (event.key === 'Escape') { event.preventDefault(); return; }
      if (event.key !== 'Tab') return;
      var wrap = document.querySelector('.bi-name-wrap');
      if (!wrap) return;
      var input = wrap.querySelector('input');
      var okBtn = wrap.querySelector('.bi-name-ok');
      var focusables = okBtn && !okBtn.disabled ? [input, okBtn] : [input];
      var idx = focusables.indexOf(document.activeElement);
      event.preventDefault();
      var next = event.shiftKey
        ? focusables[(idx <= 0 ? focusables.length : idx) - 1]
        : focusables[(idx + 1) % focusables.length];
      try { next.focus({ preventScroll: true }); } catch (e) { try { next.focus(); } catch (e2) {} }
    }
    function showNameBox() {
      if (!nameBoxEligible() || document.visibilityState !== 'visible') return;
      if (document.querySelector('.lightbox.open, .photo-grid.open')) return;
      nameBoxShown = true;
      var style = document.createElement('style');
      style.textContent =
        '.bi-name-wrap{position:fixed;inset:0;z-index:120;display:flex;align-items:center;justify-content:center;padding:20px;background:rgba(9,15,23,.42);-webkit-backdrop-filter:blur(6px) saturate(1.1);backdrop-filter:blur(6px) saturate(1.1);animation:bi-name-fade .25s ease both}' +
        '.bi-name-card{width:min(380px,100%);background:#ffffff;color:#22303f;border:1px solid #e8e2d5;border-radius:20px;padding:26px 22px 20px;box-shadow:0 24px 60px rgba(8,19,34,.35);font-family:Arial,Helvetica,sans-serif;animation:bi-name-rise .3s ease both}' +
        '.bi-name-card label{display:block;font-size:21px;font-weight:700;line-height:1.25;color:#17345b;margin:0}' +
        '.bi-name-help{margin:8px 0 18px;font-size:14px;line-height:1.5;color:#5c646c}' +
        '.bi-name-card input{width:100%;box-sizing:border-box;font-size:16px;padding:14px;border:1px solid #d8d2c2;border-radius:12px;background:#fff;color:#22303f;outline:none}' +
        '.bi-name-card input:focus{border-color:#4C8BF5;box-shadow:0 0 0 3px rgba(76,139,245,.25)}' +
        '.bi-name-ok{display:block;width:100%;margin-top:14px;padding:15px;border:0;border-radius:14px;background:#4C8BF5;color:#fff;font-family:inherit;font-size:16px;font-weight:700;cursor:pointer;position:relative;overflow:hidden;-webkit-user-select:none;user-select:none;-webkit-touch-callout:none;touch-action:manipulation}' +
        '.bi-name-ok.bi-name-off{background:#bcd4f9}' +
        '.bi-name-ok .bi-name-fill{position:absolute;inset:0;width:0;background:rgba(23,52,91,.38);pointer-events:none}' +
        '.bi-name-ok .bi-name-label{position:relative;pointer-events:none}' +
        '.bi-name-micro{margin:12px 0 0;text-align:center;font-size:12px;line-height:1.45;color:#8a9097}' +
        '.bi-name-shake{animation:bi-name-shake .35s ease}' +
        '@keyframes bi-name-fade{from{opacity:0}to{opacity:1}}' +
        '@keyframes bi-name-rise{from{opacity:0;transform:translateY(14px)}to{opacity:1;transform:none}}' +
        '@keyframes bi-name-shake{0%,100%{transform:none}25%{transform:translateX(-6px)}55%{transform:translateX(5px)}80%{transform:translateX(-3px)}}' +
        '@media (prefers-reduced-motion:reduce){.bi-name-wrap,.bi-name-card,.bi-name-shake{animation:none}}' +
        '@media (prefers-color-scheme:dark){.bi-name-card{background:#182230;color:#e9e4d8;border-color:#263242}.bi-name-card label{color:#e9e4d8}.bi-name-help{color:#aeb6bf}.bi-name-card input{background:#101820;color:#e9e4d8;border-color:#334154}.bi-name-micro{color:#8b95a1}.bi-name-ok{background:#4C8BF5}}';
      document.head.appendChild(style);
      var wrap = document.createElement('div');
      wrap.className = 'bi-name-wrap';
      wrap.innerHTML =
        '<div class="bi-name-card" role="dialog" aria-modal="true" aria-labelledby="bi-name-title">' +
        '<label id="bi-name-title" for="bi-name-input">Como podemos te chamar?</label>' +
        '<p class="bi-name-help">Conta seu nome pra ver o anúncio completo e a gente já te atende pelo nome.</p>' +
        '<input id="bi-name-input" type="text" name="name" placeholder="Seu nome" autocomplete="name" autocapitalize="words" enterkeyhint="go" maxlength="80">' +
        '<button type="button" class="bi-name-ok bi-name-off" aria-disabled="true"><span class="bi-name-fill"></span><span class="bi-name-label">Ver o anúncio</span></button>' +
        '<p class="bi-name-micro">Sem cadastro, sem senha. Só pra te chamar pelo nome.</p>' +
        '</div>';
      document.body.appendChild(wrap);
      /* Trava a rolagem da página enquanto o portão estiver aberto. */
      nameBoxPrevOverflow = {
        doc: document.documentElement.style.overflow || '',
        body: document.body ? (document.body.style.overflow || '') : ''
      };
      document.documentElement.style.overflow = 'hidden';
      if (document.body) document.body.style.overflow = 'hidden';
      var card = wrap.querySelector('.bi-name-card');
      var input = wrap.querySelector('input');
      var okBtn = wrap.querySelector('.bi-name-ok');
      function cleanName() {
        return input.value.replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 80);
      }
      function nameIsValid() {
        var letters = cleanName().match(/[A-Za-zÀ-ÖØ-öø-ÿ]/g);
        return Boolean(letters && letters.length >= 2);
      }
      function syncOk() {
        var valid = nameIsValid();
        okBtn.classList.toggle('bi-name-off', !valid);
        okBtn.setAttribute('aria-disabled', String(!valid));
      }
      input.addEventListener('input', syncOk);
      input.addEventListener('change', syncOk);
      function shake() {
        card.classList.remove('bi-name-shake');
        void card.offsetWidth;
        card.classList.add('bi-name-shake');
        setTimeout(function () { card.classList.remove('bi-name-shake'); }, 400);
      }
      function confirmName() {
        if (!nameIsValid()) { shake(); return; }
        var name = cleanName();
        visitorName = name;
        context.visitor_name = name;
        save('localStorage', 'bancoimob:visitor-name', name);
        nameBoxState = 'done';
        save('localStorage', 'bancoimob:name-box-v2', 'done');
        save('sessionStorage', 'bancoimob:name-box-v2', 'done');
        push('identify', snapshot());
        flush();
        closeNameBox();
      }
      /* Jeito escondido de entrar sem nome: pressionar e segurar o
       * botão por ~1,2s. O botão vai enchendo enquanto segura — quem
       * explora descobre, sem nenhuma dica escrita. Soltar antes
       * cancela. Quem pula não é perguntado de novo neste aparelho e
       * o acesso registra normalmente, sem nome confirmado. */
      var holdFill = okBtn.querySelector('.bi-name-fill');
      var holdStart = 0, holdFrame = 0, holdDone = false;
      function skipName() {
        nameBoxState = 'skipped';
        save('localStorage', 'bancoimob:name-box-v2', 'skipped');
        save('sessionStorage', 'bancoimob:name-box-v2', 'skipped');
        closeNameBox();
      }
      function holdStep(now) {
        var pct = Math.min(1, (now - holdStart) / 1200);
        holdFill.style.width = (pct * 100) + '%';
        if (pct >= 1) { holdDone = true; skipName(); return; }
        holdFrame = requestAnimationFrame(holdStep);
      }
      function holdBegin(event) {
        if (nameIsValid() || holdStart) return;
        if (event && event.pointerType === 'mouse' && event.button !== 0) return;
        holdStart = performance.now();
        holdFrame = requestAnimationFrame(holdStep);
      }
      function holdCancel() {
        if (holdFrame) cancelAnimationFrame(holdFrame);
        holdFrame = 0; holdStart = 0;
        if (!holdDone) holdFill.style.width = '0';
      }
      okBtn.addEventListener('pointerdown', holdBegin);
      okBtn.addEventListener('pointerup', holdCancel);
      okBtn.addEventListener('pointerleave', holdCancel);
      okBtn.addEventListener('pointercancel', holdCancel);
      okBtn.addEventListener('contextmenu', function (event) { event.preventDefault(); });
      okBtn.addEventListener('keydown', function (event) {
        if ((event.key === 'Enter' || event.key === ' ') && !event.repeat) holdBegin(null);
      });
      okBtn.addEventListener('keyup', function (event) {
        if (event.key === 'Enter' || event.key === ' ') holdCancel();
      });
      okBtn.addEventListener('click', function () {
        if (holdDone) return;
        confirmName();
      });
      input.addEventListener('keydown', function (event) {
        if (event.key === 'Enter') { event.preventDefault(); confirmName(); }
      });
      document.addEventListener('keydown', nameBoxKeys, true);
      /* Foco imediato: é o que faz o navegador oferecer o autofill. */
      try { input.focus({ preventScroll: true }); } catch (e) { try { input.focus(); } catch (e2) {} }
    }
    if (nameBoxEligible()) {
      var nameBoxAttempts = 0;
      var nameBoxTimer = setInterval(function () {
        nameBoxAttempts += 1;
        if (!nameBoxEligible() || nameBoxAttempts > 240) { clearInterval(nameBoxTimer); return; }
        showNameBox();
        if (nameBoxShown) clearInterval(nameBoxTimer);
      }, 500);
      /* Portão ~1s após abrir o anúncio. */
      setTimeout(function () {
        if (nameBoxEligible()) {
          showNameBox();
          if (nameBoxShown) clearInterval(nameBoxTimer);
        }
      }, 1000);
    }

    push('pageview', {});
    /* Pageview sai logo (sem travar a renderização) para contar até quem sai rápido. */
    if (window.requestIdleCallback) requestIdleCallback(flush, { timeout: 2000 });
    else setTimeout(flush, 300);

    setInterval(function () {
      if (document.visibilityState === 'visible') { flushActivity(); pushEngagement(false); flush(); }
    }, 30000);
    document.addEventListener('visibilitychange', function () {
      if (document.visibilityState === 'hidden') {
        if (visibleSince) { activeMs += Date.now() - visibleSince; visibleSince = null; }
        flushActivity();
        pushEngagement(true);
        flush();
      } else if (!visibleSince) {
        visibleSince = Date.now();
      }
    });
    var exitReportSent = false;
    window.addEventListener('pagehide', function () {
      if (visibleSince) { activeMs += Date.now() - visibleSince; visibleSince = null; }
      flushActivity();
      pushEngagement(true);
      if (!exitReportSent) {
        exitReportSent = true;
        var report = snapshot();
        report.detalhe = exitReportDetail();
        push('exit_report', report);
      }
      flush();
    });
  } catch (e) { /* analytics nunca quebra o anúncio */ }
})();
