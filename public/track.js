/* BancoImob — controle de acesso dos anúncios (leve, assíncrono).
 * Anônimo por padrão: visitor_id aleatório no aparelho. O nome só entra se a
 * pessoa informar voluntariamente no contato de WhatsApp (campo opcional).
 * Navegador não expõe nome da conta/dono do aparelho para sites.
 * Sem fingerprinting: só UA/tela/idioma padrão. Nada bloqueia a página. */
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
    var visitorName = store('localStorage', 'bancoimob:visitor-name').slice(0, 80);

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
    var qs = new URLSearchParams(location.search);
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
      utm_campaign: utm('utm_campaign')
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
      if (visitorName) event.visitor_name = visitorName;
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
      var contact = document.querySelector('[data-wa-contact]');
      if (contact) out.push(['contato', contact.closest('section') || contact]);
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

    /* Fotos: maior índice alcançado (lightbox, grade e mosaico). */
    var maxPhoto = 0;
    var photoTotal = 0;
    function notePhoto(index, total) {
      if (Number.isFinite(index)) maxPhoto = Math.max(maxPhoto, index + 1);
      if (Number.isFinite(total) && total > 0) photoTotal = Math.max(photoTotal, total);
    }
    document.addEventListener('click', function (event) {
      var figure = event.target.closest && event.target.closest('[data-lb],[data-grid-lb]');
      if (figure) notePhoto(Number(figure.dataset.lb != null ? figure.dataset.lb : figure.dataset.gridLb), 0);
      if (event.target.closest && event.target.closest('#hero,#photo-count')) notePhoto(0, 0);
      if (event.target.closest && event.target.closest('#gallery-open')) {
        push('gallery_open', snapshot());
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
        photo_total: photoTotal
      };
    }
    var lastSnapshotKey = '';
    function pushEngagement(force) {
      var snap = snapshot();
      var key = [snap.duration_seconds, snap.scroll_pct, snap.max_photo_index, snap.sections.join(',')].join('|');
      if (!force && key === lastSnapshotKey) return;
      lastSnapshotKey = key;
      push('engagement', snap);
    }

    /* Nome voluntário no contato: preenche se já conhecido, salva ao clicar. */
    function wireContact() {
      var input = document.querySelector('[data-visitor-name]');
      if (input && visitorName && !input.value) input.value = visitorName;
      var button = document.querySelector('[data-wa-contact]');
      if (!button || button.dataset.tracked) return;
      button.dataset.tracked = '1';
      button.addEventListener('click', function () {
        var typed = input ? String(input.value || '').trim().slice(0, 80) : '';
        if (typed) {
          visitorName = typed;
          save('localStorage', 'bancoimob:visitor-name', typed);
        }
        if (button.dataset.waBase && button.dataset.waMessage) {
          var msg = button.dataset.waMessage.replace('{nome}', visitorName ? ' Sou ' + visitorName + '.' : '');
          button.href = button.dataset.waBase + encodeURIComponent(msg);
        }
        push('whatsapp_click', snapshot());
        pushEngagement(true);
        flush();
      }, true);
    }
    function wire() { watchCaption(); wireContact(); measureScroll(); }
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
