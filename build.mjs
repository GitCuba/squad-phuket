// Сборка сайта: node build.mjs. BASE нужен только для предпросмотра в подпапке.
import fs from 'node:fs';
import { CATEGORIES, CAT_LABEL, SLUG, TAGS, PERIODS, QUICK, esc, todayPhuket, longDate, range, when, priceShort, priceValue, select, NYE, daysBetween, initialState, groups, dateStrip, plural, flame, arrows, picture, blur, feed, related, areaLane, meet, every, span, weekOrder, weekend, dayYear, branded, eventTitle, eventDesc, toGo } from './src/lib.mjs';
import { variants, nyePage } from './src/nye.mjs';
import { slot, googleUrl, ics, inviteUrl } from './src/calendar.mjs';
import { deck, friendsPage } from './src/friends.mjs';
import { yuuhiPage, yuuhiPromo } from './src/yuuhi.mjs';
import { merchPage, merchPromo } from './src/merch.mjs';
import { collections, collectionPage, communityPage, navFor, nav, oldMonths, changed } from './src/collections.mjs';
import { venueOf, venuePath, venues, venueBlock, venuePage, venuesPage, holidays, holidayPage } from './src/topics.mjs';
import { LANGS, dicts, lang, prefix, setLang, tr, t, locale, missed, inLang, orig } from './src/i18n.mjs';

const SITE = 'https://squadphuket.com', LIVE = 'https://squad-phuket.iridescentpony3.chatgpt.site';
const BASE = process.env.BASE || '', OUT = 'dist', today = todayPhuket();
if (BASE && !/^\/[a-z0-9-]+$/.test(BASE)) { console.error('Неверный BASE: ' + BASE); process.exit(1); }
const TG = 'https://t.me/+brR9JjnMDG41NmMy', read = p => fs.readFileSync(p, 'utf8');
const { events, updatedAt } = JSON.parse(read('data/events.json'));
// Регулярные события: в date ставим ближайшую дату. Когда till прошёл, страница остаётся, но из лент событие уходит.
const weekly = JSON.parse(read('data/weekly.json')), series = {}, isDay = d => /^\d{4}-\d\d-\d\d$/.test(d) && !isNaN(Date.parse(d)), badWeekly = [];
for (const { from, ...w } of weekly) {
  if (!Array.isArray(w.days) || !w.days.length || w.days.some(d => ![0, 1, 2, 3, 4, 5, 6].includes(d)) || !isDay(w.till) || from && !isDay(from) || w.skip?.some(d => !isDay(d)) || w.date || w.endDate) { badWeekly.push(`${w.id}: в weekly.json нужны days (0 воскресенье … 6 суббота), till и даты вида 2027-01-31, без date и endDate`); continue; }
  const next = meet({ ...w, date: from || '2027-01-01' }, today), { days, ...rest } = w;
  events.push(next ? { ...w, date: next.date } : { ...rest, date: w.till });
  for (const id of w.was || []) series[id] = w.id;
}

