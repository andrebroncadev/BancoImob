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
      visitor_name: visitorName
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
          !event.target.closest('[data-reactions]')) {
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

    /* Like/dislike: mutuamente exclusivos, removíveis, persistem por
     * visitante+imóvel; cada gesto vira evento distinto. */
    function wireReactions() {
      var wrap = document.querySelector('[data-reactions]');
      if (!wrap || wrap.dataset.wired) return;
      wrap.dataset.wired = '1';
      var key = 'bancoimob:reaction:' + imovelId;
      var current = store('localStorage', key);
      if (current !== 'like' && current !== 'dislike') current = '';
      function paint() {
        wrap.querySelectorAll('[data-reaction]').forEach(function (b) {
          var on = b.dataset.reaction === current;
          b.classList.toggle('is-active', on);
          b.setAttribute('aria-pressed', on ? 'true' : 'false');
        });
      }
      paint();
      wrap.addEventListener('click', function (event) {
        var btn = event.target.closest && event.target.closest('[data-reaction]');
        if (!btn) return;
        event.stopPropagation();
        var value = btn.dataset.reaction;
        var type;
        if (current === value) { current = ''; type = 'reaction_remove'; }
        else { current = value; type = value === 'like' ? 'like_click' : 'dislike_click'; }
        try {
          if (current) localStorage.setItem(key, current);
          else localStorage.removeItem(key);
        } catch (e) {}
        paint();
        push(type, snapshot());
        flush();
      });
    }
    function wire() {
      wireReactions();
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
