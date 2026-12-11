// Static site generator for dr-voloshchak.com. No dependencies: `node src/build.mjs`.
import { readFileSync, writeFileSync, mkdirSync, rmSync, cpSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { site, doctors, founder, advantages, about, steps, priceIntro, services, faq, legal } from './data.mjs';
import { icons, sprite } from './icons.mjs';

const ROOT = dirname(fileURLToPath(import.meta.url));
// Optional preview build (e.g. GitHub Pages under a sub-path):
//   BASE_PATH=/repo/preview OUT_DIR=preview PREVIEW=1 node src/build.mjs
const BASE = (process.env.BASE_PATH || '').replace(/\/+$/, '');
const PREVIEW = process.env.PREVIEW === '1';
const OUT = join(ROOT, '..', process.env.OUT_DIR || 'dist');
const STATIC = join(ROOT, 'static');
const imgMeta = JSON.parse(readFileSync(join(STATIC, 'assets/img/_meta.json'), 'utf8'));
const YEAR = new Date().getFullYear();

// Cache-busting token for CSS/JS.
const ver = Date.now().toString(36);

// ---------- helpers ----------
const esc = (s = '') => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const fmtPrice = (p) => p.replace(/(\d)(?=(\d{3})+(?!\d))/g, '$1 ').replace(/(\d)(€)/, '$1 $2');
const svcUrl = (s) => `/services/${s.slug}/`;
const pad = (n) => String(n).padStart(2, '0');
const phone = site.phones[0];
const svcBySlug = Object.fromEntries(services.map((s) => [s.slug, s]));

function img(name, alt, { sizes = '100vw', cls = '', eager = false, priority = false } = {}) {
  const m = imgMeta[name];
  if (!m) throw new Error(`Unknown image ${name}`);
  const ws = m.widths;
  const largest = ws[ws.length - 1];
  const fallback = ws.find((w) => w >= 1000) || largest;
  const h = Math.round((m.h * largest) / m.w);
  const srcset = ws.map((w) => `/assets/img/${name}-${w}.webp ${w}w`).join(', ');
  return `<img src="/assets/img/${name}-${fallback}.webp" srcset="${srcset}" sizes="${sizes}" width="${largest}" height="${h}" alt="${esc(alt)}"${cls ? ` class="${cls}"` : ''} ${eager ? 'loading="eager"' : 'loading="lazy"'} decoding="async"${priority ? ' fetchpriority="high"' : ''}>`;
}

const icon = (name, cls = 'ico') => `<svg class="${cls}" aria-hidden="true" focusable="false"><use href="#i-${name}"/></svg>`;
const logo = (cls = '') => `<img class="logo ${cls}" src="/assets/brand/logo-${cls.includes('light') ? 'light' : 'dark'}.svg" width="195" height="34" alt="Dr. Voloshchak — стоматологія">`;
const vmark = '<span class="vm" aria-hidden="true"></span>';

const ctaBtn = (label = 'Записатися на консультацію', { service = '', cls = 'btn btn--primary' } = {}) =>
  `<button type="button" class="${cls}" data-modal-open${service ? ` data-service="${esc(service)}"` : ''}><span>${label}</span>${icon('arrow-right')}</button>`;

const phoneLink = (cls = 'btn btn--ghost', p = phone) => `<a class="${cls}" href="tel:${p.tel}" data-track="phone">${icon('phone')}<span>${p.display}</span></a>`;

function eyebrow(text, cls = '') {
  return `<p class="eyebrow ${cls}">${vmark}${text}</p>`;
}

// ---------- shared components ----------
function leadForm({ id, service = '', withSelect = false, submit = 'Записатися на консультацію', dark = false }) {
  const options = ['<option value="">Потрібна консультація</option>', ...services.map((s) => `<option value="${esc(s.name)}"${s.name === service ? ' selected' : ''}>${s.name}</option>`)].join('');
  return `<form class="lead-form${dark ? ' lead-form--dark' : ''}" action="${site.formEndpoint}" method="post" novalidate data-lead-form>
  <div class="hp" aria-hidden="true"><label>Сайт<input type="text" name="website" tabindex="-1" autocomplete="off"></label></div>
  ${withSelect ? '' : `<input type="hidden" name="service" value="${esc(service)}">`}
  <div class="field">
    <label for="${id}-name">Ваше ім’я</label>
    <input id="${id}-name" name="name" type="text" autocomplete="name" required minlength="2" maxlength="80" placeholder="Ім’я та прізвище">
    <p class="field__err" id="${id}-name-err"></p>
  </div>
  <div class="field">
    <label for="${id}-phone">Телефон</label>
    <input id="${id}-phone" name="phone" type="tel" inputmode="tel" autocomplete="tel" required placeholder="+38 (0__) ___-__-__" data-phone>
    <p class="field__err" id="${id}-phone-err"></p>
  </div>
  ${withSelect ? `<div class="field"><label for="${id}-service">Послуга <span class="opt">(необов’язково)</span></label><div class="select">${'<select id="' + id + '-service" name="service">' + options + '</select>'}${icon('chevron-down')}</div></div>` : ''}
  <button class="btn btn--primary btn--block" type="submit"><span>${submit}</span>${icon('arrow-right')}</button>
  <p class="form-note">Ми зв’яжемося з вами найближчим часом. Натискаючи кнопку, ви погоджуєтесь з <a href="/polityka-konfidenczijnosti/">політикою конфіденційності</a>.</p>
  <p class="form-status" role="status" aria-live="polite"></p>
</form>`;
}

const navItems = [
  { href: '/services/', label: 'Послуги', key: 'services', mega: true },
  { href: '/prajs/', label: 'Ціни', key: 'prices' },
  { href: '/#doctors', label: 'Лікарі', key: 'doctors' },
  { href: '/#about', label: 'Про клініку', key: 'about' },
  { href: '/#contact', label: 'Контакти', key: 'contact' },
];

function header(active) {
  const mega = `<div class="mega" id="mega" hidden>
    <div class="mega__inner wrap">
      <ul class="mega__list">${services
        .map((s, i) => `<li><a href="${svcUrl(s)}" class="mega__link${active === s.slug ? ' is-active' : ''}"><span class="mega__num">${pad(i + 1)}</span><span class="mega__name">${s.name}</span><span class="mega__hint">${s.hint.label} — ${fmtPrice(s.hint.value)}</span></a></li>`)
        .join('')}</ul>
      <div class="mega__aside">
        <p class="mega__title">Не знаєте, з чого почати?</p>
        <p>Консультація стоматолога — перший крок до здорової усмішки. Лікар оцінить стан зубів і складе індивідуальний план.</p>
        ${ctaBtn('Записатися на консультацію')}
        <a class="link-arrow" href="/prajs/">Усі ціни ${icon('arrow-right')}</a>
      </div>
    </div>
  </div>`;
  return `<a class="skip" href="#main">Перейти до вмісту</a>
<header class="hdr" data-header>
  <div class="hdr__inner wrap">
    <a class="hdr__logo" href="/" aria-label="Dr. Voloshchak — на головну">${logo()}</a>
    <nav class="nav" aria-label="Головне меню">
      <ul class="nav__list">${navItems
        .map((n) =>
          n.mega
            ? `<li class="nav__item nav__item--mega"><a class="nav__link${active === n.key || svcBySlug[active] ? ' is-active' : ''}" href="${n.href}">${n.label}</a><button class="nav__toggle" type="button" aria-expanded="false" aria-controls="mega" aria-label="Відкрити список послуг" data-mega-toggle>${icon('chevron-down')}</button></li>`
            : `<li class="nav__item"><a class="nav__link${active === n.key ? ' is-active' : ''}" href="${n.href}">${n.label}</a></li>`
        )
        .join('')}</ul>
    </nav>
    <div class="hdr__actions">
      <a class="hdr__phone" href="tel:${phone.tel}" data-track="phone">${icon('phone')}<span>${phone.display}</span></a>
      ${ctaBtn('Записатися', { cls: 'btn btn--primary btn--sm hdr__cta' })}
      <a class="hdr__icon-btn" href="tel:${phone.tel}" aria-label="Зателефонувати ${phone.display}" data-track="phone">${icon('phone')}</a>
      <button class="hdr__burger" type="button" aria-label="Відкрити меню" aria-expanded="false" aria-controls="drawer" data-drawer-toggle><span></span><span></span></button>
    </div>
  </div>
  ${mega}
</header>
<div class="drawer" id="drawer" hidden>
  <nav class="drawer__nav" aria-label="Мобільне меню">
    <p class="drawer__label">Послуги</p>
    <ul class="drawer__svc">${services.map((s) => `<li><a href="${svcUrl(s)}">${s.name}<span>${fmtPrice(s.hint.value)}</span></a></li>`).join('')}</ul>
    <ul class="drawer__main">${navItems.filter((n) => !n.mega).map((n) => `<li><a href="${n.href}">${n.label}</a></li>`).join('')}</ul>
  </nav>
  <div class="drawer__foot">
    ${ctaBtn('Записатися на консультацію', { cls: 'btn btn--primary btn--block' })}
    ${site.phones.map((p) => `<a class="drawer__phone" href="tel:${p.tel}" data-track="phone">${icon('phone')}${p.display}</a>`).join('')}
    <p class="drawer__meta">${site.addressFull}<br>${site.hours.map((h) => `${h.days} ${h.time}`).join(' · ')}</p>
  </div>
</div>`;
}

function contactInfo({ compact = false } = {}) {
  return `<ul class="cinfo${compact ? ' cinfo--compact' : ''}">
    <li>${icon('pin')}<div><span class="cinfo__label">Адреса</span><a href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(site.mapQuery)}" target="_blank" rel="noopener">${site.addressFull}</a></div></li>
    <li>${icon('phone')}<div><span class="cinfo__label">Телефони</span>${site.phones.map((p) => `<a href="tel:${p.tel}" data-track="phone">${p.display}</a>`).join('')}</div></li>
    <li>${icon('clock')}<div><span class="cinfo__label">Графік роботи</span>${site.hours.map((h) => `<span>${h.days}: ${h.time}</span>`).join('')}</div></li>
    <li>${icon('mail')}<div><span class="cinfo__label">Email</span><a href="mailto:${site.email}">${site.email}</a></div></li>
  </ul>`;
}

const socials = (cls = 'socials') => `<ul class="${cls}">${site.socials.map((s) => `<li><a href="${s.url}" target="_blank" rel="noopener" aria-label="${s.name}">${icon(s.icon)}</a></li>`).join('')}</ul>`;

function contactSection({ service = '', title = 'Запишіться на консультацію', text = 'Залиште заявку — ми зв’яжемося з вами найближчим часом і допоможемо обрати зручний час для консультації або лікування.' } = {}) {
  return `<section class="contact section" id="contact" aria-labelledby="contact-title">
  <div class="wrap contact__grid">
    <div class="contact__form reveal">
      ${eyebrow('Запис на прийом', 'eyebrow--light')}
      <h2 id="contact-title" class="h2">${title}</h2>
      <p class="contact__lead">${text}</p>
      ${leadForm({ id: 'cf', service, withSelect: !service, dark: true })}
    </div>
    <div class="contact__side reveal">
      <h3 class="h3">Або зв’яжіться з нами самостійно</h3>
      ${contactInfo()}
      ${socials()}
      <div class="map" data-map>
        <img src="/assets/img/clinic-entrance-640.webp" alt="Вхід до клініки Dr. Voloshchak на вул. Малоголосківській, 28" loading="lazy" width="640" height="427">
        <button type="button" class="map__btn" data-map-load data-src="https://www.google.com/maps?q=${encodeURIComponent(site.mapQuery)}&z=16&output=embed">${icon('pin')}<span>Показати на карті</span></button>
      </div>
    </div>
  </div>
</section>`;
}

function footer() {
  return `<footer class="ftr">
  <div class="wrap ftr__grid">
    <div class="ftr__brand">
      <a href="/" class="ftr__logo" aria-label="Dr. Voloshchak — на головну">${logo('logo--light')}</a>
      <p>Зробимо догляд за зубами безпечним, ефективним і приємним.</p>
      ${socials('socials socials--light')}
    </div>
    <nav class="ftr__col" aria-label="Послуги">
      <p class="ftr__title">Послуги</p>
      <ul>${services.map((s) => `<li><a href="${svcUrl(s)}">${s.name}</a></li>`).join('')}</ul>
    </nav>
    <nav class="ftr__col" aria-label="Клініка">
      <p class="ftr__title">Клініка</p>
      <ul>
        <li><a href="/#about">Про клініку</a></li>
        <li><a href="/#doctors">Лікарі</a></li>
        <li><a href="/prajs/">Ціни</a></li>
        <li><a href="/#cases">Результати</a></li>
        <li><a href="/#faq">Питання та відповіді</a></li>
        <li><a href="/#contact">Контакти</a></li>
      </ul>
    </nav>
    <div class="ftr__col ftr__contacts">
      <p class="ftr__title">Контакти</p>
      <p>${site.addressFull}</p>
      ${site.phones.map((p) => `<a class="ftr__phone" href="tel:${p.tel}" data-track="phone">${p.display}</a>`).join('')}
      <a href="mailto:${site.email}">${site.email}</a>
      <p>${site.hours.map((h) => `${h.days}: ${h.time}`).join('<br>')}</p>
    </div>
  </div>
  <div class="wrap ftr__bottom">
    <p>© ${YEAR} ${site.legalName}</p>
    <a href="/polityka-konfidenczijnosti/">Політика конфіденційності</a>
  </div>
</footer>
<div class="mbar" data-mbar>
  <a class="mbar__call" href="tel:${phone.tel}" data-track="phone">${icon('phone')}<span>Подзвонити</span></a>
  <button type="button" class="mbar__cta" data-modal-open><span>Записатися</span>${icon('arrow-right')}</button>
</div>
<dialog class="modal" id="lead-modal" aria-labelledby="modal-title">
  <div class="modal__box">
    <button type="button" class="modal__close" data-modal-close aria-label="Закрити">${icon('close')}</button>
    <div class="modal__head">
      ${eyebrow('Запис на консультацію')}
      <p class="modal__title h3" id="modal-title">Залиште заявку — ми зв’яжемося з вами найближчим часом</p>
    </div>
    ${leadForm({ id: 'mf', withSelect: true })}
    <div class="modal__alt">
      <span>або телефонуйте</span>
      <a href="tel:${phone.tel}" data-track="phone">${phone.display}</a>
    </div>
  </div>
</dialog>`;
}

// ---------- JSON-LD ----------
const orgLd = {
  '@context': 'https://schema.org',
  '@type': 'Dentist',
  '@id': `${site.url}/#clinic`,
  name: site.legalName,
  alternateName: site.name,
  url: `${site.url}/`,
  logo: `${site.url}/assets/brand/logo-512.png`,
  image: `${site.url}/assets/img/clinic-cabinet-1600.webp`,
  telephone: site.phones.map((p) => p.tel),
  email: site.email,
  priceRange: '₴₴',
  currenciesAccepted: 'UAH, EUR',
  address: { '@type': 'PostalAddress', streetAddress: site.street, addressLocality: site.city, addressCountry: site.postalCountry },
  openingHours: site.hours.map((h) => h.schema),
  sameAs: site.socials.map((s) => s.url),
  founder: { '@type': 'Person', name: doctors.voloshchak.name, jobTitle: 'Хірург-імплантолог' },
};
const ldScript = (obj) => `<script type="application/ld+json">${JSON.stringify(obj)}</script>`;

// ---------- page shell ----------
function page({ path, title, description, body, active = '', ld = [], noindex = false, ogImage = '/assets/brand/og-image.jpg', bodyClass = '' }) {
  const canonical = `${site.url}${path}`;
  return `<!doctype html>
<html lang="uk">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
${noindex ? '<meta name="robots" content="noindex, follow">' : '<meta name="robots" content="index, follow, max-image-preview:large">'}
<link rel="canonical" href="${canonical}">
<meta name="theme-color" content="#ffffff">
<meta property="og:type" content="website">
<meta property="og:locale" content="${site.locale}">
<meta property="og:site_name" content="${site.name}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:url" content="${canonical}">
<meta property="og:image" content="${site.url}${ogImage}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="/favicon.ico" sizes="32x32">
<link rel="icon" href="/assets/brand/mark.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="/assets/brand/apple-touch-icon.png">
<link rel="manifest" href="/site.webmanifest">
<link rel="preload" href="/assets/brand/logo-dark.svg" as="image" type="image/svg+xml">
<link rel="preload" href="/assets/fonts/firasans-300-cyrillic.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="/assets/fonts/montserrat-400-700-cyrillic.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="/assets/css/main.css?v=${ver}">
<script>document.documentElement.classList.add('js')</script>
<script defer src="/assets/js/main.js?v=${ver}"></script>
${[orgLd, ...ld].map(ldScript).join('\n')}
</head>
<body class="${bodyClass}">
${sprite}
${header(active)}
<main id="main">
${body}
</main>
${footer()}
</body>
</html>`;
}

// ---------- reusable sections ----------
function doctorCard(id, { showLink = true } = {}) {
  const d = doctors[id];
  const svc = d.services.map((s) => svcBySlug[s]).filter(Boolean);
  return `<article class="doc reveal">
    <div class="doc__photo">${img(d.img, `${d.name} — ${d.role.toLowerCase()}, стоматологія Dr. Voloshchak`, { sizes: '(min-width: 1100px) 260px, (min-width: 700px) 33vw, 70vw' })}</div>
    <h3 class="doc__name">${d.name}</h3>
    <p class="doc__role">${d.role}</p>
    ${showLink && svc.length ? `<p class="doc__links">${svc.map((s) => `<a href="${svcUrl(s)}">${s.name}</a>`).join('')}</p>` : ''}
  </article>`;
}

function casesSection(list, { title = 'Результати наших пацієнтів', text = 'Реальні клінічні випадки нашої клініки. Перетягніть повзунок, щоб порівняти «до» і «після».', id = 'cases', cta = true } = {}) {
  return `<section class="cases section" id="${id}" aria-labelledby="${id}-title">
  <div class="wrap">
    <div class="sec-head reveal">
      ${eyebrow('Кейси')}
      <h2 class="h2" id="${id}-title">${title}</h2>
      <p class="sec-head__text">${text}</p>
    </div>
    <div class="cases__wrap reveal" data-cases>
      <div class="cases__tabs" role="tablist" aria-label="Клінічні випадки">
        ${list.map((c, i) => `<button role="tab" type="button" id="case-tab-${i}" aria-controls="case-panel-${i}" aria-selected="${i === 0}" tabindex="${i === 0 ? 0 : -1}" class="cases__tab"><span class="cases__tab-num">${pad(i + 1)}</span><span>${c.title}</span></button>`).join('')}
      </div>
      <div class="cases__panels">
        ${list
          .map(
            (c, i) => `<div class="ba" role="tabpanel" id="case-panel-${i}" aria-labelledby="case-tab-${i}"${i ? ' hidden' : ''} data-ba style="--pos:50%">
          <div class="ba__img ba__img--after">${img(c.after, `Після: ${c.alt}`, { sizes: '(min-width: 1100px) 760px, 100vw' })}</div>
          <div class="ba__img ba__img--before">${img(c.before, `До: ${c.alt}`, { sizes: '(min-width: 1100px) 760px, 100vw' })}</div>
          <span class="ba__label ba__label--before">До</span><span class="ba__label ba__label--after">Після</span>
          <div class="ba__handle" aria-hidden="true"><span>${icon('arrows-h')}</span></div>
          <input class="ba__range" type="range" min="0" max="100" value="50" aria-label="Порівняння до і після, випадок ${i + 1}">
        </div>`
          )
          .join('')}
      </div>
      ${cta ? `<div class="cases__cta"><p>Хочете такий самий результат? Почніть з консультації — лікар оцінить ваш випадок і запропонує план.</p>${ctaBtn('Записатися на консультацію', { service: 'Імплантація' })}</div>` : ''}
    </div>
  </div>
</section>`;
}

function faqSection(items = faq) {
  return `<section class="faq section" id="faq" aria-labelledby="faq-title">
  <div class="wrap faq__grid">
    <div class="faq__head reveal">
      ${eyebrow('Питання та відповіді')}
      <h2 class="h2" id="faq-title">Відповідаємо на часті запитання</h2>
      <p>Не знайшли відповіді? Зателефонуйте нам — підкажемо.</p>
      ${phoneLink('btn btn--ghost')}
    </div>
    <div class="faq__list reveal">
      ${items.map((f) => `<details class="qa"><summary><span>${f.q}</span><i aria-hidden="true"></i></summary><div class="qa__a"><p>${f.a}</p></div></details>`).join('')}
    </div>
  </div>
</section>`;
}

function priceTable(rows, { caption = '' } = {}) {
  return `<table class="ptable">${caption ? `<caption class="sr-only">${caption}</caption>` : ''}<thead class="sr-only"><tr><th scope="col">Послуга</th><th scope="col">Вартість</th></tr></thead><tbody>${rows
    .map(([n, p]) => `<tr><th scope="row">${n}</th><td>${fmtPrice(p)}</td></tr>`)
    .join('')}</tbody></table>`;
}

// ---------- HOME ----------
function home() {
  const featured = services.find((s) => s.featured);
  const rest = services.filter((s) => !s.featured);
  const d0 = doctors[founder.id];
  const popular = [
    ['Консультація стоматолога', '500 грн', 'diagnostyka'],
    ['КТ двох щелеп', '1000 грн', 'diagnostyka'],
    ['Професійна гігієна (первинна)', '3000 грн', 'diagnostyka'],
    ['Лікування каналів', 'від 4400 грн', 'endodontiya'],
    ['Коронка цирконієва', 'від 350 €', 'ortopediya'],
    ['Імплант JDental (Італія)', '450 €', 'implantacziya'],
  ];

  const body = `
<section class="hero" aria-labelledby="hero-title">
  <div class="wrap hero__grid">
    <div class="hero__copy">
      ${eyebrow('Стоматологічна клініка у Львові')}
      <h1 class="h1" id="hero-title">Зробимо догляд за зубами <em>безпечним, ефективним</em> і&nbsp;приємним</h1>
      <p class="hero__lead">Ми про індивідуальність, пошук причин і створення рішень, які відповідають унікальності кожного пацієнта.</p>
      <div class="hero__cta">
        ${ctaBtn('Записатися на консультацію', { cls: 'btn btn--primary btn--lg' })}
        ${phoneLink('btn btn--ghost btn--lg')}
      </div>
      <ul class="hero__facts">
        <li><b>15+</b><span>років засновник клініки займається імплантацією та хірургією</span></li>
        <li><b>9</b><span>напрямків стоматології в одній клініці</span></li>
        <li><b>500 грн</b><span>вартість консультації стоматолога</span></li>
      </ul>
    </div>
    <div class="hero__media">
      <figure class="hero__photo">${img('clinic-cabinet', 'Стоматологічний кабінет клініки Dr. Voloshchak у Львові', { sizes: '(min-width: 1100px) 46vw, 100vw', eager: true, priority: true })}</figure>
      <figure class="hero__photo2">${img('clinic-scanner', 'Інтраоральний 3D-сканер для цифрової діагностики', { sizes: '(min-width: 1100px) 18vw, 40vw', eager: true })}</figure>
      <a class="hero__badge" href="#doctors">
        <span class="hero__badge-img">${img('doctor-voloshchak', d0.name, { sizes: '64px', eager: true })}</span>
        <span><b>${d0.name}</b><small>Засновник клініки, хірург-імплантолог</small></span>
      </a>
      <svg class="hero__lines" viewBox="0 0 400 340" aria-hidden="true"><path d="M8 8 L170 300 L330 20 M60 8 L170 200 L250 60" fill="none" stroke="currentColor" stroke-width="10" stroke-linecap="round" stroke-linejoin="round"/></svg>
    </div>
  </div>
  <div class="wrap">
    <ul class="hero__bar">
      <li>${icon('pin')}<span>${site.addressFull}</span></li>
      <li>${icon('clock')}<span>${site.hours.map((h) => `${h.days} ${h.time}`).join(', ')}</span></li>
      <li>${icon('shield')}<span>Прозорі ціни без прихованих платежів</span></li>
    </ul>
  </div>
</section>

<section class="services section" id="services" aria-labelledby="services-title">
  <div class="wrap">
    <div class="sec-head sec-head--row reveal">
      <div>
        ${eyebrow('Послуги')}
        <h2 class="h2" id="services-title">Повний цикл стоматології — від діагностики до імплантації</h2>
      </div>
      <p class="sec-head__text">Обирайте напрям, щоб дізнатися деталі та ціни, або запишіться на консультацію — лікар підкаже оптимальне рішення.</p>
    </div>

    <a class="feat reveal" href="${svcUrl(featured)}">
      <div class="feat__img">${img(featured.img, featured.alt, { sizes: '(min-width: 1100px) 56vw, 100vw' })}</div>
      <div class="feat__body">
        <p class="feat__tag">Ключова експертиза клініки</p>
        <h3 class="feat__title">${featured.nameLong}</h3>
        <p class="feat__text">${featured.card}</p>
        <ul class="feat__chips">${['Все на 4', 'Все на 6', 'Синус-ліфтинг', 'Кісткова пластика', 'Седація'].map((x) => `<li>${x}</li>`).join('')}</ul>
        <div class="feat__foot">
          <span class="price-hint"><small>${featured.hint.label}</small>${fmtPrice(featured.hint.value)}</span>
          <span class="link-arrow">Детальніше ${icon('arrow-right')}</span>
        </div>
      </div>
    </a>

    <ol class="svc-list">
      ${rest
        .map(
          (s, i) => `<li class="svc-row reveal">
        <a href="${svcUrl(s)}">
          <span class="svc-row__num">${pad(i + 2)}</span>
          <span class="svc-row__thumb">${img(s.img, s.alt, { sizes: '(min-width: 900px) 280px, 96px' })}</span>
          <span class="svc-row__main"><span class="svc-row__name">${s.name}</span><span class="svc-row__text">${s.card}</span></span>
          <span class="svc-row__price"><small>${s.hint.label}</small>${fmtPrice(s.hint.value)}</span>
          <span class="svc-row__arrow">${icon('arrow-up-right')}</span>
        </a>
      </li>`
        )
        .join('')}
    </ol>
  </div>
</section>

<section class="adv section section--mist" id="advantages" aria-labelledby="adv-title">
  <div class="wrap adv__grid">
    <div class="adv__aside reveal">
      ${eyebrow('Наші переваги')}
      <h2 class="h2" id="adv-title">Наслідуємо природну красу та гармонію</h2>
      <figure class="adv__photo">${img('clinic-team', 'Команда стоматологічної клініки Dr. Voloshchak біля входу до клініки', { sizes: '(min-width: 1100px) 36vw, 100vw' })}</figure>
    </div>
    <ol class="adv__list">
      ${advantages.map((a, i) => `<li class="reveal"><span class="adv__num">${pad(i + 1)}</span><h3>${a.title}</h3><p>${a.text.charAt(0).toUpperCase() + a.text.slice(1)}.</p></li>`).join('')}
    </ol>
  </div>
</section>

<section class="team section section--dark" id="doctors" aria-labelledby="team-title">
  <div class="wrap">
    <div class="founder">
      <figure class="founder__photo reveal">${img('doctor-voloshchak-wide', `${d0.name} — засновник клініки, хірург-імплантолог`, { sizes: '(min-width: 1100px) 50vw, 100vw' })}</figure>
      <div class="founder__body reveal">
        ${eyebrow('Наші лікарі', 'eyebrow--light')}
        <h2 class="h2" id="team-title">${d0.name}</h2>
        <p class="founder__role">${d0.role}</p>
        <blockquote class="founder__quote"><p>«${founder.quote}»</p></blockquote>
        <ul class="founder__points">${founder.points.map((p) => `<li>${icon('check')}<span>${p}</span></li>`).join('')}</ul>
        <div class="founder__cta">${ctaBtn('Записатися до лікаря', { service: 'Імплантація' })}<a class="link-arrow link-arrow--light" href="/services/implantacziya/">Про імплантацію ${icon('arrow-right')}</a></div>
      </div>
    </div>
    <div class="team__grid">
      ${['moskalyk', 'sytnyk', 'tykhon', 'yatsyk', 'pushka'].map((id) => doctorCard(id)).join('')}
    </div>
  </div>
</section>

${casesSection(featured.cases)}

<section class="steps section section--mist" aria-labelledby="steps-title">
  <div class="wrap">
    <div class="sec-head sec-head--row reveal">
      <div>
        ${eyebrow('Перший візит')}
        <h2 class="h2" id="steps-title">Як проходить лікування у нас</h2>
      </div>
      <p class="sec-head__text">Консультація стоматолога — перший крок до здорової усмішки. Далі — лише зрозумілі кроки й ціни.</p>
    </div>
    <ol class="steps__list">
      ${steps.map((s, i) => `<li class="reveal"><span class="steps__num">${pad(i + 1)}</span><h3>${s.title}</h3><p>${s.text}</p></li>`).join('')}
    </ol>
    <div class="steps__cta reveal">${ctaBtn('Записатися на консультацію')}<span class="steps__note">Консультація — <b>500 грн</b></span></div>
  </div>
</section>

<section class="about section" id="about" aria-labelledby="about-title">
  <div class="wrap">
    <div class="about__grid">
      <div class="about__text reveal">
        ${eyebrow('Про клініку')}
        <h2 class="h2" id="about-title">Комфорт пацієнтів і якість лікування — наш пріоритет</h2>
        ${about.map((p) => `<p>${p}</p>`).join('')}
        ${ctaBtn('Записатися на консультацію')}
      </div>
      <figure class="about__video reveal" data-video>
        <video muted loop playsinline preload="none" poster="/assets/video/clinic-tour-poster.webp" aria-label="Відеотур клінікою Dr. Voloshchak" data-src="/assets/video/clinic-tour-720.mp4"></video>
        <button type="button" class="about__play" aria-label="Відтворити або призупинити відео" data-video-toggle>${icon('play')}</button>
        <figcaption>Відеотур клінікою</figcaption>
      </figure>
    </div>
    <ul class="gallery">
      <li class="reveal">${img('clinic-reception', 'Рецепція та зона очікування клініки', { sizes: '(min-width: 900px) 25vw, 50vw' })}</li>
      <li class="reveal">${img('clinic-ct', 'Комп’ютерний томограф для 3D-діагностики', { sizes: '(min-width: 900px) 25vw, 50vw' })}</li>
      <li class="reveal">${img('svc-ortopediya', 'Цифрове планування лікування разом з пацієнтом', { sizes: '(min-width: 900px) 25vw, 50vw' })}</li>
      <li class="reveal">${img('clinic-entrance', 'Вхід до клініки Dr. Voloshchak', { sizes: '(min-width: 900px) 25vw, 50vw' })}</li>
    </ul>
  </div>
</section>

<section class="pteaser section section--mist" aria-labelledby="pteaser-title">
  <div class="wrap pteaser__grid">
    <div class="reveal">
      ${eyebrow('Ціни')}
      <h2 class="h2" id="pteaser-title">${priceIntro.title}</h2>
      <p>${priceIntro.text}</p>
      <ul class="pteaser__principles">${priceIntro.principles.map((p) => `<li>${icon('check')}${p}</li>`).join('')}</ul>
      <a class="btn btn--dark" href="/prajs/"><span>Усі ціни</span>${icon('arrow-right')}</a>
    </div>
    <div class="pteaser__card reveal">
      <p class="pteaser__label">Популярні послуги</p>
      <ul class="pteaser__list">${popular.map(([n, p, s]) => `<li><a href="/services/${s}/"><span>${n}</span><b>${fmtPrice(p)}</b></a></li>`).join('')}</ul>
    </div>
  </div>
</section>

${faqSection()}

${contactSection()}
`;
  const faqLd = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: faq.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })),
  };
  return page({
    path: '/',
    title: 'Стоматологія Dr. Voloshchak у Львові — імплантація та лікування зубів',
    description: 'Стоматологія Dr. Voloshchak у Львові: імплантація, хірургія, терапія, ортопедія, ортодонтія, дитяча стоматологія. Консультація — 500 грн.',
    body,
    active: 'home',
    ld: [faqLd],
    bodyClass: 'is-home',
  });
}

