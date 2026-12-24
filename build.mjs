// Сборка сайта: node build.mjs. BASE нужен только для предпросмотра в подпапке.
import fs from 'node:fs';
import { CATEGORIES, PERIODS, QUICK, esc, todayPhuket, longDate, range, select, initialState, groups, dateStrip, plural, flame } from './src/lib.mjs';

const SITE = 'https://squadphuket.com', LIVE = 'https://squad-phuket.iridescentpony3.chatgpt.site';
const BASE = process.env.BASE || '', OUT = 'dist', today = todayPhuket();
if (BASE && !/^\/[a-z0-9-]+$/.test(BASE)) { console.error('Неверный BASE: ' + BASE); process.exit(1); }
const TG = 'https://t.me/+QcJ_IPmFElE3Zjli', read = p => fs.readFileSync(p, 'utf8');
const { events, updatedAt } = JSON.parse(read('data/events.json'));

// Проверка данных: при ошибке сборка падает и на сайте остаётся прошлая версия.
const errors = [], ids = new Set();
for (const e of events) {
  for (const k of ['id', 'title', 'date', 'time', 'venue', 'area', 'category', 'price', 'description', 'source', 'sourceName', 'verifiedAt']) if (typeof e[k] !== 'string' || !e[k].trim()) errors.push(`${e.id}: нет поля ${k}`);
  if (!/^[a-z0-9-]+$/.test(e.id)) errors.push(`${e.id}: id только из a-z, 0-9 и дефиса`);
  if (ids.has(e.id)) errors.push(`${e.id}: повтор id`); ids.add(e.id);
  for (const d of [e.date, e.endDate]) if (d !== undefined && (!/^\d{4}-\d\d-\d\d$/.test(d) || isNaN(Date.parse(d)))) errors.push(`${e.id}: неверная дата ${d}`);
  if (e.endDate && e.endDate < e.date) errors.push(`${e.id}: конец раньше начала`);
  if (!CATEGORIES.includes(e.category)) errors.push(`${e.id}: неизвестная категория ${e.category}`);
  if (!/^https?:\/\//.test(e.source)) errors.push(`${e.id}: источник должен быть ссылкой`);
  if (e.imageUrl !== undefined && (!/^\/posters\/[\w./-]+$/.test(e.imageUrl) || !fs.existsSync('public' + e.imageUrl))) errors.push(`${e.id}: нет файла постера ${e.imageUrl}`);
  if (isNaN(Date.parse(e.verifiedAt))) errors.push(`${e.id}: неверное verifiedAt`);
}
const pins = JSON.parse(read('data/pinned.json'));
for (const p of pins) {
  if (!ids.has(p.id)) errors.push(`закреп ${p.id}: нет такого события`);
  if (isNaN(Date.parse(p.until))) errors.push(`закреп ${p.id}: неверное until`);
  if (!fs.existsSync('public' + p.poster)) errors.push(`закреп ${p.id}: нет файла постера`);
}
const topList = JSON.parse(read('data/top.json'));
for (const t of topList) if (!t.why) errors.push(`топ-10 ${t.id}: нет поля why`);
if (errors.length) { console.error(errors.join('\n')); process.exit(1); }
const live = pins.filter(p => Date.now() < Date.parse(p.until)), hotIds = live.map(p => p.id);

// Топ-10: первые десять непрошедших из data/top.json, по дате. Удалённые из афиши события пропускаются.
const top = topList.map(t => ({ ...t, e: events.find(e => e.id === t.id) })).filter(t => t.e && (t.e.endDate || t.e.date) >= today).slice(0, 10).sort((a, b) => a.e.date.localeCompare(b.e.date));
const topTitle = top.length === 10 ? 'Топ-10 событий' : 'Топ событий';
const topPic = e => e.imageUrl ? `<img src="${esc(e.imageUrl)}" alt="" loading="lazy" decoding="async">` : `<span>${esc(e.title.split(' — ')[0])}</span>`;
const plane = '<svg width="19" height="19" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M22 3 2.9 10.4c-1.3.5-1.3 1.2-.3 1.5l4.9 1.5 11.3-7.1c.5-.3 1-.1.6.2L10.2 15l-.3 5c.5 0 .7-.2 1-.5l2.4-2.3 5 3.7c.9.5 1.6.2 1.8-.9L23 4.5c.3-1.3-.5-1.8-1-1.5Z"/></svg>';
const ext = 'target="_blank" rel="noreferrer"';
const brand = '<a class="brand" href="/" aria-label="Squad Phuket — главная"><span class="brand-mark">S<span>.</span></span><span class="brand-text">SQUAD<span>PHUKET</span></span></a>';
const header = `<header class="site-header"><div class="wrap header-inner">${brand}<nav aria-label="Главная навигация"><a href="/today">Сегодня</a><a href="/weekend">Выходные</a><a href="/top-10">Топ-10</a><a href="/guide">Гид</a><a href="/nearby">Кто рядом</a><a href="/#community">Комьюнити</a><a class="nav-partner" href="/#partners">Партнёрам</a></nav><div class="header-actions"><a class="button header-partner" href="/#partners">Стать партнёром</a><a class="button header-cta" href="${TG}" ${ext}>${plane} <span>Вступить в чат</span></a></div></div></header>`;
const footer = `<footer class="footer"><div class="wrap footer-inner">${brand}<p>Независимая афиша и русскоязычное сообщество Пхукета.<br>Расписание и цены уточняйте у организаторов.</p><div class="footer-links"><a href="https://t.me/squad_phuket" ${ext}>Предложить событие</a><a href="/#partners">Стать партнёром</a><a href="/api/events.json">Открытые данные афиши</a><a href="/guide">Гид по острову</a></div></div></footer>`;
const community = `<section id="community" class="community"><div class="community-content"><span class="small-label">SQUAD PHUKET</span><h2>Не просто остров.<br>Свои люди.</h2><p>Знакомься, находи компанию на фестивали и пляжные вечеринки, обсуждай планы и делись тем, что происходит на Пхукете.</p><div class="actions"><a class="button orange" href="${TG}" ${ext}>${plane} Вступить в Squad</a><a class="button secondary" href="https://t.me/+hEeeV9PITwZhZjUy" ${ext}>Чат вечеринок</a><a class="button secondary" href="/nearby">Карта участников</a></div></div><div class="community-motif" aria-hidden="true">S<span>.</span></div></section>`;

const pinned = (p, linked = true) => { const a = linked ? [`<a class="hot-poster" href="/events/${p.id}">`, '</a>'] : ['<div class="hot-poster">', '</div>'];
  return `<article class="hot-event" data-id="${p.id}" data-until="${p.until}"><!-- закреп -->${a[0]}<img src="${p.poster}" width="880" height="1100" alt="${esc(p.posterAlt)}">${a[1]}<div class="hot-body"><div class="hot-labels"><span class="hot-badge">${flame}HOT</span>${linked ? '<span class="hot-pin">Закреплено</span>' : ''}</div><h3>${linked ? `<a href="/events/${p.id}">${esc(p.title)}</a>` : 'Билеты со скидкой'}</h3><p class="hot-when">${esc(p.when)} <a href="${esc(p.mapUrl)}" ${ext}>${esc(p.place)}</a></p><p class="hot-text">${esc(p.text)}</p><p class="hot-sale">${esc(p.sale)}</p><dl class="hot-prices">${p.prices.map(([n, x, o]) => `<div><dt>${esc(n)}</dt><dd><strong>${esc(x)}</strong> <s>${esc(o)}</s></dd></div>`).join('')}</dl><div class="actions">${p.buttons.map(([t, u], i) => `<a class="button ${i ? 'hot-secondary' : 'orange'}" href="${esc(u)}" ${ext}>${esc(t)}</a>`).join('')}</div><small>${esc(p.note)}</small></div></article>`; };

const topStrip = top.length < 3 ? '' : `<div class="top-block"><div class="top-head"><h3>${topTitle}</h3><a class="details-link" href="/top-10">Вся подборка →</a></div><div class="top-strip">${top.map(({ e }) => `<a class="top-card" href="/events/${e.id}"><div class="top-pic">${topPic(e)}</div><small>${longDate(e.date)}</small><strong>${esc(e.title)}</strong></a>`).join('')}</div></div>`;
const topPage = `<main class="wrap subpage"><p class="overline">Выбор Squad Phuket</p><h1>${topTitle}<br>на Пхукете<span>.</span></h1><p class="lead">Концерты, вечеринки, Новый год и прогулка по Старому городу: то, ради чего стоит выбраться из дома. Идём по датам.</p><ol class="top-list">${top.map(({ e, why }) => `<li><a class="top-pic" href="/events/${e.id}" tabindex="-1" aria-hidden="true">${topPic(e)}</a><div><p class="top-when">${longDate(e.date)}, ${esc(e.time)}</p><h2><a href="/events/${e.id}">${esc(e.title)}</a></h2><p class="top-why">${esc(why)}</p><p class="top-info">${esc(e.venue)}<br>${esc(e.price)}</p><a class="details-link" href="/events/${e.id}">Подробнее</a></div></li>`).join('')}</ol><p class="top-note">Цены и наличие билетов меняются, проверяй их у организатора.</p><div class="actions"><a class="button orange" href="${TG}" ${ext}>${plane} Найти компанию в чате</a><a class="button secondary" href="/">Вся афиша</a></div></main>`;

const stamp = new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Bangkok' }).format(new Date(updatedAt));
function list(period) {
  const l = select(events, initialState(period), today), areas = [...new Set(events.map(e => e.area))].sort();
  return `<section id="events" class="events-section" data-base="${BASE}" data-period="${period}"><div class="section-head"><div><p class="overline">АФИША ОСТРОВА</p><h2>Найди свой план.</h2></div><div class="freshness"><span class="status-dot"></span> Проверено ${stamp} (ICT)</div></div>${live.map(p => pinned(p)).join('')}${period === 'all' ? topStrip : ''}<div class="filters"><div class="period-row" role="group" aria-label="Период">${PERIODS.map(([k, t]) => `<button class="pill${k === period ? ' active' : ''}" data-period-btn="${k}" aria-pressed="${k === period}">${t}</button>`).join('')}</div><div class="search-row"><div class="search-box"><svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m16 16 4 4"/></svg><input type="search" placeholder="Артист, место или событие" aria-label="Поиск по афише"></div><select aria-label="Район Пхукета">${['Все районы', ...areas].map(a => `<option>${esc(a)}</option>`).join('')}</select></div><div class="date-strip" aria-label="Даты">${dateStrip(today, '')}</div><div class="category-row" role="group" aria-label="Категории">${['Все', ...CATEGORIES].map(c => `<button class="chip${c === 'Все' ? ' chosen' : ''}" data-category="${c}" aria-pressed="${c === 'Все'}">${c}</button>`).join('')}</div><div class="quick-filters">${QUICK.map(([k, t]) => `<button class="chip" data-quick="${k}" aria-pressed="false">${t}</button>`).join('')}<button class="chip" data-favs aria-pressed="false">♡ Избранное </button></div></div><div class="view-toolbar"><div class="segmented"><button class="selected" data-view="list" aria-pressed="true">Список</button><button data-view="map" aria-pressed="false">Карта</button></div><a class="details-link" href="/nearby">Найти компанию →</a></div><div data-map></div><div class="results-count" aria-live="polite">${l.length} ${plural(l.length)} · время Пхукета</div><div data-list>${groups(l, today, '', [], hotIds)}</div></section>`;
}
const home = (h1, period) => `<main class="wrap main"><section class="hero"><div class="hero-image" role="img" aria-label="Иллюстрация пляжного заката на Пхукете"></div><div class="hero-content"><div class="hero-date"><span class="tiny-sun">✳</span> <span data-today>${longDate(today)}</span> · Пхукет, Таиланд</div><h1>${h1}<span>.</span></h1><p>Узнай, куда пойти на Пхукете сегодня. От фестивалей и ночных сетов до неспешных встреч, рынков и новых знакомств.</p><div class="actions"><a class="button orange" href="#events">Смотреть афишу</a><a class="button glass" href="/nearby">Найти компанию</a></div></div><div class="hero-credit">Иллюстрация атмосферы острова</div></section><div class="quick-nav"><a href="/today"><span>◉</span><div><strong>Сегодня на Пхукете</strong><small>Планы на ближайшие часы</small></div></a><a href="/weekend"><span>☀</span><div><strong>Куда на выходных</strong><small>Пятница — воскресенье</small></div></a><a href="/guide"><span>✳</span><div><strong>Чем заняться</strong><small>Гид и идеи на каждый день</small></div></a></div><a class="nearby-banner" href="/nearby"><div><strong>Кто рядом?</strong><span>Найди участников Squad для вечеринок и встреч на острове.</span></div><span>Открыть карту →</span></a>${list(period)}${community}${read('src/partners.html')}</main>`;

function eventPage(e) {
  const p = live.find(x => x.id === e.id), map = 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(`${e.venue}, ${e.area}, Phuket, Thailand`);
  const checked = new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Bangkok' }).format(new Date(e.verifiedAt));
  return `<main class="wrap subpage"><a class="crumb" href="/">← Вся афиша</a><div class="detail-cover"><p class="overline">${esc(e.category)}</p><h1>${esc(e.title)}<span>.</span></h1><p>${range(e)} · ${esc(e.time)}</p></div>${p ? pinned(p, false) : ''}<div class="detail-grid"><article>${e.imageUrl && !p ? `<figure class="detail-poster"><img src="${esc(e.imageUrl)}" alt="Постер: ${esc(e.title)}"><figcaption>Изображение: ${esc(e.sourceName)}</figcaption></figure>` : ''}<h2>О событии</h2><p class="lead">${esc(e.description)}</p><p>Проверь актуальный статус, условия входа и стоимость по ссылке организатора.</p><a class="button orange" href="${esc(e.source)}" ${ext}>Источник и билеты</a></article><aside class="detail-info"><dl><dt>Место</dt><dd>${esc(e.venue)}</dd><dt>Район</dt><dd>${esc(e.area)}</dd><dt>Стоимость</dt><dd>${esc(e.price)}</dd><dt>Источник</dt><dd>${esc(e.sourceName)}</dd><dt>Проверка</dt><dd>${checked}</dd></dl><div class="detail-links"><a class="button orange" href="/nearby?event=${e.id}">Найти компанию на событие</a><a class="button secondary" href="${esc(map)}" ${ext}>Открыть место на карте</a><a class="button secondary" href="${TG}" ${ext}>${plane} Чат Squad в Telegram</a></div></aside></div></main>`;
}
const ld = o => `<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', ...o }).replace(/</g, '\\u003c')}</script>`;
function page(path, title, desc, body, extra = '', image = '/images/phuket-sunset.jpg') {
  const url = SITE + (path === '/' ? '/' : path);
  const html = `<!DOCTYPE html><html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${esc(title)}</title><meta name="description" content="${esc(desc)}"><meta name="robots" content="${BASE || path === '/404' ? 'noindex' : 'index, follow'}"><meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}"><meta property="og:site_name" content="Squad Phuket"><meta property="og:type" content="website"><meta property="og:locale" content="ru_RU"><meta property="og:url" content="${url}"><meta property="og:image" content="${SITE}${image}"><meta name="twitter:card" content="summary_large_image"><link rel="icon" href="/favicon.svg"><link rel="canonical" href="${url}"><link rel="stylesheet" href="/style.css?v=${version}">${extra}</head><body>${header}${body}${footer}<script type="module" src="/js/app.js?v=${version}"></script></body></html>`;
  write(path === '/' ? 'index.html' : path.slice(1) + '.html', html);
}
function write(f, s) {
  if (BASE && f.endsWith('.html')) s = s.replace(/(href|src)="\/(?!\/)/g, `$1="${BASE}/`);
  fs.mkdirSync(`${OUT}/${f}`.replace(/\/[^/]*$/, ''), { recursive: true }); fs.writeFileSync(`${OUT}/${f}`, s);
}
const version = Date.now().toString(36);
fs.rmSync(OUT, { recursive: true, force: true }); fs.cpSync('public', OUT, { recursive: true });
write('style.css', (read('src/base.css') + '\n' + read('src/extra.css')).replaceAll('/images/phuket-sunset.png', BASE + '/images/phuket-sunset.jpg'));
for (const f of ['app.js', 'lib.mjs', 'map.mjs']) write('js/' + f.replace('.mjs', '.js'), read('src/' + f).replace(/'\.\/(lib|map)\.mjs'/g, `'./$1.js?v=${version}'`));
write('api/events.json', JSON.stringify({ updatedAt, timezone: 'Asia/Bangkok', events }));

const upcoming = select(events, initialState('all'), today);
page('/', 'Squad Phuket — афиша Пхукета сегодня, события и тусовки', 'Куда пойти на Пхукете сегодня? Актуальная афиша, вечеринки, фестивали, рынки, концерты, события на выходные и Telegram-сообщество Squad Phuket.', home('Остров.<br>Люди.<br>События', 'all'),
  ld({ '@graph': [{ '@type': 'Organization', name: 'Squad Phuket', url: SITE, sameAs: [TG], description: 'Русскоязычное сообщество и афиша Пхукета' }, { '@type': 'WebSite', name: 'Squad Phuket', url: SITE, inLanguage: 'ru' }, { '@type': 'ItemList', name: 'Ближайшие мероприятия на Пхукете', itemListElement: upcoming.slice(0, 20).map((e, i) => ({ '@type': 'ListItem', position: i + 1, url: `${SITE}/events/${e.id}`, name: e.title })) }] }));
page('/today', 'Что происходит на Пхукете сегодня | Squad Phuket', 'Афиша Пхукета на сегодня: вечеринки, концерты, рынки, спорт и встречи.', home('Что происходит<br>сегодня', 'today'));
page('/weekend', 'Куда пойти на Пхукете на выходных | Squad Phuket', 'Афиша Пхукета на выходные: вечеринки, концерты, фестивали и встречи.', home('Выходные<br>на Пхукете', 'weekend'));
page('/guide', 'Чем заняться на Пхукете — идеи на каждый день | Squad Phuket', 'Что посмотреть и куда сходить на Пхукете: Old Town, пляжи, закат Promthep Cape, ночные рынки и афиша.', read('src/guide.html'));
page('/top-10', `${topTitle} на Пхукете | Squad Phuket`, 'Куда сходить на Пхукете: главные концерты, вечеринки и бесплатные события в подборке Squad Phuket.', topPage,
  ld({ '@type': 'ItemList', name: `${topTitle} на Пхукете`, itemListElement: top.map(({ e }, i) => ({ '@type': 'ListItem', position: i + 1, url: `${SITE}/events/${e.id}`, name: e.title })) }), top.find(t => t.e.imageUrl)?.e.imageUrl);
for (const e of events) page('/events/' + e.id, `${e.title} — ${range(e)} | Squad Phuket`, e.description, eventPage(e),
  ld({ '@type': 'Event', name: e.title, startDate: e.date, ...(e.endDate && { endDate: e.endDate }), eventAttendanceMode: 'https://schema.org/OfflineEventAttendanceMode', location: { '@type': 'Place', name: e.venue, address: { '@type': 'PostalAddress', addressLocality: 'Phuket', addressRegion: e.area, addressCountry: 'TH' } }, description: e.description, ...(e.imageUrl && { image: SITE + e.imageUrl }), url: `${SITE}/events/${e.id}` }), live.find(p => p.id === e.id)?.poster || e.imageUrl);
page('/404', 'Страница не найдена | Squad Phuket', 'Такой страницы нет.', '<main class="wrap subpage"><div class="detail-cover"><p class="overline">404</p><h1>Страница не найдена<span>.</span></h1><p>Возможно, событие уже прошло и его убрали из афиши.</p></div><p><a class="button orange" href="/">Открыть афишу</a></p></main>');
// Карта, чат и вход пока живут на ChatGPT Sites.
write('nearby.html', `<!DOCTYPE html><html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex"><title>Кто рядом | Squad Phuket</title><script>location.replace('${LIVE}/nearby'+location.search)</script><meta http-equiv="refresh" content="2;url=${LIVE}/nearby"></head><body><p><a href="${LIVE}/nearby">Открыть карту участников</a></p></body></html>`);
write('robots.txt', `User-agent: *\nAllow: /\nDisallow: /nearby\n\nSitemap: ${SITE}/sitemap.xml\n`);
write('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${['/', '/today', '/weekend', '/top-10', '/guide', ...upcoming.map(e => '/events/' + e.id)].map(u => `<url><loc>${SITE}${u}</loc><lastmod>${updatedAt}</lastmod></url>`).join('\n')}\n</urlset>\n`);
console.log(`Готово: ${events.length} событий, ${upcoming.length} актуальных, закрепов ${live.length}.`);
