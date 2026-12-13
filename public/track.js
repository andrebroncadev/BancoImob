/* BancoImob — inteligência do anúncio (leve, assíncrono).
 * Mede acesso, até onde a pessoa viu, fotos distintas abertas e cliques nos
 * elementos que já existem. Identificação é um visitor_id aleatório salvo
 * no aparelho/browser; se o Andre enviar um link identificado (?ref=), o
 * código fica ligado a este imóvel neste browser. Sem fingerprinting:
 * só UA/tela/idioma padrão. Nada bloqueia a página. */
(function () {
  'use strict';
  try {
    var UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
    var pathMatch = location.pathname.match(/\/imovel\/([0-9a-f-]{36})/i);
    var imovelId = (pathMatch && pathMatch[1]) || new URLSearchParams(location.search).get('id') || '';
    if (!UUID.test(imovelId)) return;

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
    /* Link identificado: o código enviado pelo Andre fica salvo por imóvel
     * neste browser, para reconhecer retorno sem pedir nada ao visitante. */
    var refByHome = {};
    try { refByHome = JSON.parse(store('localStorage', 'bancoimob:anuncio-refs') || '{}') || {}; } catch (e) { refByHome = {}; }
    var incomingRef = String(qs.get('ref') || '');
    if (/^[A-Za-z0-9_-]{6,32}$/.test(incomingRef)) {
      refByHome[imovelId] = incomingRef;
      save('localStorage', 'bancoimob:anuncio-refs', JSON.stringify(refByHome));
    }
    var refCode = /^[A-Za-z0-9_-]{6,32}$/.test(String(refByHome[imovelId] || '')) ? String(refByHome[imovelId]) : '';
    /* Nome não é mais capturado; apaga o que uma versão anterior salvou. */
    try { window.localStorage.removeItem('bancoimob:visitor-name'); } catch (e) {}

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
      ref_code: refCode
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
      var gallery = document.querySelector('#gallery-open');
      if (gallery) out.push(['fotos', gallery.closest('section') || gallery]);
      var desc = document.querySelector('.description');
      if (desc) out.push(['descricao', desc.closest('section') || desc]);
      var footer = document.querySelector('.footer, footer');
      if (footer) out.push(['fim', footer]);
      return out;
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
    var photoTotal = 0;
    var viewedPhotos = {};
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
      var figure = event.target.closest && event.target.closest('[data-lb],[data-grid-lb]');
      if (figure) notePhoto(Number(figure.dataset.lb != null ? figure.dataset.lb : figure.dataset.gridLb), 0);
      if (event.target.closest && event.target.closest('#hero,#photo-count')) notePhoto(0, 0);
      if (event.target.closest && event.target.closest('#gallery-open')) {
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
      var read = function () {
        var m = String(caption.textContent || '').match(/(\d+)\s*\/\s*(\d+)/);
        if (m) notePhoto(Number(m[1]) - 1, Number(m[2]));
      };
      read();
      if (window.MutationObserver) new MutationObserver(read).observe(caption, { childList: true, characterData: true, subtree: true });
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

    function wire() {
      watchCaption();
      measureScroll();
      if (document.querySelector('#hero img, #hero video, .hero-photo, .hero-video')) notePhoto(0, 0);
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', wire);
    else wire();
    /* O anúncio interno renderiza depois de buscar os dados. */
    if (window.MutationObserver) {
      var mo = new MutationObserver(function () { wire(); });
      mo.observe(document.documentElement, { childList: true, subtree: true });
      setTimeout(function () { mo.disconnect(); }, 30000);
    }

    push('pageview', {});
    /* Pageview sai logo (sem travar a renderização) para contar até quem sai rápido. */
    if (window.requestIdleCallback) requestIdleCallback(flush, { timeout: 2000 });
    else setTimeout(flush, 300);

    setInterval(function () {
      if (document.visibilityState === 'visible') { pushEngagement(false); flush(); }
    }, 30000);
    document.addEventListener('visibilitychange', function () {
      if (document.visibilityState === 'hidden') {
        if (visibleSince) { activeMs += Date.now() - visibleSince; visibleSince = null; }
        pushEngagement(true);
        flush();
      } else if (!visibleSince) {
        visibleSince = Date.now();
      }
    });
    window.addEventListener('pagehide', function () {
      if (visibleSince) { activeMs += Date.now() - visibleSince; visibleSince = null; }
      pushEngagement(true);
      flush();
    });
  } catch (e) { /* analytics nunca quebra o anúncio */ }
})();