// ---------- SERVICE PAGE ----------
function renderBlock(b) {
  switch (b.type) {
    case 'features':
      return `<div class="blk reveal"><h2 class="h3 blk__title">${b.title}</h2><div class="feats${b.compact ? ' feats--compact' : ''}">${b.items
        .map(
          (it, i) => `<article class="feat-card"><span class="feat-card__num">${pad(i + 1)}</span><h3>${it.title}</h3>${it.text ? `<p>${it.text}</p>` : ''}${it.list ? `<ul class="dash">${it.list.map((l) => `<li>${l}</li>`).join('')}</ul>` : ''}</article>`
        )
        .join('')}</div></div>`;
    case 'checklist':
      return `<div class="blk reveal"><h2 class="h3 blk__title">${b.title}</h2><ul class="checks">${b.items.map((l) => `<li>${icon('check')}<span>${l}</span></li>`).join('')}</ul></div>`;
    case 'callout':
      return `<div class="blk callout reveal">${icon('clock', 'ico callout__ico')}<div><h2 class="h3">${b.title}</h2><p>${b.text}</p></div></div>`;
    case 'chips':
      return `<div class="blk reveal"><h2 class="h3 blk__title">${b.title}</h2><ul class="chips">${b.items.map((l) => `<li>${l}</li>`).join('')}</ul></div>`;
    case 'split':
      return `<div class="blk split reveal">${b.items
        .map((it) => `<article class="split__card">${it.tag ? `<p class="split__tag">${it.tag}</p>` : ''}<h2 class="h3">${it.title}</h2><ul class="dash">${it.list.map((l) => `<li>${l}</li>`).join('')}</ul></article>`)
        .join('')}</div>`;
    case 'prose':
      return `<div class="blk prose reveal"><h2 class="h3 blk__title">${b.title}</h2>${b.paragraphs.map((p) => `<p>${p}</p>`).join('')}</div>`;
    case 'family':
      return `<div class="blk family reveal"><div class="family__head">${icon('heart', 'ico family__ico')}<h2 class="h3">${b.title}</h2></div><div class="family__grid">${b.items
        .map((it) => `<div><h3>${it.title}</h3><p>${it.text}</p></div>`)
        .join('')}</div></div>`;
    case 'statement':
      return `<blockquote class="blk statement reveal"><p>${b.text}</p><footer>${doctors.voloshchak.name}, головний лікар</footer></blockquote>`;
    default:
      return '';
  }
}

