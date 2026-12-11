/* Dr. Voloshchak — site interactions. No dependencies. */
(() => {
  'use strict';
  const CFG = {"gtm":"GTM-WCFSJBWC","binotel":"pqza39fowtye51ig63f5","hosts":["dr-voloshchak.com","www.dr-voloshchak.com"],"endpoint":"/dr-voloshchak/preview/send.php","thanks":"/dr-voloshchak/preview/storinka-podyaky/","demo":true};
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const isProd = CFG.hosts.includes(location.hostname);
  window.dataLayer = window.dataLayer || [];
  const track = (event, data = {}) => window.dataLayer.push({ event, ...data });

  /* ---------- analytics (production host only) ---------- */
  if (isProd) {
    const load = () => {
      if (CFG.gtm) {
        window.dataLayer.push({ 'gtm.start': Date.now(), event: 'gtm.js' });
        const s = document.createElement('script');
        s.async = true;
        s.src = `https://www.googletagmanager.com/gtm.js?id=${CFG.gtm}`;
        document.head.appendChild(s);
      }
      if (CFG.binotel) {
        const b = document.createElement('script');
        b.async = true;
        b.src = `https://widgets.binotel.com/calltracking/widgets/${CFG.binotel}.js`;
        document.head.appendChild(b);
      }
    };
    // Defer third-party scripts until the page is interactive.
    if ('requestIdleCallback' in window) requestIdleCallback(load, { timeout: 2500 });
    else setTimeout(load, 1500);
  }

  /* ---------- UTM / attribution ---------- */
  const ATTR_KEYS = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content', 'gclid', 'fbclid'];
  const params = new URLSearchParams(location.search);
  const attribution = (() => {
    let stored = {};
    try { stored = JSON.parse(sessionStorage.getItem('attr') || '{}'); } catch (e) { /* storage unavailable */ }
    ATTR_KEYS.forEach((k) => { if (params.get(k)) stored[k] = params.get(k); });
    if (!stored.landing) stored.landing = location.pathname;
    if (!stored.referrer && document.referrer && !document.referrer.includes(location.host)) stored.referrer = document.referrer;
    try { sessionStorage.setItem('attr', JSON.stringify(stored)); } catch (e) { /* ignore */ }
    return stored;
  })();

  /* ---------- header ---------- */
  const header = $('[data-header]');
  const mbar = $('[data-mbar]');
  let ticking = false;
  const onScroll = () => {
    const y = window.scrollY;
    header && header.classList.toggle('is-scrolled', y > 8);
    mbar && mbar.classList.toggle('is-visible', y > 320);
    ticking = false;
  };
  window.addEventListener('scroll', () => { if (!ticking) { requestAnimationFrame(onScroll); ticking = true; } }, { passive: true });
  onScroll();

  /* ---------- mega menu ---------- */
  const mega = $('#mega');
  const megaBtn = $('[data-mega-toggle]');
  const megaItem = megaBtn && megaBtn.closest('.nav__item');
  let megaTimer;
  const setMega = (open) => {
    if (!mega) return;
    clearTimeout(megaTimer);
    megaBtn.setAttribute('aria-expanded', String(open));
    if (open) {
      mega.hidden = false;
      requestAnimationFrame(() => mega.classList.add('is-open'));
    } else {
      mega.classList.remove('is-open');
      megaTimer = setTimeout(() => { mega.hidden = true; }, 250);
    }
  };
  if (megaBtn) {
    let hoverOpenedAt = 0;
    megaBtn.addEventListener('click', () => {
      const open = megaBtn.getAttribute('aria-expanded') === 'true';
      // A click right after hover-open should not immediately close the menu.
      if (open && Date.now() - hoverOpenedAt < 600) return;
      setMega(!open);
    });
    const hoverCapable = window.matchMedia('(hover: hover)').matches;
    if (hoverCapable) {
      let leaveT;
      const enter = () => {
        clearTimeout(leaveT);
        if (megaBtn.getAttribute('aria-expanded') !== 'true') hoverOpenedAt = Date.now();
        setMega(true);
      };
      const leave = () => { leaveT = setTimeout(() => setMega(false), 180); };
      megaItem.addEventListener('mouseenter', enter);
      megaItem.addEventListener('mouseleave', leave);
      mega.addEventListener('mouseenter', enter);
      mega.addEventListener('mouseleave', leave);
    }
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && megaBtn.getAttribute('aria-expanded') === 'true') { setMega(false); megaBtn.focus(); } });
    document.addEventListener('click', (e) => { if (!mega.contains(e.target) && !megaItem.contains(e.target)) setMega(false); });
  }

  /* ---------- drawer ---------- */
  const drawer = $('#drawer');
  const burger = $('[data-drawer-toggle]');
  const setDrawer = (open) => {
    if (!drawer) return;
    burger.setAttribute('aria-expanded', String(open));
    burger.setAttribute('aria-label', open ? 'Закрити меню' : 'Відкрити меню');
    document.documentElement.classList.toggle('drawer-open', open);
    if (open) { drawer.hidden = false; requestAnimationFrame(() => drawer.classList.add('is-open')); }
    else { drawer.classList.remove('is-open'); setTimeout(() => { if (burger.getAttribute('aria-expanded') === 'false') drawer.hidden = true; }, 250); }
  };
  if (burger) {
    burger.addEventListener('click', () => setDrawer(burger.getAttribute('aria-expanded') !== 'true'));
    drawer.addEventListener('click', (e) => { if (e.target.closest('a')) setDrawer(false); });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && burger.getAttribute('aria-expanded') === 'true') { setDrawer(false); burger.focus(); } });
    window.addEventListener('resize', () => { if (window.innerWidth >= 1140 && burger.getAttribute('aria-expanded') === 'true') setDrawer(false); });
  }

  /* ---------- modal ---------- */
  const modal = $('#lead-modal');
  let lastFocus = null;
  const openModal = (service = '') => {
    if (!modal) return;
    lastFocus = document.activeElement;
    setDrawer(false);
    const sel = $('select[name="service"]', modal);
    if (sel) sel.value = service && Array.from(sel.options).some((o) => o.value === service) ? service : '';
    if (typeof modal.showModal === 'function') modal.showModal();
    else modal.setAttribute('open', '');
    document.documentElement.style.overflow = 'hidden';
    setTimeout(() => { const f = $('input[name="name"]', modal); f && f.focus(); }, 60);
    track('lead_modal_open', { service });
  };
  const closeModal = () => {
    if (!modal) return;
    if (typeof modal.close === 'function') modal.close();
    else modal.removeAttribute('open');
  };
  if (modal) {
    modal.addEventListener('close', () => { document.documentElement.style.overflow = ''; lastFocus && lastFocus.focus && lastFocus.focus(); });
    modal.addEventListener('click', (e) => { if (e.target === modal) closeModal(); });
    $$('[data-modal-close]', modal).forEach((b) => b.addEventListener('click', closeModal));
  }
  document.addEventListener('click', (e) => {
    const t = e.target.closest('[data-modal-open]');
    if (t) { e.preventDefault(); openModal(t.dataset.service || ''); }
    const p = e.target.closest('a[href^="tel:"]');
    if (p) track('phone_click', { phone: p.getAttribute('href').slice(4) });
  });

  /* ---------- phone mask ---------- */
  const PREFIX = '+38 (0';
  // Returns a national number "0XXXXXXXXX" (or a prefix of it) from any input:
  // "+38 (0" + typed "050…", "+380…", "380…", "0…" or bare "67…".
  const digitsOf = (v) => {
    let n = v.replace(/\D/g, '');
    while (n.startsWith('380') || n.startsWith('0')) n = n.startsWith('380') ? n.slice(3) : n.slice(1);
    n = n.slice(0, 9);
    return n ? '0' + n : '';
  };
  const formatPhone = (d) => {
    if (!d) return '';
    let out = PREFIX;
    const rest = d.slice(1);
    out += rest.slice(0, 2);
    if (rest.length >= 2) out += ') ';
    out += rest.slice(2, 5);
    if (rest.length > 5) out += '-' + rest.slice(5, 7);
    if (rest.length > 7) out += '-' + rest.slice(7, 9);
    return out;
  };
  $$('[data-phone]').forEach((inp) => {
    inp.addEventListener('focus', () => { if (!inp.value) inp.value = PREFIX; });
    inp.addEventListener('blur', () => { if (digitsOf(inp.value).length <= 1) inp.value = ''; });
    inp.addEventListener('beforeinput', (e) => {
      if (e.inputType === 'deleteContentBackward' && inp.selectionStart === inp.selectionEnd) {
        let pos = inp.selectionStart;
        while (pos > 0 && /\D/.test(inp.value[pos - 1])) pos--;
        if (pos <= PREFIX.length) { e.preventDefault(); return; }
        inp.setSelectionRange(pos, pos);
      }
    });
    inp.addEventListener('input', () => {
      const d = digitsOf(inp.value);
      inp.value = d.length ? formatPhone(d) : PREFIX;
      const end = inp.value.length;
      inp.setSelectionRange(end, end);
      const field = inp.closest('.field');
      if (field.classList.contains('is-invalid') && d.length === 10) setError(inp, '');
    });
  });

  /* ---------- forms ---------- */
  function setError(input, msg) {
    const field = input.closest('.field');
    const err = $('.field__err', field);
    field.classList.toggle('is-invalid', !!msg);
    input.setAttribute('aria-invalid', msg ? 'true' : 'false');
    if (err) { err.textContent = msg; input.setAttribute('aria-describedby', err.id); }
  }
  function validate(form) {
    let ok = true;
    let first = null;
    const name = form.elements.name;
    const phone = form.elements.phone;
    if (name.value.trim().length < 2) { setError(name, 'Вкажіть, будь ласка, ваше ім’я'); ok = false; first = first || name; } else setError(name, '');
    if (digitsOf(phone.value).length !== 10) { setError(phone, 'Вкажіть номер у форматі +38 (0XX) XXX-XX-XX'); ok = false; first = first || phone; } else setError(phone, '');
    if (first) first.focus();
    return ok;
  }
  const phoneHtml = () => {
    const a = $('a[href^="tel:"]');
    return a ? `<a href="${a.getAttribute('href')}">${a.textContent.trim() || a.getAttribute('href').slice(4)}</a>` : '';
  };

  $$('[data-lead-form]').forEach((form, i) => {
    form.elements.name.addEventListener('input', (e) => { if (e.target.value.trim().length >= 2) setError(e.target, ''); });
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const status = $('.form-status', form);
      status.textContent = '';
      status.className = 'form-status';
      if (!validate(form)) return;
      const btn = $('button[type="submit"]', form);
      btn.setAttribute('aria-busy', 'true');
      btn.disabled = true;
      const fd = new FormData(form);
      fd.set('phone', '+38' + digitsOf(form.elements.phone.value));
      fd.set('page', document.title);
      fd.set('page_url', location.href);
      Object.entries(attribution).forEach(([k, v]) => fd.set(k, v));
      const service = fd.get('service') || '';
      if (CFG.demo) {
        // Static preview (no PHP): show the flow without sending anything.
        status.innerHTML = 'Це демо-версія сайту: заявка не надсилається. На робочому хостингу вона прийде на пошту клініки.';
        setTimeout(() => { location.href = CFG.thanks; }, 2200);
        return;
      }
      try {
        const ctrl = new AbortController();
        const timer = setTimeout(() => ctrl.abort(), 15000);
        const res = await fetch(CFG.endpoint, { method: 'POST', body: fd, headers: { Accept: 'application/json' }, signal: ctrl.signal });
        clearTimeout(timer);
        let data = {};
        try { data = await res.json(); } catch (err) { /* non-JSON */ }
        if (!res.ok || !data.ok) throw new Error(data.error || `HTTP ${res.status}`);
        track('lead_form_submit', { form: form.closest('dialog') ? 'modal' : `inline_${i}`, service });
        try { sessionStorage.setItem('lead_sent', '1'); } catch (err) { /* ignore */ }
        location.href = CFG.thanks;
      } catch (err) {
        status.classList.add('is-error');
        status.innerHTML = `Не вдалося надіслати заявку. Спробуйте ще раз або зателефонуйте нам: ${phoneHtml()}`;
        btn.removeAttribute('aria-busy');
        btn.disabled = false;
        track('lead_form_error', { message: String(err && err.message) });
      }
    });
  });

  /* ---------- reveal on scroll ---------- */
  const reveals = $$('.reveal');
  if ('IntersectionObserver' in window && !reduceMotion) {
    const io = new IntersectionObserver((entries) => {
      entries.forEach((en) => {
        if (en.isIntersecting) {
          const el = en.target;
          const sibs = el.parentElement ? Array.from(el.parentElement.children).filter((c) => c.classList.contains('reveal')) : [];
          const idx = Math.max(0, sibs.indexOf(el));
          el.style.transitionDelay = `${Math.min(idx, 6) * 70}ms`;
          el.classList.add('is-in');
          io.unobserve(el);
        }
      });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
    reveals.forEach((el) => io.observe(el));
  } else {
    reveals.forEach((el) => el.classList.add('is-in'));
  }

  /* ---------- before / after ---------- */
  $$('[data-ba]').forEach((ba) => {
    const range = $('.ba__range', ba);
    const update = () => ba.style.setProperty('--pos', `${range.value}%`);
    range.addEventListener('input', update);
    update();
  });
  $$('[data-cases]').forEach((wrap) => {
    const tabs = $$('[role="tab"]', wrap);
    const select = (tab) => {
      tabs.forEach((t) => {
        const on = t === tab;
        t.setAttribute('aria-selected', String(on));
        t.tabIndex = on ? 0 : -1;
        $('#' + t.getAttribute('aria-controls')).hidden = !on;
      });
    };
    tabs.forEach((t, i) => {
      t.addEventListener('click', () => select(t));
      t.addEventListener('keydown', (e) => {
        const dir = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
        if (!dir) return;
        e.preventDefault();
        const next = tabs[(i + dir + tabs.length) % tabs.length];
        select(next);
        next.focus();
      });
    });
  });

  /* ---------- lazy video ---------- */
  const videos = $$('video[data-src]');
  const playIcon = (btn, playing) => { const use = btn && $('use', btn); if (use) use.setAttribute('href', playing ? '#i-pause' : '#i-play'); };
  const loadVideo = (v) => { if (!v.src) { v.src = v.dataset.src; v.load(); } };
  if ('IntersectionObserver' in window) {
    const vio = new IntersectionObserver((entries) => {
      entries.forEach((en) => {
        const v = en.target;
        const btn = $('[data-video-toggle]', v.parentElement);
        if (en.isIntersecting) {
          if (reduceMotion && !v.dataset.userPlay) return;
          loadVideo(v);
          v.play().then(() => playIcon(btn, true)).catch(() => {});
        } else if (!v.paused) {
          v.pause();
          playIcon(btn, false);
        }
      });
    }, { threshold: 0.25 });
    videos.forEach((v) => vio.observe(v));
  }
  $$('[data-video-toggle]').forEach((btn) => {
    const v = $('video', btn.parentElement);
    btn.addEventListener('click', () => {
      loadVideo(v);
      v.dataset.userPlay = '1';
      if (v.paused) v.play().then(() => playIcon(btn, true)).catch(() => {});
      else { v.pause(); playIcon(btn, false); }
    });
  });

  /* ---------- map (click to load) ---------- */
  $$('[data-map-load]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const map = btn.closest('[data-map]');
      const f = document.createElement('iframe');
      f.src = btn.dataset.src;
      f.title = 'Карта: як дістатися до клініки Dr. Voloshchak';
      f.loading = 'lazy';
      f.referrerPolicy = 'no-referrer-when-downgrade';
      f.allowFullscreen = true;
      map.innerHTML = '';
      map.appendChild(f);
      track('map_open');
    });
  });

  /* ---------- scroll spy (service TOC, price categories) ---------- */
  const spy = (links, getTarget, activeClass = 'is-active', onActive) => {
    if (!links.length || !('IntersectionObserver' in window)) return;
    const map = new Map();
    links.forEach((a) => { const t = getTarget(a); if (t) map.set(t, a); });
    const visible = new Set();
    const io = new IntersectionObserver((entries) => {
      entries.forEach((en) => (en.isIntersecting ? visible.add(en.target) : visible.delete(en.target)));
      const first = Array.from(map.keys()).find((el) => visible.has(el));
      if (!first) {
        const top = map.keys().next().value;
        if (top && top.getBoundingClientRect().top > window.innerHeight * 0.3) links.forEach((a) => a.classList.remove(activeClass));
        return;
      }
      links.forEach((a) => a.classList.toggle(activeClass, a === map.get(first)));
      onActive && onActive(map.get(first));
    }, { rootMargin: '-30% 0px -60% 0px' });
    map.forEach((_, el) => io.observe(el));
  };
  spy($$('.toc a'), (a) => $(a.getAttribute('href')));
  spy($$('[data-spy]'), (a) => document.getElementById(a.dataset.spy), 'is-active', (a) => {
    const list = a.closest('.plist__cats');
    if (list && list.scrollWidth > list.clientWidth) list.scrollTo({ left: a.offsetLeft - 20, behavior: reduceMotion ? 'auto' : 'smooth' });
  });

  /* ---------- price search ---------- */
  const search = $('[data-price-search]');
  if (search) {
    const cats = $$('[data-price-cat]');
    const empty = $('[data-price-empty]');
    const rows = cats.flatMap((c) => $$('tbody tr', c).map((tr) => ({ tr, th: $('th', tr), text: $('th', tr).textContent, cat: c })));
    const norm = (s) => s.toLowerCase().replace(/[’'ʼ]/g, '').replace(/ё/g, 'е');
    const escRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    let t;
    search.addEventListener('input', () => {
      clearTimeout(t);
      t = setTimeout(() => {
        const q = norm(search.value.trim());
        let shown = 0;
        cats.forEach((c) => { c.dataset.hits = '0'; });
        rows.forEach((r) => {
          const hit = !q || norm(r.text).includes(q) || norm(r.cat.querySelector('h2').textContent).includes(q);
          r.tr.hidden = !hit;
          if (hit) { r.cat.dataset.hits = String(+r.cat.dataset.hits + 1); shown++; }
          r.th.innerHTML = q && norm(r.text).includes(q) ? r.text.replace(new RegExp(`(${escRe(search.value.trim())})`, 'ig'), '<mark>$1</mark>') : r.text;
        });
        cats.forEach((c) => { c.hidden = c.dataset.hits === '0'; c.classList.add('is-in'); });
        empty.hidden = shown > 0;
      }, 120);
    });
  }

  /* ---------- open details targeted by hash ---------- */
  if (location.hash === '#faq') { const d = $('#faq details'); if (d) d.open = true; }
})();