// Проверка данных: при ошибке сборка падает и на сайте остаётся прошлая версия.
const errors = [...badWeekly], ids = new Set();
for (const e of events) {
  for (const k of ['id', 'title', 'date', 'time', 'venue', 'area', 'category', 'price', 'description', 'source', 'sourceName', 'verifiedAt']) if (typeof e[k] !== 'string' || !e[k].trim()) errors.push(`${e.id}: нет поля ${k}`);
  if (!/^[a-z0-9-]+$/.test(e.id)) errors.push(`${e.id}: id только из a-z, 0-9 и дефиса`);
  if (ids.has(e.id)) errors.push(`${e.id}: повтор id`); ids.add(e.id);
  for (const d of [e.date, e.endDate]) if (d !== undefined && (!/^\d{4}-\d\d-\d\d$/.test(d) || isNaN(Date.parse(d)))) errors.push(`${e.id}: неверная дата ${d}`);
  if (e.endDate && e.endDate < e.date) errors.push(`${e.id}: конец раньше начала`);
  if (!CATEGORIES.includes(e.category)) errors.push(`${e.id}: неизвестная категория ${e.category}`);
  if (!/^https?:\/\//.test(e.source)) errors.push(`${e.id}: источник должен быть ссылкой`);
  if (e.imageUrl !== undefined && (!/^\/posters\/[\w./-]+$/.test(e.imageUrl) || !fs.existsSync('public' + e.imageUrl))) errors.push(`${e.id}: нет файла постера ${e.imageUrl}`);
  if (e.tags !== undefined && (!Array.isArray(e.tags) || e.tags.some(t => !TAGS.includes(t)))) errors.push(`${e.id}: tags только из списка ${TAGS.join(', ')}`);
  if (isNaN(Date.parse(e.verifiedAt))) errors.push(`${e.id}: неверное verifiedAt`);
}
for (const id of Object.keys(series)) if (!ids.has(id)) errors.push(`weekly.json: в was нет такого события ${id}`);
const pins = JSON.parse(read('data/pinned.json'));
for (const p of pins) {
  if (!ids.has(p.id)) errors.push(`закреп ${p.id}: нет такого события`);
  if (isNaN(Date.parse(p.until))) errors.push(`закреп ${p.id}: неверное until`);
  if (!fs.existsSync('public' + p.poster)) errors.push(`закреп ${p.id}: нет файла постера`);
}
const nye = JSON.parse(read('data/nye.json')), nyeIds = [...nye.items.map(x => x.id), ...nye.skip];
if (nye.date !== NYE) errors.push('Дата в data/nye.json и NYE в src/lib.mjs должны совпадать');
if (new Set(nyeIds).size !== nyeIds.length) errors.push('data/nye.json: повтор id');
const topList = JSON.parse(read('data/top.json'));
for (const t of topList) if (!t.why) errors.push(`топ-10 ${t.id}: нет поля why`);
if (errors.length) { console.error(errors.join('\n')); process.exit(1); }
// Карточки «Найди компанию»: on включает страницу, api это адрес сервера из server/. Для пробы их задаёт FRIENDS_API.
const friends = JSON.parse(read('data/friends.json'));
if (process.env.FRIENDS_API !== undefined) Object.assign(friends, { on: true, api: process.env.FRIENDS_API });
// Столики в YUUHI: on включает страницу /yuuhi и блок на главной. Столики страница берёт у бота.
const yuuhi = JSON.parse(read('data/yuuhi.json'));
if (process.env.YUUHI_API) yuuhi.api = process.env.YUUHI_API;
// Мерч: товары, цены и контакт для заказа. on включает страницу /merch и блок на главной.
const merch = JSON.parse(read('data/merch.json'));
// Площадки, праздники и подробные тексты событий: тексты в этих файлах сразу на всех языках, см. src/topics.mjs.
const venueList = JSON.parse(read('data/venues.json')), holidayList = JSON.parse(read('data/holidays.json')), details = JSON.parse(read('data/details.json'));
// У праздника со своей страницей страница события отдаёт ей место в поиске.
const canonical = Object.fromEntries(holidayList.filter(h => h.main).map(h => ['/events/' + h.main, '/' + h.id]));
const live = pins.filter(p => Date.now() < Date.parse(p.until)), hotIds = live.map(p => p.id);

// Лёгкие копии постеров делает tools/thumbs.py. Если их нет, карточки берут полные картинки.
const THUMBS = '.cache/posters', thumbs = fs.existsSync(THUMBS + '/index.json') ? JSON.parse(read(THUMBS + '/index.json')) : {};
for (const e of events) if (thumbs[e.imageUrl]) Object.assign(e, thumbs[e.imageUrl]);

// Английские тексты: русский текст → перевод в data/en.json. Без перевода на английской версии остаётся русский, сборка об этом скажет.
const EN = JSON.parse(read('data/en.json')), cyr = /[а-яё]/i, untranslated = new Set();
const eng = s => {
  if (typeof s !== 'string') return s;
  if (cyr.test(s)) { if (!EN[s]) untranslated.add(s); return EN[s] || s; }
  return s.replace(/^([\d ]+) ฿$/, '฿$1').replace(/฿[\d \u00a0–+/]+/g, x => x.replace(/(\d)[ \u00a0](?=\d{3}(?!\d))/g, '$1,'));
};
const english = (x, keys) => { const r = Object.fromEntries(keys.map(k => [k, eng(x[k])]).filter(([k, v]) => v !== x[k])); return Object.keys(r).length ? { en: r } : {}; };
for (const e of events) Object.assign(e, english(e, ['title', 'time', 'venue', 'price', 'description', 'sourceName']));
for (const p of pins) p.en = { ...english(p, ['posterAlt', 'title', 'when', 'text', 'sale', 'note']).en, prices: p.prices.map(x => x.map(eng)), buttons: p.buttons.map(([a, b]) => [eng(a), b]) };
for (const x of [...topList, ...nye.items]) Object.assign(x, english(x, ['why', 'note']));
// Остальные языки: data/de.json и data/zh.json, ключ тоже русский текст. Нет перевода: остаётся английский, а страница события закрыта от поиска.
const MORE = Object.keys(LANGS).slice(2), TEXT = Object.fromEntries(MORE.map(l => [l, JSON.parse(read(`data/${l}.json`))])), lacking = Object.fromEntries(MORE.map(l => [l, new Set()]));
for (const l of ['en', ...MORE]) dicts[l] = (await import(`./src/${l}.mjs`)).default;
const FIELDS = ['posterAlt', 'title', 'when', 'text', 'sale', 'note', 'why', 'time', 'venue', 'price', 'description', 'sourceName'];
const inText = (l, s, old) => cyr.test(s) ? TEXT[l][s] || dicts[l][s] || (old || lacking[l].add(s), eng(s)) : l === 'de' ? eng(s).replace(/฿[\d,]+/g, x => x.replaceAll(',', '.')) : eng(s);
const gone = id => byId.has(id) && !fresh(byId.get(id)); // о прошедшем сборка не напоминает
const speak = (x, l) => lang === 'ru' || lang === 'en' ? inLang(x) : inLang({ ...x, [l]: { ...Object.fromEntries(FIELDS.filter(k => typeof x[k] === 'string').map(k => [k, inText(l, x[k], gone(x.id))])), ...(x.prices && { prices: x.prices.map(p => p.map(v => inText(l, v))), buttons: x.buttons.map(([a, b]) => [inText(l, a), b]) }) } });
const ready = (l, e) => l === 'ru' || l === 'en' || !!TEXT[l][e.description] || !cyr.test(e.description), fresh = e => (e.endDate || e.till || e.date) >= today, byId = new Map(events.map(e => [e.id, e]));
// Языки, на которых есть эта страница: у события без перевода немецкой и китайской версии для поиска нет.
const langsOf = path => { const id = /^\/events\/(.+)/.exec(path)?.[1], e = id && byId.get(id); return Object.keys(LANGS).filter(l => !e || ready(l, e)); };
const hasPage = (l, path) => { const e = byId.get(path.replace('/events/', '')); return !e || ready(l, e) || fresh(e); };

// Счётчик посещений, см. src/count.js.
const count = (path, how = 'defer') => friends.api ? `<script ${how} src="/js/count.js?v=${version}" data-api="${esc(friends.api)}" data-p="${path}"></script>` : '';
const version = Date.now().toString(36), ext = 'target="_blank" rel="noreferrer"';
function write(f, s) {
  if (f.endsWith('.html')) {
    // Ссылки на страницы внутри языка ведут на /en, /de, /zh. Знак @ в начале ссылки отменяет это: так сделан переключатель языка.
    if (lang !== 'ru') s = s.replace(/href="\/(?!\/|(?:en|de|zh)\/|favicon|style\.css|api\/)/g, `href="${prefix()}/`);
    if (BASE) s = s.replace(/(href|src)="\/(?!\/)/g, `$1="${BASE}/`);
    s = s.replaceAll('href="@/', `href="${BASE}/`);
  }
  fs.mkdirSync(`${OUT}/${f}`.replace(/\/[^/]*$/, ''), { recursive: true }); fs.writeFileSync(`${OUT}/${f}`, s);
}
fs.rmSync(OUT, { recursive: true, force: true }); fs.cpSync('public', OUT, { recursive: true });
if (fs.existsSync(THUMBS + '/t')) fs.cpSync(THUMBS + '/t', OUT + '/posters/t', { recursive: true });
write('style.css', (read('src/base.css') + '\n' + read('src/extra.css') + (friends.on ? read('src/friends.css') : '')).replaceAll('/images/phuket-sunset.png', BASE + '/images/phuket-sunset.jpg'));
for (const f of ['app.js', 'nye.js', 'count.js', ...(friends.on ? ['friends.js', 'stats.mjs'] : []), ...(yuuhi.on ? ['yuuhi.js'] : []), ...(merch.on ? ['merch.js'] : []), 'lib.mjs', 'map.mjs', 'i18n.mjs']) write('js/' + f.replace('.mjs', '.js'), read('src/' + f).replace(/'\.\/(lib|map|i18n|stats)\.mjs'/g, `'./$1.js?v=${version}'`));
write('api/events.json', JSON.stringify({ updatedAt, timezone: 'Asia/Bangkok', events }));
// Закрепы и топ-10 для приложения. Срок и даты оно проверяет само, поэтому топ отдаём вместе с запасом.
write('api/home.json', JSON.stringify({ updatedAt, pinned: live, top: topList }));

for (const l of Object.keys(LANGS)) {
  setLang(l); if (l !== 'ru') write(`js/dict-${l}.js`, 'globalThis.DICT=' + JSON.stringify({ ...dicts.en, ...dicts[l] }));
  // На немецкий и китайский прошедшие события не переводим, страницы есть только у текущих и у тех, что были переведены раньше.
  const own = (MORE.includes(l) ? events.filter(e => fresh(e) || ready(l, e)) : events), list = own.map(e => speak(e, l));
  if (MORE.includes(l)) write(`api/events-${l}.json`, JSON.stringify({ updatedAt, timezone: 'Asia/Bangkok', events: list.map(e => orig(e)).filter(fresh).map(({ en, ...e }) => e) }));
  site(list, live.map(p => speak(p, l)), topList.map(x => speak(x, l)), today > NYE ? nye : { ...nye, items: nye.items.map(x => speak(x, l)) });
}
setLang('ru');

function site(events, live, topList, nye) {
const root = prefix();

// Топ-10: первые десять непрошедших из data/top.json, порядок в файле и есть место. Удалённые из афиши события пропускаются.
const top = topList.map(t => ({ ...t, e: events.find(e => e.id === t.id) })).filter(t => t.e && (t.e.endDate || t.e.date) >= today).slice(0, 10);
const topTitle = tr(top.length === 10 ? 'Топ-10 событий' : 'Топ событий');
const fests = holidays(holidayList, events, today), months = collections(events, today), cols = [...months.filter(c => c.month), ...fests, ...months.filter(c => !c.month)], halls = venues(venueList, events, today);
const o = { base: '', site: '', today, favs: [], hot: hotIds, top: top.map(t => t.e.id) };
const topPic = e => `<div class="ev-pic ${SLUG[e.category]}"${blur(e)}>${picture(e, '')}</div>`;
const plane = '<svg width="19" height="19" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M22 3 2.9 10.4c-1.3.5-1.3 1.2-.3 1.5l4.9 1.5 11.3-7.1c.5-.3 1-.1.6.2L10.2 15l-.3 5c.5 0 .7-.2 1-.5l2.4-2.3 5 3.7c.9.5 1.6.2 1.8-.9L23 4.5c.3-1.3-.5-1.8-1-1.5Z"/></svg>';
const brand = `<a class="brand" href="/" aria-label="${tr('Squad Phuket — главная')}"><span class="brand-mark">S<span>.</span></span><span class="brand-text">SQUAD<span>PHUKET</span></span></a>`;
const langMenu = path => `<details class="lang"><summary aria-label="${tr('Язык')}: ${LANGS[lang].name}">${lang.toUpperCase()}</summary><div>${Object.entries(LANGS).map(([l, x]) => `<a data-lang href="@${prefix(l)}${hasPage(l, path) ? path : '/'}" lang="${l}" hreflang="${l}"${l === lang ? ' aria-current="true"' : ''}>${x.name}</a>`).join('')}</div></details>`;
const header = path => `<header class="site-header"><div class="wrap header-inner">${brand}<nav aria-label="${tr('Главная навигация')}"><a href="/today">${tr('Сегодня')}</a><a href="/weekend">${tr('Выходные')}</a><a href="/top-10">${tr('Топ-10')}</a><a href="/guide">${tr('Гид')}</a><a href="/nearby">${tr('Кто рядом')}</a><a href="/#community">${tr('Комьюнити')}</a>${merch.on ? `<a href="/merch">${tr('Мерч')}</a>` : ''}<a class="nav-partner" href="/#partners">${tr('Партнёрам')}</a></nav><div class="header-actions">${path ? langMenu(path) : ''}<a class="button header-partner" href="/#partners">${tr('Стать партнёром')}</a><a class="button header-cta" href="${TG}" ${ext}>${plane} <span>${tr('Вступить в чат')}</span></a></div></div></header>`;
const footer = `<footer class="footer"><div class="wrap footer-inner">${brand}<p>${tr('Независимая афиша и русскоязычное сообщество Пхукета.')}<br>${tr('Расписание и цены уточняйте у организаторов.')}</p><div class="footer-links"><a href="https://t.me/squad_phuket" ${ext}>${tr('Предложить событие')}</a>${yuuhi.on ? `<a href="/yuuhi">${tr('Столик в YUUHI')}</a>` : ''}${merch.on ? `<a href="/merch">${tr('Мерч Squad')}</a>` : ''}<a href="/#partners">${tr('Стать партнёром')}</a><a href="/api/events.json">${tr('Открытые данные афиши')}</a><a href="/guide">${tr('Гид по острову')}</a></div></div><div class="wrap cl-foot">${nav(cols)}<a href="/venues">${t('Площадки', 'Venues')}</a><a href="/community">${tr('Сообщество Пхукета')}</a></div></footer>`;
const community = `<section id="community" class="community"><div class="community-content"><span class="small-label">SQUAD PHUKET</span><h2>${tr('Не просто остров.')}<br>${tr('Свои люди.')}</h2><p>${tr('Знакомься, находи компанию на фестивали и пляжные вечеринки, обсуждай планы и делись тем, что происходит на Пхукете.')}</p><div class="actions"><a class="button orange" href="${TG}" ${ext}>${plane} ${tr('Вступить в Squad')}</a><a class="button secondary" href="https://t.me/+hEeeV9PITwZhZjUy" ${ext}>${tr('Чат вечеринок')}</a><a class="button secondary" href="/nearby">${tr('Найти компанию')}</a>${friends.on ? `<a class="button secondary" href="/friends">${tr('Карточки знакомств')}</a>` : ''}</div></div><div class="community-motif" aria-hidden="true">S<span>.</span></div></section>`;

const pinned = (p, linked = true) => { const a = linked ? [`<a class="hot-poster" href="/events/${p.id}">`, '</a>'] : ['<div class="hot-poster">', '</div>'];
  return `<article class="hot-event" data-id="${p.id}" data-until="${p.until}"><!-- закреп -->${a[0]}<img src="${p.poster}" width="880" height="1100" alt="${esc(p.posterAlt)}">${a[1]}<div class="hot-body"><div class="hot-labels"><span class="hot-badge">${flame}HOT</span>${linked ? `<span class="hot-pin">${tr('Закреплено')}</span>` : ''}</div><h3>${linked ? `<a href="/events/${p.id}">${esc(p.title)}</a>` : tr('Билеты со скидкой')}</h3><p class="hot-when">${esc(p.when)} <a href="${esc(p.mapUrl)}" ${ext}>${esc(p.place)}</a></p><p class="hot-text">${esc(p.text)}</p><p class="hot-sale">${esc(p.sale)}</p><dl class="hot-prices">${p.prices.map(([n, x, o]) => `<div><dt>${esc(n)}</dt><dd><strong>${esc(x)}</strong> <s>${esc(o)}</s></dd></div>`).join('')}</dl><div class="actions">${p.buttons.map(([t, u], i) => `<a class="button ${i ? 'hot-secondary' : 'orange'}" href="${esc(u)}" ${ext}>${esc(t)}</a>`).join('')}</div><small>${esc(p.note)}</small></div></article>`; };

const topLane = top.length < 3 ? '' : `<section class="lane top10" data-lane="top" aria-label="${topTitle}"><div class="lane-head"><h3><a href="/top-10">${topTitle}</a></h3><span class="lane-note">${tr('Выбор Squad')}</span>${arrows()}</div><div class="lane-track">${top.map(({ e }, i) => `<a class="rank" href="/events/${e.id}"><i aria-hidden="true">${i + 1}</i>${topPic(e)}<strong>${esc(e.title)}</strong><small>${when(e, today)}</small></a>`).join('')}</div></section>`;

// Большая карусель: сначала закрепы, за ними события из топа с постером.
function stage(more) {
  const bg = src => thumbs[src] ? ` style="background-image:url(data:image/webp;base64,${thumbs[src].blur})"` : '';
  const hot = live.map(p => `<article class="slide" data-hot="${p.id}" data-until="${p.until}"${bg(p.poster)}><a class="slide-pic" href="/events/${p.id}" tabindex="-1" aria-hidden="true"><img src="${p.poster}" width="880" height="1100" alt=""></a><div class="slide-body"><div class="slide-labels"><span class="badge hot">${flame}HOT</span><span>${tr('Закреплено')}</span></div><h3><a href="/events/${p.id}">${esc(p.title)}</a></h3><p class="slide-when">${esc(p.when)} <a href="${esc(p.mapUrl)}" ${ext}>${esc(p.place)}</a></p><p class="slide-text">${esc(p.text)}</p><p class="slide-sale">${esc(p.sale)}</p><dl class="slide-prices">${p.prices.map(([n, x, old]) => `<div><dt>${esc(n)}</dt><dd><strong>${esc(x)}</strong> <s>${esc(old)}</s></dd></div>`).join('')}</dl><div class="actions">${p.buttons.map(([t, u], i) => `<a class="button ${i ? 'glass' : 'orange'}" href="${esc(u)}" ${ext}>${esc(t)}</a>`).join('')}</div><small>${esc(p.note)}</small></div></article>`);
  const rest = more ? top.filter(t => t.e.imageUrl && !hotIds.includes(t.e.id)).slice(0, 5).map(({ e, why }) => `<article class="slide"${blur(e)}><a class="slide-pic" href="/events/${e.id}" tabindex="-1" aria-hidden="true"><img src="${esc(e.imageUrl)}" alt="" loading="lazy" decoding="async"></a><div class="slide-body"><div class="slide-labels"><span class="badge top">${tr('Топ-10')}</span><span>${esc(tr(e.category))}</span></div><h3><a href="/events/${e.id}">${esc(e.title)}</a></h3><p class="slide-when">${when(e, today)}<br>${esc(e.venue)}</p><p class="slide-text">${esc(why)}</p><div class="actions"><a class="button glass" href="/events/${e.id}">${tr('Подробнее')}${priceShort(orig(e).price) ? ` · ${priceShort(orig(e).price)}` : ''}</a></div></div></article>`) : [];
  const all = [...hot, ...rest];
  return all.length ? `<section class="lane stage${all.length === 1 ? ' single' : ''}" data-lane="stage" aria-label="${tr('Главные события')}">${arrows()}<div class="lane-track">${all.join('')}</div></section>` : '';
}
const topPage = `<main class="wrap subpage"><p class="overline">${tr('Выбор Squad Phuket')}</p><h1>${topTitle}<br>${tr('на Пхукете')}<span>.</span></h1><p class="lead">${tr('Концерты, вечеринки и фестивали, ради которых стоит выбраться из дома. Порядок наш, на вкус Squad.')}</p><ol class="top-list">${top.map(({ e, why }, i) => `<li><a class="rank" href="/events/${e.id}" tabindex="-1" aria-hidden="true"><i>${i + 1}</i>${topPic(e)}</a><div><p class="top-when">${longDate(e.date)}, ${esc(e.time)}</p><h2><a href="/events/${e.id}">${esc(e.title)}</a></h2><p class="top-why">${esc(why)}</p><p class="top-info">${esc(e.venue)}<br>${esc(e.price)}</p><a class="details-link" href="/events/${e.id}">${tr('Подробнее')}</a></div></li>`).join('')}</ol><p class="top-note">${tr('Цены и наличие билетов меняются, проверяй их у организатора.')}</p><div class="actions"><a class="button orange" href="${TG}" ${ext}>${plane} ${tr('Найти компанию в чате')}</a><a class="button secondary" href="/">${tr('Вся афиша')}</a></div></main>`;

const stamp = new Intl.DateTimeFormat(locale(), { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Bangkok' }).format(new Date(updatedAt));
const lens = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m16.5 16.5 4 4"/></svg>';
const pinIcon = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round" aria-hidden="true"><path d="M12 21.5s7-6.4 7-12a7 7 0 1 0-14 0c0 5.6 7 12 7 12Z"/><circle cx="12" cy="9.5" r="2.4"/></svg>';
function list(period) {
  const feedPage = period === 'all', l = select(events, initialState(period), today), areas = [...new Set(events.map(e => e.area))].sort((a, b) => tr(a).localeCompare(tr(b)));
  return `<section id="events" class="events-section" data-base="${BASE}" data-site="${BASE}${root}" data-period="${period}" data-top="${o.top.join(' ')}"><div class="section-head"><div><p class="overline">${tr('АФИША ОСТРОВА')}</p><h2>${tr('Найди свой план.')}</h2></div><div class="freshness"><span class="status-dot"></span> ${tr('Проверено')} ${stamp} (ICT)</div></div>
<div class="finder"><div class="search-row"><div class="search-box">${lens}<input type="search" placeholder="${tr('Артист, место или событие')}" aria-label="${tr('Поиск по афише')}"></div><select aria-label="${tr('Район Пхукета')}">${['Все районы', ...areas].map(a => `<option value="${esc(a)}">${esc(tr(a))}</option>`).join('')}</select><button class="map-toggle" data-map-toggle aria-pressed="false">${pinIcon}${tr('Карта')}</button></div><div class="cats" role="group" aria-label="${tr('Категории')}">${['Все', ...CATEGORIES].map(c => `<button data-category="${c}" aria-pressed="${c === 'Все'}">${tr(CAT_LABEL[c] || c)}</button>`).join('')}</div><div class="date-strip" role="group" aria-label="${tr('Даты')}">${dateStrip(today, '')}</div><div class="chips" role="group" aria-label="${tr('Быстрые фильтры')}">${PERIODS.map(([k, x]) => `<button class="chip" data-period-btn="${k}" aria-pressed="${k === period}">${tr(x)}</button>`).join('')}${QUICK.map(([k, x]) => `<button class="chip" data-quick="${k}" aria-pressed="false">${tr(x)}</button>`).join('')}<button class="chip" data-favs aria-pressed="false">${tr('Избранное')}</button></div></div>
<div data-stage>${stage(feedPage)}</div>${feedPage ? `<div data-feed>${feed(events, o, { top: topLane, areas: areaLane(events, o) })}</div><div class="feed-end" data-feed-end><a class="button header-cta" href="/?all=1#events" data-go="all=1">${tr('Показать все')} ${l.length} ${plural(l.length)}</a><a class="button header-partner" href="/nearby?chat=1">${tr('Найти компанию')}</a></div>` : ''}
<div data-results${feedPage ? ' hidden' : ''}><div class="results-bar"><p class="results-count" aria-live="polite">${l.length} ${plural(l.length)}</p><button class="reset" data-reset hidden>${tr('Сбросить')}</button><select data-sort aria-label="${tr('Порядок')}"><option value="date">${tr('По дате')}</option><option value="price">${tr('Сначала дешевле')}</option></select></div><div data-map></div><div data-list>${feedPage ? '' : groups(l, o)}</div></div></section>`;
}
// Блок карточек под верхним экраном: веером три первых постера из колоды, только будущие события.
const fan = deck(events.filter(e => e.imageUrl && e.date > today && !(e.ratio < .6 || e.ratio > 1.1)), top.map(t => t.e.id)).slice(0, 3).map(d => events.find(e => e.id === d.id));
const promo = !friends.on ? '' : `<a class="fr-promo" href="/friends"><div><strong>${tr('Не с кем пойти?')}</strong><p>${tr('Листай события, отмечай, куда хочешь, и смотри, кто собирается туда же.')}</p><span class="button">${tr('Листать карточки')}</span><small>${tr('Только 18+')}</small></div>${fan.length < 3 ? '' : `<span class="fr-fan" aria-hidden="true">${fan.map((e, i) => `<i><img src="${esc(e.thumb || e.imageUrl)}" alt="" loading="lazy" decoding="async">${i ? '' : `<b>${tr('Хочу')}</b>`}</i>`).join('')}</span>`}</a>`;

// Праздники и площадки под лентой: сюда приходят из поиска, поэтому с главной на них ведут ссылки.
const spots = `<section class="cl-fit spots"><h2>${t('Праздники и площадки', 'Festivals and venues')}</h2><nav class="cl-nav">${[...fests.filter(h => !h.over).map(h => [h.nav, h.path]), ...halls.filter(v => v.list.length).slice(0, 8).map(v => [v.name, venuePath(v)]), [t('Все площадки', 'All venues'), '/venues']].map(([n, u]) => `<a class="chip" href="${u}">${esc(n)}</a>`).join('')}</nav></section>`;
const home = (h1, period) => `<main class="wrap main"><section class="hero"><div class="hero-image" role="img" aria-label="${tr('Иллюстрация пляжного заката на Пхукете')}"></div><div class="hero-content"><div class="hero-date"><span class="tiny-sun">✳</span> <span data-today>${longDate(today)}</span> ${tr('· Пхукет, Таиланд')}</div><h1>${h1}<span>.</span></h1><p>${tr('Узнай, куда пойти на Пхукете сегодня. От фестивалей и ночных сетов до неспешных встреч, рынков и новых знакомств.')}</p><div class="actions"><a class="button orange" href="#events">${tr('Смотреть афишу')}</a><a class="button glass" href="/nearby?chat=1">${tr('Найти компанию')}</a></div></div><div class="hero-credit">${tr('Иллюстрация атмосферы острова')}</div></section><div class="quick-nav"><a href="/today"><span>◉</span><div><strong>${tr('Сегодня на Пхукете')}</strong><small>${tr('Планы на ближайшие часы')}</small></div></a><a href="/weekend"><span>☀</span><div><strong>${tr('Куда на выходных')}</strong><small>${tr('Пятница — воскресенье')}</small></div></a><a href="/guide"><span>✳</span><div><strong>${tr('Чем заняться')}</strong><small>${tr('Гид и идеи на каждый день')}</small></div></a></div>${period === 'all' ? promo + (merch.on ? merchPromo() : '') : ''}<div class="${yuuhi.on && period === 'all' ? 'duo' : ''}">${yuuhi.on && period === 'all' ? yuuhiPromo() : ''}<a class="nearby-banner" href="/nearby"><div><strong>${tr('Кто рядом?')}</strong><span>${tr('Найди участников Squad для вечеринок и встреч на острове.')}</span></div><span>${tr('Найти своих →')}</span></a></div>${list(period)}${spots}${community}${read(lang === 'ru' ? 'src/partners.html' : `src/partners.${lang}.html`)}</main>`;

// Прошедшие события никуда не зовут.
const planner = e => (e.endDate || e.date) < today ? '' : `<div class="event-actions"><a class="button orange" href="${esc(inviteUrl(e))}" ${ext}>${plane} ${tr('Позвать друзей')}</a><details class="cal"><summary class="button secondary"><svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3.5" y="5" width="17" height="15.5" rx="2.5"/><path d="M8 2.8v4M16 2.8v4M3.5 10h17"/></svg> ${tr('В календарь')}</summary><div>${slot(e).final ? `<small>${tr('Поставим последний день')}</small>` : ''}<a href="${esc(googleUrl(e))}" ${ext}>${tr('Google Календарь')}</a><a href="/calendar/${e.id}.ics">iPhone, Mac, Outlook</a></div></details></div>`;
// У прошедшей даты регулярного события ссылка на его постоянную страницу.
const again = s => `<div class="cl-over"><p>${tr('Эта дата прошла, но событие повторяется:')} ${every(s)}.</p><a class="button orange" href="/events/${s.id}">${tr('Ближайшая дата')}: ${longDate(s.date)}</a></div>`;
function eventPage(e) {
  const p = live.find(x => x.id === e.id), map = 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(`${e.venue}, ${tr(e.area)}, Phuket, Thailand`);
  const checked = new Intl.DateTimeFormat(locale(), { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Bangkok' }).format(new Date(e.verifiedAt));
  return `<main class="wrap subpage"><a class="crumb" href="/">${tr('← Вся афиша')}</a><div class="detail-cover"><p class="overline">${esc(tr(e.category))}</p><h1>${esc(e.title)}<span>.</span></h1><p>${span(e)} · ${esc(e.time)}</p>${e.days ? `<p class="detail-next">${tr('Ближайшая дата')}: <time datetime="${e.date}">${longDate(e.date)}</time></p>` : ''}</div>${(e.endDate || e.date) < today && events.find(x => x.id === series[e.id])?.days ? again(events.find(x => x.id === series[e.id])) : (e.endDate || e.date) < today ? `<div class="cl-over"><p>${tr('Это событие уже прошло. Смотри, что дальше:')}</p><a class="button orange" href="${cols[0].path}">${esc(tr('Афиша на') + ' ' + cols[0].nav)}</a><a class="button secondary" href="/weekend">${tr('Куда на выходных')}</a></div>` : ''}${planner(e)}${friends.on && (e.endDate || e.date) >= today ? `<div class="fr-cta"><p>${tr('Не с кем пойти? Посмотри, кто ещё собирается.')}</p><a class="button header-cta" href="/friends?e=${e.id}">${tr('Найти компанию')}</a></div>` : ''}${p ? pinned(p, false) : ''}<div class="detail-grid"><article>${e.imageUrl && !p ? `<figure class="detail-poster"><img src="${esc(e.imageUrl)}" alt="${tr('Постер')}: ${esc(e.title)}"><figcaption>${tr('Изображение')}: ${esc(e.sourceName)}</figcaption></figure>` : ''}<h2>${tr('О событии')}</h2><p class="lead">${esc(e.description)}</p>${details[e.id] ? `<div class="ev-details">${(details[e.id][lang] || details[e.id].en).map(x => `<p>${x}</p>`).join('')}</div>` : ''}<p>${tr('Проверь актуальный статус, условия входа и стоимость по ссылке организатора.')}</p><a class="button orange" href="${esc(e.source)}" ${ext}>${tr('Источник и билеты')}</a>${venueBlock(venueList, e)}</article><aside class="detail-info"><dl><dt>${tr('Место')}</dt><dd>${esc(e.venue)}</dd><dt>${tr('Район')}</dt><dd>${esc(tr(e.area))}</dd><dt>${tr('Стоимость')}</dt><dd>${esc(e.price)}</dd><dt>${tr('Источник')}</dt><dd>${esc(e.sourceName)}</dd><dt>${tr('Проверка')}</dt><dd>${checked}</dd></dl><div class="detail-links"><a class="button orange" href="/nearby?event=${e.id}&amp;chat=1">${tr('Найти компанию на событие')}</a><a class="button secondary" href="${esc(map)}" ${ext}>${tr('Открыть место на карте')}</a><a class="button secondary" href="${TG}" ${ext}>${plane} ${tr('Чат Squad в Telegram')}</a></div></aside></div>${related(events, e, o)}${navFor(cols, e, today)}</main>`;
}
const ld = o => `<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', ...o }).replace(/</g, '\\u003c')}</script>`;
function page(path, title, desc, body, extra = '', image = '/images/phuket-sunset.jpg', hide = false) {
  const url = SITE + root + path, both = path !== '/404'; hide ||= !langsOf(path).includes(lang);
  const html = `<!DOCTYPE html><html lang="${lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${esc(title)}</title><meta name="description" content="${esc(desc)}"><meta name="robots" content="${BASE || hide || path === '/404' || path === '/nearby' ? 'noindex' : 'index, follow'}"><meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}"><meta property="og:site_name" content="Squad Phuket"><meta property="og:type" content="website"><meta property="og:locale" content="${LANGS[lang].og}"><meta property="og:url" content="${url}"><meta property="og:image" content="${SITE}${image}"><meta name="twitter:card" content="summary_large_image"><link rel="icon" href="/favicon.svg"><link rel="canonical" href="${canonical[path] ? SITE + root + canonical[path] : url}">${both && !canonical[path] ? langsOf(path).map(l => `<link rel="alternate" hreflang="${l}" href="${SITE}${prefix(l)}${path}">`).join('') + `<link rel="alternate" hreflang="x-default" href="${SITE}/en${path}">` : ''}<link rel="stylesheet" href="/style.css?v=${version}">${lang === 'ru' ? '' : `<script defer src="/js/dict-${lang}.js?v=${version}"></script>`}${count(path)}${extra}</head><body>${header(both ? path : '')}${body}${footer}<button class="to-top" data-to-top hidden aria-label="${tr('Наверх')}"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20V4m-7 7 7-7 7 7"/></svg></button><script type="module" src="/js/app.js?v=${version}"></script></body></html>`;
  write((root + (path === '/' ? '/index' : path)).slice(1) + '.html', html);
}
const upcoming = select(events, initialState('all'), today);
const itemList = (name, l) => ld({ '@type': 'ItemList', name, numberOfItems: l.length, itemListElement: l.slice(0, 50).map((e, i) => ({ '@type': 'ListItem', position: i + 1, url: `${SITE}${root}/events/${e.id}`, name: e.title })) });
const crumbs = (way, name, path) => ld({ '@type': 'BreadcrumbList', itemListElement: [[tr('Афиша Пхукета'), '/'], ...way, [name, path]].map(([n, u], i) => ({ '@type': 'ListItem', position: i + 1, name: n.replace(/^./, x => x.toUpperCase()), item: SITE + root + u })) });
// Исполнитель известен, только когда название вида «Баста — концерт».
const artist = e => /^[^—]+ — (концерт|стендап|рэп-концерт|live)/i.test(orig(e).title) ? e.title.split(/ [—–] | 演唱会/)[0].trim() : '';
// Время и цену в разметку ставим, только если они ясны из данных. Организатора в данных нет, поэтому его не указываем.
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
function eventLd(e, path = '/events/' + e.id) {
  const s = slot(e), iso = x => new Date(Date.parse(x.replace(/(\d{4})(\d\d)(\d\d)T(\d\d)(\d\d)(\d\d)Z/, '$1-$2-$3T$4:$5:$6Z')) + 7 * 3600e3).toISOString().slice(0, 19) + '+07:00';
  const ends = /^(?:с\s+)?\d{1,2}:\d{2}\s*[–-]\s*\d{1,2}:\d{2}/i.test(orig(e).time), price = priceValue(orig(e).price), url = SITE + root + path, hall = venueOf(venueList, e), act = artist(e);
  return ld({ '@type': 'Event', name: e.title, startDate: s.from ? iso(s.from) : e.date, ...(s.from && ends ? { endDate: iso(s.to) } : e.endDate && { endDate: e.endDate }), ...(e.days && { eventSchedule: { '@type': 'Schedule', repeatFrequency: 'P1W', byDay: weekOrder(e.days).map(d => 'https://schema.org/' + DAYS[d]), ...(s.from && { startTime: iso(s.from).slice(11, 16), ...(ends && { endTime: iso(s.to).slice(11, 16) }) }), endDate: e.till, scheduleTimezone: 'Asia/Bangkok' } }), eventStatus: 'https://schema.org/EventScheduled', eventAttendanceMode: 'https://schema.org/OfflineEventAttendanceMode',
    ...(act && { performer: { '@type': 'PerformingGroup', name: act } }),
    location: { '@type': 'Place', name: hall?.name || e.venue, ...(hall && { url: SITE + root + venuePath(hall) }), address: { '@type': 'PostalAddress', streetAddress: hall?.address || e.venue, addressLocality: tr(e.area), addressRegion: 'Phuket', addressCountry: 'TH' } },
    description: e.description, ...(e.imageUrl && { image: [SITE + e.imageUrl] }), url, ...(e.tags?.includes('ru') && { inLanguage: 'ru' }),
    ...(price !== null && { isAccessibleForFree: !price, offers: { '@type': 'Offer', price: String(price), priceCurrency: 'THB', url: e.source, ...((e.endDate || e.date) >= today && { validThrough: e.endDate || e.date }) } }) });
}
page('/', tr('Афиша Пхукета: события сегодня, концерты, вечеринки | Squad Phuket'), tr('Куда пойти на Пхукете сегодня? Актуальная афиша, вечеринки, фестивали, рынки, концерты, события на выходные и Telegram-сообщество Squad Phuket.'), home(tr('Остров.<br>Люди.<br>События'), 'all'),
  ld({ '@graph': [{ '@type': 'Organization', name: 'Squad Phuket', url: SITE, sameAs: [TG], description: tr('Русскоязычное сообщество и афиша Пхукета') }, { '@type': 'WebSite', name: 'Squad Phuket', url: SITE + root + '/', inLanguage: lang }, { '@type': 'ItemList', name: tr('Ближайшие мероприятия на Пхукете'), itemListElement: upcoming.slice(0, 20).map((e, i) => ({ '@type': 'ListItem', position: i + 1, url: `${SITE}${root}/events/${e.id}`, name: e.title })) }] }));
page('/today', branded(`${tr('Что происходит на Пхукете сегодня')}, ${dayYear(today)}`), tr('Афиша Пхукета на сегодня: вечеринки, концерты, рынки, спорт и встречи.'), home(tr('Что происходит<br>сегодня'), 'today'), itemList(tr('Сегодня на Пхукете'), select(events, initialState('today'), today)));
page('/weekend', branded(`${tr('Куда пойти на Пхукете на выходных')}, ${dayYear(...weekend(today))}`), tr('Афиша Пхукета на выходные: вечеринки, концерты, фестивали и встречи.'), home(tr('Выходные<br>на Пхукете'), 'weekend'), itemList(tr('Куда на выходных'), select(events, initialState('weekend'), today)));
page('/guide', tr('Чем заняться на Пхукете — идеи на каждый день | Squad Phuket'), tr('Что посмотреть и куда сходить на Пхукете: Old Town, пляжи, закат Promthep Cape, ночные рынки и афиша.'), read(lang === 'ru' ? 'src/guide.html' : `src/guide.${lang}.html`).replace('<!-- community -->', community));
page('/top-10', `${topTitle} ${tr('на Пхукете')} | Squad Phuket`, tr('Куда сходить на Пхукете: главные концерты, вечеринки и фестивали в подборке Squad Phuket.'), topPage,
  ld({ '@type': 'ItemList', name: `${topTitle} ${tr('на Пхукете')}`, itemListElement: top.map(({ e }, i) => ({ '@type': 'ListItem', position: i + 1, url: `${SITE}${root}/events/${e.id}`, name: e.title })) }), top.find(t => t.e.imageUrl)?.e.imageUrl);
if (friends.on) {
  const data = `/js/deck-${lang}.json`; write(data.slice(1), JSON.stringify(deck(upcoming, topList.map(t => t.id), today)));
  page('/friends', tr('Найти компанию на Пхукете: карточки событий и людей | Squad Phuket'), tr('Выбирай события на Пхукете свайпом и смотри, кто собирается туда же. Контакт открывается, когда вы выбрали друг друга.'), friendsPage({ api: friends.api, data: `${BASE}${data}?v=${version}`, tg: TG }), `<script type="module" src="/js/friends.js?v=${version}"></script>`);
}
if (yuuhi.on) page('/yuuhi', tr('Столик в YUUHI Beach Club на Пхукете: запись | Squad Phuket'), tr('Собираем компанию за столик в YUUHI Beach Club на пляже Банг Тао. Вход с 21:00, запись до 19:00 через Telegram-бота. Можно прийти в одиночку.'), yuuhiPage(yuuhi), `<script type="module" src="/js/yuuhi.js?v=${version}"></script>`);
if (merch.on) page('/merch', tr('Мерч Squad Phuket: футболка лимитированной серии | Squad Phuket'), tr('Футболка Squad Phuket, лимитированная серия: карусель спереди, филворд на спине. Размеры S, M, L, заказ через Telegram.'), merchPage(merch, { plane, tg: TG }), `<script type="module" src="/js/merch.js?v=${version}"></script>`, '/images/merch.webp');
// Страницы под вопросы из поиска, см. src/collections.mjs.
const topEvents = topList.map(x => events.find(e => e.id === x.id)).filter(e => e && (e.endDate || e.date) >= today);
const checkedOn = new Intl.DateTimeFormat(locale(), { day: 'numeric', month: 'long', timeZone: 'Asia/Bangkok' }).format(new Date(updatedAt));
const topicTools = { today, tg: TG, plane, toGo, checked: d => new Intl.DateTimeFormat(locale(), { day: 'numeric', month: 'long', timeZone: 'Asia/Bangkok' }).format(new Date(d + 'T12:00:00+07:00')), nav: `<section class="cl-fit"><h2>${t('Ещё по теме', 'More like this')}</h2>${nav(cols)}</section>` };
for (const h of fests) { const p = holidayPage(h, topicTools), e = h.main.length && events.find(x => x.id === holidayList.find(y => y.id === h.id).main); page(h.path, branded(p.title), p.desc, p.body, (e ? eventLd(e, h.path) : '') + itemList(p.title, h.list) + crumbs([], h.nav, h.path), p.image); }
for (const v of halls) { const p = venuePage(v, halls, topicTools); page(venuePath(v), branded(p.title), p.desc, p.body, ld({ '@type': v.type || 'EventVenue', name: v.name, url: SITE + root + venuePath(v), address: { '@type': 'PostalAddress', streetAddress: v.address, addressLocality: tr(v.area), addressRegion: 'Phuket', addressCountry: 'TH' }, ...(v.site && { sameAs: [v.site, v.instagram].filter(Boolean) }) }) + itemList(p.title, v.list) + crumbs([[t('Площадки', 'Venues'), '/venues']], v.name, venuePath(v)), p.image); }
{ const p = venuesPage(halls, topicTools); page('/venues', branded(p.title), p.desc, p.body, ld({ '@type': 'ItemList', name: p.title, itemListElement: halls.filter(v => v.list.length).map((v, i) => ({ '@type': 'ListItem', position: i + 1, url: SITE + root + venuePath(v), name: v.name })) })); }
for (const c of cols.filter(c => !c.holiday)) { const p = collectionPage(c, { cols, today, top: topEvents, o, tg: TG, plane, checked: checkedOn }); page(c.path, branded(p.title), p.desc, p.body, itemList(p.title, c.list), p.image, c.thin); }
{ const p = communityPage({ cols, tg: TG, party: 'https://t.me/+hEeeV9PITwZhZjUy', plane, friends: friends.on, yuuhi: yuuhi.on }); page('/community', p.title + ' | Squad Phuket', p.desc, p.body); }
for (const m of oldMonths(today)) write((root + m + '.html').slice(1), `<!DOCTYPE html><html lang="${lang}"><head><meta charset="utf-8"><link rel="canonical" href="${SITE}${root}${cols[0].path}"><meta http-equiv="refresh" content="0;url=${BASE}${root}${cols[0].path}"><title>Squad Phuket</title></head><body><a href="${cols[0].path}">${tr('Афиша Пхукета')}</a></body></html>`);
// Новый год: после праздника адрес ведёт на главную.
const nyeList = variants(nye, events, today), day = d => new Intl.DateTimeFormat(locale(), { day: 'numeric', month: 'long', timeZone: 'Asia/Bangkok' }).format(new Date(d));
if (today <= NYE) {
  const seen = nyeList.map(v => v.e.verifiedAt).sort((a, b) => Date.parse(a) - Date.parse(b)), [a, b] = [day(seen[0]), day(seen.at(-1))];
  const checked = a === b ? a : a.split(' ')[1] === b.split(' ')[1] ? `${a.split(' ')[0]}–${b}` : `${a} – ${b}`;
  page('/new-year', tr('Новый год 2027 на Пхукете: куда пойти 31 декабря, цены | Squad Phuket'), `${tr('Где встретить Новый год на Пхукете:')} ${nyeList.length} ${tr('вечеринок, ужинов, концертов и салютов. Цены, районы, варианты с детьми и бесплатные.')}`, nyePage(nyeList, o, { left: daysBetween(today, NYE), checked }),
    `<script type="module" src="/js/nye.js?v=${version}"></script>` + ld({ '@type': 'ItemList', name: tr('Новый год 2027 на Пхукете'), itemListElement: nyeList.map(({ e }, i) => ({ '@type': 'ListItem', position: i + 1, url: `${SITE}${root}/events/${e.id}`, name: e.title })) }), nyeList.find(v => v.party && v.e.imageUrl)?.e.imageUrl);
  const miss = events.filter(e => e.date === NYE && !nyeIds.includes(e.id)).map(e => e.id);
  if (miss.length && lang === 'ru') console.log('Нет в data/nye.json, на странице Нового года их не видно: ' + miss.join(', '));
} else write((root + '/new-year.html').slice(1), `<!DOCTYPE html><html lang="${lang}"><head><meta charset="utf-8"><meta name="robots" content="noindex"><meta http-equiv="refresh" content="0;url=${root}/"><title>Squad Phuket</title></head><body><a href="/">${tr('Афиша Пхукета')}</a></body></html>`);
for (const e of events) if ((e.endDate || e.date) >= today) write(`${root}/calendar/${e.id}.ics`.slice(1), ics(e));
for (const e of events) page('/events/' + e.id, eventTitle(e), eventDesc(e), eventPage(e),
  eventLd(e) + crumbs([months.find(c => !c.month && !c.thin && c.pick(e)) || months[0]].map(c => [c.nav, c.path]), e.title, '/events/' + e.id), live.find(p => p.id === e.id)?.poster || e.imageUrl);
if (lang === 'ru') page('/404', 'Страница не найдена | Squad Phuket', 'Такой страницы нет.', '<main class="wrap subpage"><div class="detail-cover"><p class="overline">404</p><h1>Страница не найдена<span>.</span></h1><p>Возможно, событие уже прошло и его убрали из афиши.</p><p lang="en">Page not found. The event may be over.</p></div><p class="actions"><a class="button orange" href="/">Открыть афишу</a><a class="button secondary" href="/en/" lang="en">Open the guide in English</a></p></main>');
// «Кто рядом» и «Найти компанию»: приглашение в чат поверх карты. Карта здесь только фон, она пока живёт на ChatGPT Sites. Ссылок и кнопок туда нет: владелец попросил никого не уводить на старый адрес.
page('/nearby', tr('Найти компанию | Squad Phuket'), tr('Вступай в Telegram-чат Squad Phuket: напиши, куда идёшь, и найди тех, кто идёт туда же.'), `<main class="near"><iframe src="${LIVE}/nearby?demo=1" title="${tr('Карта участников')}" tabindex="-1" aria-hidden="true" sandbox="allow-scripts allow-same-origin"></iframe><section class="invite" aria-labelledby="invite-title"><a class="invite-close" href="/" aria-label="${tr('Закрыть')}"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="m5 5 14 14M19 5 5 19"/></svg></a><span class="brand-mark" aria-hidden="true">S<span>.</span></span><h1 id="invite-title">${tr('Компания собирается в чате')}</h1><p>${tr('Вступай в Telegram-чат Squad Phuket: напиши, куда идёшь, и найди тех, кто идёт туда же.')}</p><a class="button orange" href="${TG}" ${ext}>${plane} ${tr('Вступить в чат')}</a>${friends.on ? `<a class="button invite-cards" href="/friends">${tr('Посмотреть, кто куда идёт')}</a>` : ''}</section></main>`,
  `<script type="module">const e=new URLSearchParams(location.search).get('event'),x=document.querySelector('.invite-close');if(/^[a-z0-9-]+$/.test(e||'')){const c=document.querySelector('.invite-cards');if(c)c.href+='?e='+e}x.onclick=v=>{if(history.length>1&&document.referrer.startsWith(location.origin)){v.preventDefault();history.back()}};addEventListener('keydown',v=>{if(v.key==='Escape')x.click()})</script>`);
}

// Карта сайта. lastmod ставим честный: день, когда страница правда изменилась. Где не знаем, не ставим.
const MARKUP = '2027-01-03'; // когда последний раз менялась разметка страниц событий
const local = x => new Date(Date.parse(x) + 7 * 3600e3).toISOString().slice(0, 10), later = (a, b) => a > b ? a : b;
const paths = [['/', today], ['/today', today], ['/weekend', today], ...(today <= NYE ? [['/new-year', local(updatedAt)]] : []), ['/top-10', local(updatedAt)], ['/guide'],
  ...holidayList.map(h => ['/' + h.id, later(h.checked, MARKUP)]), ['/venues', MARKUP], ...venueList.map(v => [venuePath(v), later(v.checked, MARKUP)]),
  ...collections(events, today).filter(c => !c.thin).map(c => [c.path, later(changed(c, events, today, updatedAt), MARKUP)]), ['/community'], ...(friends.on ? [['/friends']] : []), ...(yuuhi.on ? [['/yuuhi']] : []), ...(merch.on ? [['/merch']] : []),
  ...select(events, initialState('all'), today).filter(e => !canonical['/events/' + e.id]).map(e => ['/events/' + e.id, later(local(e.verifiedAt), MARKUP)])];
write('robots.txt', `User-agent: *\nAllow: /\n${Object.keys(LANGS).flatMap(l => ['/nearby', '/calendar/'].map(p => `Disallow: ${prefix(l)}${p}\n`)).join('')}\nSitemap: ${SITE}/sitemap.xml\n`);
write('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${Object.keys(LANGS).flatMap(l => paths.filter(([u]) => langsOf(u).includes(l)).map(([u, d]) => `<url><loc>${SITE}${prefix(l)}${u}</loc>${d ? `<lastmod>${d}</lastmod>` : ''}</url>`)).join('\n')}\n</urlset>\n`);
if (missed.size) console.log(`Нет в словарях src/en.mjs, de.mjs, zh.mjs (${missed.size}):\n  ` + [...missed].slice(0, 60).join('\n  '));
for (const l of MORE) if (lacking[l].size) console.log(`Нет перевода в data/${l}.json (${lacking[l].size}):\n  ` + [...lacking[l]].slice(0, 8).join('\n  '));
if (untranslated.size) console.log(`Нет перевода в data/en.json (${untranslated.size}):\n  ` + [...untranslated].slice(0, 40).join('\n  '));
const near = n => new Date(Date.parse(today) + n * 864e5).toISOString().slice(0, 10); // напоминаем за две недели до конца серии и ещё неделю после
const ending = weekly.filter(w => w.till && w.till < near(14) && w.till > near(-7)).map(w => w.id);
if (ending.length) console.log('Проверь расписание и продли till в data/weekly.json: ' + ending.join(', '));
console.log(`Готово: ${events.length} событий (регулярных ${weekly.length}), ${paths.filter(p => p[0].startsWith('/events/')).length} актуальных, закрепов ${live.length}. Языков: ${Object.keys(LANGS).length}.`);