function servicePage(s, idx) {
  const others = services.filter((x) => x.slug !== s.slug);
  const docs = s.doctors || [];
  const tocItems = [
    ['about-svc', 'Про послугу'],
    ['prices', 'Ціни'],
    ...(s.cases ? [['cases', 'Результати']] : []),
    ...(docs.length ? [['svc-doctors', docs.length > 1 ? 'Лікарі' : 'Лікар']] : []),
    ['contact', 'Запис'],
  ];
  const body = `
<section class="phero" aria-labelledby="phero-title">
  <div class="wrap">
    <nav class="crumbs" aria-label="Навігаційний ланцюжок"><ol><li><a href="/">Головна</a></li><li><a href="/services/">Послуги</a></li><li aria-current="page">${s.name}</li></ol></nav>
    <div class="phero__grid">
      <div class="phero__copy">
        ${eyebrow(`Послуга ${pad(idx + 1)} / ${pad(services.length)}`)}
        <h1 class="h1 h1--page" id="phero-title">${s.nameLong}</h1>
        <p class="phero__lead">${s.intro}</p>
        <div class="phero__cta">
          ${ctaBtn('Записатися на консультацію', { service: s.name, cls: 'btn btn--primary btn--lg' })}
          ${phoneLink('btn btn--ghost btn--lg')}
        </div>
        <dl class="phero__facts">
          <div><dt>${s.hint.label}</dt><dd>${fmtPrice(s.hint.value)}</dd></div>
          <div><dt>Консультація</dt><dd>500 грн</dd></div>
          <div><dt>Графік</dt><dd>${site.hours.map((h) => `${h.days} ${h.time}`).join('<br>')}</dd></div>
        </dl>
      </div>
      <figure class="phero__img">${img(s.img, s.alt, { sizes: '(min-width: 1100px) 46vw, 100vw', eager: true, priority: true })}</figure>
    </div>
  </div>
  <nav class="toc" aria-label="Розділи сторінки"><div class="wrap"><ul>${tocItems.map(([id, l]) => `<li><a href="#${id}">${l}</a></li>`).join('')}</ul></div></nav>
</section>

<section class="svc-body section" id="about-svc" aria-label="Про послугу">
  <div class="wrap svc-body__grid">
    <div class="svc-body__main">
      ${s.blocks.map(renderBlock).join('\n')}
      <figure class="svc-body__img reveal">${img(s.img2, s.alt2, { sizes: '(min-width: 1100px) 760px, 100vw' })}</figure>
    </div>
    <aside class="svc-aside">
      <div class="svc-aside__card">
        <p class="svc-aside__label">${s.name}</p>
        <p class="svc-aside__price"><small>${s.hint.label}</small>${fmtPrice(s.hint.value)}</p>
        <p class="svc-aside__text">Точна вартість — після консультації та діагностики, за індивідуальним планом лікування.</p>
        ${ctaBtn('Записатися', { service: s.name, cls: 'btn btn--primary btn--block' })}
        <a class="svc-aside__phone" href="tel:${phone.tel}" data-track="phone">${icon('phone')}${phone.display}</a>
        <p class="svc-aside__meta">${site.hours.map((h) => `${h.days} ${h.time}`).join(' · ')}</p>
      </div>
    </aside>
  </div>
</section>

<section class="sprices section section--mist" id="prices" aria-labelledby="prices-title">
  <div class="wrap sprices__grid">
    <div class="sprices__head reveal">
      ${eyebrow('Ціни')}
      <h2 class="h2" id="prices-title">Вартість: ${s.name.toLowerCase()}</h2>
      <p>Чесні та зрозумілі ціни без прихованих доплат. Остаточна вартість формується на основі індивідуального плану лікування.</p>
      <a class="link-arrow" href="/prajs/">Повний прайс клініки ${icon('arrow-right')}</a>
    </div>
    <div class="sprices__table reveal">
      ${priceTable(s.prices, { caption: `Ціни: ${s.name}` })}
      <div class="sprices__cta"><span>Не впевнені, що саме вам потрібно?</span>${ctaBtn('Отримати консультацію', { service: s.name, cls: 'btn btn--dark btn--sm' })}</div>
    </div>
  </div>
</section>

${s.cases ? casesSection(s.cases, { cta: true }) : ''}

${
  docs.length
    ? `<section class="sdocs section" id="svc-doctors" aria-labelledby="sdocs-title">
  <div class="wrap">
    <div class="sdocs__wrap${docs.length === 1 ? ' sdocs__wrap--one' : ''}">
      <div class="sec-head reveal">${eyebrow(docs.length > 1 ? 'Лікарі напряму' : 'Ваш лікар')}<h2 class="h2" id="sdocs-title">Хто вас лікуватиме</h2><p class="sec-head__text">Познайомтеся з лікарем ще до візиту. На консультації ви обговорите свій випадок і план лікування особисто.</p>${ctaBtn('Записатися на консультацію', { service: s.name, cls: 'btn btn--primary' })}</div>
      <div class="sdocs__grid">${docs.map((id) => doctorCard(id, { showLink: false })).join('')}</div>
    </div>
  </div>
</section>`
    : ''
}

<section class="others section" aria-labelledby="others-title">
  <div class="wrap">
    <div class="sec-head sec-head--row reveal"><div>${eyebrow('Інші послуги')}<h2 class="h2" id="others-title">Комплексне лікування в одній клініці</h2></div><a class="link-arrow" href="/services/">Усі послуги ${icon('arrow-right')}</a></div>
    <ul class="others__grid">${others
      .map((o) => `<li class="reveal"><a href="${svcUrl(o)}" class="ocard"><span class="ocard__img">${img(o.img, o.alt, { sizes: '(min-width: 1100px) 300px, 50vw' })}</span><span class="ocard__name">${o.name}</span><span class="ocard__hint">${o.hint.label} — ${fmtPrice(o.hint.value)}</span></a></li>`)
      .join('')}</ul>
  </div>
</section>

${contactSection({ service: s.name, title: `Запишіться: ${s.name.toLowerCase()}`, text: 'Залиште номер телефону — ми зв’яжемося з вами найближчим часом, відповімо на запитання та підберемо зручний час візиту.' })}
`;
  const ld = [
    {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Головна', item: `${site.url}/` },
        { '@type': 'ListItem', position: 2, name: 'Послуги', item: `${site.url}/services/` },
        { '@type': 'ListItem', position: 3, name: s.name, item: `${site.url}${svcUrl(s)}` },
      ],
    },
    {
      '@context': 'https://schema.org',
      '@type': 'MedicalProcedure',
      name: s.nameLong,
      description: s.intro,
      url: `${site.url}${svcUrl(s)}`,
      provider: { '@id': `${site.url}/#clinic` },
    },
  ];
  return page({ path: svcUrl(s), title: s.seoTitle, description: s.seoDesc, body, active: s.slug, ld, ogImage: `/assets/img/${s.img}-1024.webp` });
}

// ---------- SERVICES INDEX ----------
function servicesIndex() {
  const body = `
<section class="phero phero--simple" aria-labelledby="sx-title">
  <div class="wrap">
    <nav class="crumbs" aria-label="Навігаційний ланцюжок"><ol><li><a href="/">Головна</a></li><li aria-current="page">Послуги</li></ol></nav>
    <div class="phero__simple">
      <div>${eyebrow('Послуги')}<h1 class="h1 h1--page" id="sx-title">Послуги стоматології Dr.&nbsp;Voloshchak</h1></div>
      <p class="phero__lead">Комплексне лікування, що базується на доказовій медицині та новітніх методах відновлення усмішки — від консультації та діагностики до імплантації.</p>
    </div>
  </div>
</section>
<section class="section sx">
  <div class="wrap">
    <ul class="sx__grid">${[...services.filter((s) => s.featured), ...services.filter((s) => !s.featured)]
      .map(
        (s) => `<li class="reveal${s.featured ? ' sx__item--wide' : ''}"><a class="scard" href="${svcUrl(s)}">
      <span class="scard__img">${img(s.img, s.alt, { sizes: s.featured ? '(min-width: 1100px) 66vw, 100vw' : '(min-width: 1100px) 33vw, (min-width: 700px) 50vw, 100vw' })}</span>
      <span class="scard__body"><span class="scard__num">${s.featured ? 'Ключова експертиза клініки' : pad(services.indexOf(s) + 1)}</span><span class="scard__name">${s.name}</span><span class="scard__text">${s.card}</span><span class="scard__foot"><span class="price-hint"><small>${s.hint.label}</small>${fmtPrice(s.hint.value)}</span>${icon('arrow-up-right', 'ico scard__arrow')}</span></span>
    </a></li>`
      )
      .join('')}</ul>
  </div>
</section>
${contactSection()}
`;
  return page({
    path: '/services/',
    title: 'Послуги стоматології у Львові — ціни | Dr. Voloshchak',
    description: 'Діагностика, терапія, ортопедія, хірургія, дитяча стоматологія, пародонтологія, ендодонтія, імплантація та ортодонтія у Львові. Прозорі ціни, запис онлайн.',
    body,
    active: 'services',
  });
}

// ---------- PRICE PAGE ----------
function pricePage() {
  const body = `
<section class="prhero" aria-labelledby="pr-title">
  <div class="prhero__media" aria-hidden="true">
    <video muted loop playsinline preload="none" poster="/assets/video/clinic-tour-poster.webp" data-src="/assets/video/clinic-tour-720.mp4" data-autoplay></video>
  </div>
  <div class="wrap prhero__inner">
    <nav class="crumbs crumbs--light" aria-label="Навігаційний ланцюжок"><ol><li><a href="/">Головна</a></li><li aria-current="page">Ціни</li></ol></nav>
    ${eyebrow('Прайс', 'eyebrow--light')}
    <h1 class="h1 h1--page" id="pr-title">${priceIntro.title}</h1>
    <p class="prhero__lead">${priceIntro.text}</p>
    <ul class="prhero__principles">${priceIntro.principles.map((p) => `<li>${icon('check')}${p}</li>`).join('')}</ul>
  </div>
</section>
<section class="plist section" aria-label="Прайс-лист">
  <div class="wrap plist__grid">
    <aside class="plist__nav">
      <div class="plist__search">
        ${icon('search')}
        <label class="sr-only" for="price-search">Пошук послуги</label>
        <input id="price-search" type="search" placeholder="Пошук: коронка, КТ, імплант…" autocomplete="off" data-price-search>
      </div>
      <nav aria-label="Категорії прайсу"><ul class="plist__cats">${services.map((s) => `<li><a href="#p-${s.slug}" data-spy="p-${s.slug}">${s.name}<span>${s.prices.length}</span></a></li>`).join('')}</ul></nav>
      <div class="plist__help">
        <p>Не знаєте, яка послуга вам потрібна?</p>
        ${ctaBtn('Записатися на консультацію', { cls: 'btn btn--primary btn--block btn--sm' })}
      </div>
    </aside>
    <div class="plist__body">
      <p class="plist__empty" hidden data-price-empty>Нічого не знайдено. Спробуйте інший запит або <button type="button" class="linkbtn" data-modal-open>залиште заявку</button> — підкажемо.</p>
      ${services
        .map(
          (s) => `<section class="pcat reveal" id="p-${s.slug}" aria-labelledby="pt-${s.slug}" data-price-cat>
        <header class="pcat__head"><h2 class="h3" id="pt-${s.slug}">${s.name}</h2><a class="link-arrow" href="${svcUrl(s)}">Про послугу ${icon('arrow-right')}</a></header>
        ${priceTable(s.prices, { caption: `Ціни: ${s.name}` })}
        <div class="pcat__foot">${ctaBtn('Записатися', { service: s.name, cls: 'btn btn--ghost btn--sm' })}</div>
      </section>`
        )
        .join('')}
      <p class="plist__note">Вартість лікування формується на основі індивідуального плану, сучасних методів та якісних матеріалів. Ціни в євро та гривнях вказані так, як їх встановлює клініка.</p>
    </div>
  </div>
</section>
${contactSection()}
`;
  return page({
    path: '/prajs/',
    title: 'Ціни на стоматологічні послуги у Львові — прайс | Dr. Voloshchak',
    description: 'Ціни стоматології Dr. Voloshchak у Львові: консультація 500 грн, КТ 1000 грн, коронки від 300 €, імплантація від 450 €. Без прихованих доплат.',
    body,
    active: 'prices',
  });
}

// ---------- PRIVACY ----------
function privacyPage() {
  const p = legal.privacy;
  const body = `
<section class="phero phero--simple" aria-labelledby="pp-title">
  <div class="wrap">
    <nav class="crumbs" aria-label="Навігаційний ланцюжок"><ol><li><a href="/">Головна</a></li><li aria-current="page">${p.title}</li></ol></nav>
    <h1 class="h1 h1--page" id="pp-title">${p.title}</h1>
  </div>
</section>
<section class="section legal"><div class="wrap legal__body">
${p.sections
  .map(
    (sec) => `${sec.title ? `<h2 class="h3">${sec.title}</h2>` : ''}${sec.paragraphs.map((x) => `<p>${x}</p>`).join('')}${sec.list ? `<ul>${sec.list.map((x) => `<li>${x}</li>`).join('')}</ul>` : ''}${(sec.after || []).map((x) => `<p>${x}</p>`).join('')}`
  )
  .join('\n')}
</div></section>`;
  return page({ path: '/polityka-konfidenczijnosti/', title: 'Політика конфіденційності | Dr. Voloshchak', description: 'Політика конфіденційності сайту стоматологічної клініки Dr. Voloshchak у Львові.', body });
}

// ---------- THANK YOU ----------
function thanksPage() {
  const body = `
<section class="thanks">
  <div class="wrap thanks__grid">
    <div class="thanks__copy">
      <span class="thanks__ok" aria-hidden="true">${icon('check')}</span>
      <h1 class="h1 h1--page">Дякуємо! Ваша заявка прийнята</h1>
      <p class="thanks__lead">Зв’яжемося з вами зовсім скоро, щоб допомогти обрати зручний час для консультації або лікування.</p>
      <div class="thanks__cta"><a class="btn btn--primary" href="/"><span>Повернутися на головну</span>${icon('arrow-right')}</a><a class="btn btn--ghost" href="/prajs/"><span>Переглянути ціни</span></a></div>
      <div class="thanks__info">
        <p>Якщо питання термінове — зателефонуйте нам:</p>
        ${site.phones.map((p) => `<a href="tel:${p.tel}" data-track="phone">${icon('phone')}${p.display}</a>`).join('')}
        <p class="thanks__social">Слідкуйте за нами:</p>
        ${socials()}
      </div>
    </div>
    <figure class="thanks__img">${img('clinic-reception', 'Рецепція клініки Dr. Voloshchak', { sizes: '(min-width: 1100px) 45vw, 100vw', eager: true })}</figure>
  </div>
</section>`;
  return page({ path: '/storinka-podyaky/', title: 'Дякуємо за заявку | Dr. Voloshchak', description: 'Ваша заявка прийнята. Ми зв’яжемося з вами найближчим часом.', body, noindex: true, bodyClass: 'is-thanks' });
}

// ---------- 404 ----------
function notFoundPage() {
  const body = `
<section class="thanks nf">
  <div class="wrap">
    <p class="nf__code">404</p>
    <h1 class="h1 h1--page">Сторінку не знайдено</h1>
    <p class="thanks__lead">Можливо, її було переміщено. Оберіть потрібний розділ або запишіться на консультацію.</p>
    <div class="thanks__cta"><a class="btn btn--primary" href="/"><span>На головну</span>${icon('arrow-right')}</a><a class="btn btn--ghost" href="/services/"><span>Послуги</span></a><a class="btn btn--ghost" href="/prajs/"><span>Ціни</span></a></div>
  </div>
</section>`;
  return page({ path: '/404.html', title: 'Сторінку не знайдено | Dr. Voloshchak', description: 'Сторінку не знайдено.', body, noindex: true });
}

// ---------- write ----------
// Prefix root-absolute URLs (href, src, srcset, …) with BASE for sub-path hosting.
function withBase(html) {
  if (!BASE) return html;
  const fix = (u) => (u.startsWith('/') && !u.startsWith('//') ? BASE + u : u);
  return html
    .replace(/\b(href|src|poster|data-src|action)="([^"]*)"/g, (m, a, v) => `${a}="${fix(v)}"`)
    .replace(/\bsrcset="([^"]*)"/g, (m, v) => `srcset="${v.split(',').map((part) => part.trim().replace(/^\S+/, fix)).join(', ')}"`)
    .replace(/url\((\/[^/][^)]*)\)/g, (m, v) => `url(${BASE}${v})`);
}

function write(rel, html) {
  if (rel.endsWith('.html')) {
    html = withBase(html);
    if (PREVIEW) html = html.replace(/<meta name="robots" content="[^"]*">/, '<meta name="robots" content="noindex, nofollow">');
  }
  const file = join(OUT, rel);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, html);
}

function minifyCss(css) {
  return css
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/\s+/g, ' ')
    .replace(/\s*([{}:;,>~])\s*/g, '$1')
    .replace(/;}/g, '}')
    .trim();
}

if (existsSync(OUT)) rmSync(OUT, { recursive: true });
mkdirSync(OUT, { recursive: true });
const previewSkip = ['.htaccess', 'send.php', 'config.example.php'];
cpSync(STATIC, OUT, { recursive: true, filter: (src) => !src.endsWith('_meta.json') && !(PREVIEW && previewSkip.some((f) => src.endsWith(f))) });
if (BASE) {
  const mf = join(OUT, 'site.webmanifest');
  writeFileSync(mf, readFileSync(mf, 'utf8').replace(/"src": "\//g, `"src": "${BASE}/`));
}
const css = readFileSync(join(ROOT, 'assets/css/fonts.css'), 'utf8') + '\n' + readFileSync(join(ROOT, 'assets/css/main.css'), 'utf8');
mkdirSync(join(OUT, 'assets/css'), { recursive: true });
writeFileSync(join(OUT, 'assets/css/main.css'), withBase(minifyCss(css)));
mkdirSync(join(OUT, 'assets/js'), { recursive: true });
const js = readFileSync(join(ROOT, 'assets/js/main.js'), 'utf8').replace('__SITE_CONFIG__', JSON.stringify({ gtm: site.gtm, binotel: site.binotel, hosts: site.productionHosts, endpoint: BASE + site.formEndpoint, thanks: BASE + site.thankYouPath, demo: PREVIEW }));
writeFileSync(join(OUT, 'assets/js/main.js'), js);

write('index.html', home());
write('services/index.html', servicesIndex());
services.forEach((s, i) => write(`services/${s.slug}/index.html`, servicePage(s, i)));
write('prajs/index.html', pricePage());
write('polityka-konfidenczijnosti/index.html', privacyPage());
write('storinka-podyaky/index.html', thanksPage());
write('404.html', notFoundPage());

const urls = ['/', '/services/', ...services.map(svcUrl), '/prajs/', '/polityka-konfidenczijnosti/'];
const today = new Date().toISOString().slice(0, 10);
write(
  'sitemap.xml',
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls
    .map((u) => `  <url><loc>${site.url}${u}</loc><lastmod>${today}</lastmod><priority>${u === '/' ? '1.0' : u.startsWith('/services/') && u !== '/services/' ? '0.8' : '0.6'}</priority></url>`)
    .join('\n')}\n</urlset>\n`
);
write('robots.txt', `User-agent: *\nAllow: /\nDisallow: /send.php\nDisallow: /storinka-podyaky/\n\nSitemap: ${site.url}/sitemap.xml\n`);
if (PREVIEW) writeFileSync(join(OUT, 'robots.txt'), 'User-agent: *\nDisallow: /\n');
console.log(`Built ${urls.length + 2} pages into ${process.env.OUT_DIR || 'dist'}/${BASE ? ` (base ${BASE})` : ''} (v=${ver}); icons: ${Object.keys(icons).length}`);
