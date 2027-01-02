// Общий код сборки и браузера: даты, отбор событий, карточки и ленты.
import { lang, tr, t, word, week, money, locale, orig } from './i18n.mjs';

// Категории и районы в данных всегда по-русски, на экран их выводит tr().
export const CATEGORIES = ['Фестивали', 'Вечеринки', 'Live music', 'Кино и культура', 'Еда и отдых', 'Спорт и встречи'];
export const SLUG = { 'Фестивали': 'festival', 'Вечеринки': 'night', 'Live music': 'music', 'Кино и культура': 'culture', 'Еда и отдых': 'food', 'Спорт и встречи': 'sport' };
const ONE = { 'Фестивали': 'Фестиваль', 'Вечеринки': 'Вечеринка', 'Live music': 'Живая музыка', 'Кино и культура': 'Кино и культура', 'Еда и отдых': 'Еда и отдых', 'Спорт и встречи': 'Спорт и встречи' };
export const CAT_LABEL = { ...Object.fromEntries(CATEGORIES.map(c => [c, c])), 'Live music': 'Концерты' };
const MINI = { 'Фестивали': 'FESTIVAL', 'Вечеринки': 'AFTER DARK', 'Live music': 'LIVE', 'Кино и культура': 'CULTURE', 'Еда и отдых': 'ISLAND TIME', 'Спорт и встречи': 'SQUAD' };
export const TAGS = ['ru', 'market', 'kids'];
export const PERIODS = [['today', 'Сегодня'], ['tomorrow', 'Завтра'], ['weekend', 'Выходные']];
export const QUICK = [['free', 'Бесплатно'], ['ru', 'На русском'], ['market', 'Рынки'], ['kids', 'С детьми'], ['evening', 'Вечером']];

export const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const noon = d => new Date(d + 'T12:00:00Z');
export const todayPhuket = (now = new Date()) => new Date(now.getTime() + 7 * 3600e3).toISOString().slice(0, 10);
export const minutesPhuket = (now = new Date()) => { const d = new Date(now.getTime() + 7 * 3600e3); return d.getUTCHours() * 60 + d.getUTCMinutes(); };
export function addDays(d, n) { const x = noon(d); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); }
export const daysBetween = (a, b) => Math.round((noon(b) - noon(a)) / 864e5);
const fmt = (d, o) => new Intl.DateTimeFormat(locale(), { ...o, timeZone: 'UTC' }).format(noon(d));
export const longDate = d => fmt(d, { day: 'numeric', month: 'long', weekday: 'short' });
export const month = d => fmt(d, { month: 'short' });
export const weekday = d => fmt(d, { weekday: 'short' });
const dm = d => lang === 'zh' ? fmt(d, { day: 'numeric', month: 'short' }) : `${+d.slice(-2)} ${month(d).replace('.', '')}`;
export const range = e => e.endDate && e.endDate !== e.date ? longDate(e.date) + (lang === 'ru' ? ' — ' : ' – ') + longDate(e.endDate) : longDate(e.date);
export const toGo = n => ({ ru: `Осталось ${n} ${pluralDays(n)}`, en: `${n} ${pluralDays(n)} to go`, de: `Noch ${n} ${pluralDays(n)}`, zh: `还有 ${n} 天` })[lang];
const last = e => e.endDate || e.date;
const overlaps = (e, a, b) => e.date <= b && last(e) >= a;

// ——— Регулярные события из data/weekly.json: days это дни недели (0 воскресенье), till последний проверенный день, skip даты, когда встречи нет.
// В date у них всегда ближайшая дата. meet(e, a, b) находит первую дату с a по b, разовое событие возвращает как есть.
export function meet(e, a, b = '9999') {
  if (!e.days) return overlaps(e, a, b) ? e : null;
  for (let d = a > e.date ? a : e.date, i = 0; i < 40 && d <= b && d <= e.till; i++, d = addDays(d, 1))
    if (e.days.includes(noon(d).getUTCDay()) && !e.skip?.includes(d)) return d === e.date ? e : { ...e, date: d };
  return null;
}
export const weekOrder = days => [...days].sort((a, b) => (a + 6) % 7 - (b + 6) % 7);
// «каждое воскресенье», «по средам и субботам», «каждый день, кроме вторника».
export function every(e) {
  const d = weekOrder(e.days), w = week();
  if (d.length === 7) return w.all;
  if (d.length === 6) return w.but([0, 1, 2, 3, 4, 5, 6].find(i => !d.includes(i)));
  if (d.join() === '1,2,3,4,5') return w.work;
  if (d.join() === '6,0') return w.end;
  return d.length === 1 ? w.one(d[0]) : w.many(d);
}
// Дата с годом для заголовков: «9 января 2027», «6–12 февраля 2027».
export const dayYear = (a, b = a) => {
  const f = d => fmt(d, { day: 'numeric', month: 'long' }), y = a.slice(0, 4), same = a.slice(0, 7) === b.slice(0, 7), n = d => +d.slice(-2);
  if (lang === 'zh') return `${y}年${f(a)}${a === b ? '' : '–' + (same ? n(b) + '日' : f(b))}`;
  return (a === b ? f(a) : same ? `${n(a)}${lang === 'de' ? '.' : ''}–${f(b)}` : `${f(a)} – ${f(b)}`) + ' ' + b.slice(0, 4);
};
// Заголовок страницы события для поиска: название, Пхукет, дата с годом. Имя сайта добавляем, если помещается.
const NEAR = { ru: [' на Пхукете', ', Пхукет', /(^|\s)(на|в|у|во)\s/i], en: [' in Phuket', ', Phuket', /\s(in|at|on|by|with)\s/i], de: [' auf Phuket', ', Phuket', /\s(auf|im|in|am|an|bei|mit)\s/i], zh: ['，普吉岛', '，普吉岛', /^$/] };
export const branded = x => x + (x.length + 15 > 68 ? '' : ' | Squad Phuket');
export function eventTitle(e) {
  const [near, comma, busy] = NEAR[lang], where = /Пхукет|Phuket|普吉/i.test(e.title) ? '' : busy.test(e.title) ? comma : near;
  const hours = (/^(\d{1,2}:\d{2}\s?[–-]\s?\d{1,2}:\d{2})/.exec(orig(e).time) || [])[1];
  const colon = lang === 'zh' ? '：' : ': ', day = e.days ? colon + every(e) : (lang === 'zh' ? ' ' : ', ') + dayYear(e.date, last(e));
  // Длинное название: сначала жертвуем часами, потом словом «Пхукет».
  return branded([e.title + where + day + (e.days && hours ? ', ' + hours : ''), e.title + where + day].find(x => x.length <= 72) || e.title + day);
}
// Описание для поиска: короткий текст дополняем местом, датой и ценой, пока не длиннее 165 знаков.
export const eventDesc = e => [e.venue.split(/[,，]/)[0], e.days ? `${span(e)}, ${e.time.split(/[;；]/)[0]}` : dayYear(e.date, last(e)), e.price.split(/[;；]/)[0]].reduce((s, x) => x && s.length + x.length < 165 ? `${s} ${x.replace(/[.。;]+$/, '')}${lang === 'zh' ? '。' : '.'}` : s, e.description);
// Дата словами: у регулярных дни недели, у разовых число.
export const span = e => e.days ? every(e).replace(/^./, c => c.toUpperCase()) : range(e);
// Короткие дни недели для списков: «Вт, Пт».
export const dayNames = e => e.days.length > 5 ? '' : weekOrder(e.days).map(x => weekday('2023-01-0' + (x + 1))).join(', ');
export function weekend(d) {
  const w = noon(d).getUTCDay();
  if (w === 6) return [d, addDays(d, 1)];
  if (w === 0) return [d, d];
  const f = addDays(d, (5 - w + 7) % 7);
  return [f, addDays(f, 2)];
}
export const plural = n => word(n, 'событие', 'события', 'событий', 'event');
export const pluralDays = n => word(n, 'день', 'дня', 'дней', 'day');

// ——— Цена и время для карточек
const isFree = p => /^(бесплатно(?:$|[\s;,.])|бесплатный вход|вход бесплатный|свободный вход|вход свободный|free entry|free admission|free$)/i.test(p.trim())
  && !/(?:^|[\s;,.])(?:платный вход|вход платный|обязательный депозит|minimum spend|только для женщин)/i.test(p);
const prices = p => [...p.matchAll(/(от\s+)?(?:฿\s?(\d[\d\s\u00a0,]*\d|\d)|(\d[\d\s\u00a0]*\d)\s?฿)/gi)]
  .map(m => ({ from: !!m[1], at: m.index, n: Number((m[2] || m[3]).replace(/[\s\u00a0]/g, '').replace(/,(\d{3})/g, '$1').replace(/,.*/, '')) })).filter(x => x.n >= 50);
// Число без цены: null, если непонятно, что это именно плата за вход.
export function priceValue(p) {
  if (isFree(p)) return 0;
  const f = prices(p)[0];
  return !f || /депозит|заказ|резерв|бесплатн|свободн/i.test(p.slice(0, f.at + 4)) || /^฿?[\d\s]+—? ?минимальный заказ|\/пара/i.test(p) ? null : f.n;
}
export function priceShort(p) {
  const n = priceValue(p);
  if (n === null) return '';
  if (!n) return tr('Бесплатно');
  const all = prices(p), low = all[0].from || all.every(x => x.n >= n) && all.some(x => x.n > n);
  return !low ? money(n) : lang === 'zh' ? money(n) + ' 起' : tr('от') + ' ' + money(n);
}
// «Вечером, до 04:00»: это конец, начала в тексте нет.
export const startTime = e => { const m = /(до\s+)?(\d{1,2}:\d{2})/i.exec(orig(e).time); return m && !m[1] ? m[2] : ''; };
const mins = t => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };
// Идёт ли событие сейчас: только если в расписании есть и начало, и конец.
export function phase(e, today, now) {
  const m = orig(e).time.match(/^(\d{1,2}:\d{2})\s?[–-]\s?(\d{1,2}:\d{2})/);
  if (now == null || !m || !overlaps(e, today, today)) return '';
  const a = mins(m[1]); let b = mins(m[2]); if (b <= a) b += 1440;
  return now >= a && now < b ? 'live' : now >= b ? 'over' : '';
}
// Началось больше трёх часов назад, а конец неизвестен: в лентах уступает место другим.
const stale = (e, today, now) => now != null && e.date === today && last(e) === today && !!startTime(e) && now > mins(startTime(e)) + 180 && phase(e, today, now) !== 'live';
export function when(e, today) {
  const t = startTime(e), long = e.endDate && daysBetween(e.date, e.endDate) > 1;
  if (e.date < today) return last(e) === today ? tr('Сегодня последний день') : `${tr('Идёт до')} ${dm(last(e))}`;
  const d = e.date === today ? tr('Сегодня') : e.date === addDays(today, 1) ? tr('Завтра') : `${weekday(e.date)} ${dm(e.date)}`;
  return long ? `${d} – ${dm(e.endDate)}` : t ? `${d}, ${t}` : d;
}

// ——— Отбор
export const initialState = period => ({ period, category: 'Все', area: 'Все районы', query: '', date: '', quick: '', favOnly: false, sort: 'date' });
// Первый день выбранного периода: под ним стоят события, которые начались раньше и ещё идут.
export const firstDay = (s, today) => s.date || (s.period === 'tomorrow' ? addDays(today, 1) : s.period === 'weekend' ? weekend(today)[0] : today);
// Поиск не смотрит на точки и чёрточки над буквами: «loffler» находит Löffler, «леффлер» находит Лёффлер.
const plain = x => x.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
export function select(events, s, today, favs = []) {
  const [a, b] = weekend(today), t1 = addDays(today, 1), q = plain(s.query).trim();
  const [from, to] = s.date ? [s.date, s.date] : s.period === 'today' ? [today, today] : s.period === 'tomorrow' ? [t1, t1] : s.period === 'weekend' ? [a, b] : [today, '9999'];
  const out = events.map(e => meet(e, from, to)).filter(e => {
    if (!e) return false;
    const quick = s.quick === 'free' ? isFree(orig(e).price)
      : s.quick === 'evening' ? /^(1[89]|2[0-3]):/.test(orig(e).time)
      : s.quick ? !!e.tags?.includes(s.quick) : true;
    return quick && (!s.favOnly || favs.includes(e.id)) && (s.category === 'Все' || e.category === s.category)
      && (s.area === 'Все районы' || e.area === s.area)
      && (!q || [e.title, e.venue, e.description, e.area, e.category, tr(e.area), tr(e.category), orig(e).title, orig(e).description].map(plain).join(' ').includes(q));
  }).sort((x, y) => x.date.localeCompare(y.date) || orig(x).time.localeCompare(orig(y).time));
  if (s.sort === 'price') { const v = e => priceValue(orig(e).price) ?? 1e9; out.sort((x, y) => v(x) - v(y)); }
  return out;
}

// ——— Значки
export const flame = '<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M13.5 1.5c.6 3.6-1.2 5.4-3 7.4C8.7 10.9 7 12.7 7 15.6A5.5 5.5 0 0 0 12.5 21.5c3.5 0 6-2.5 6-6 0-2.4-1-4.3-2.3-5.9-.2 1.5-.8 2.5-1.9 3.1.5-4-.3-8-.8-11.2Z"/></svg>';
const heart = '<svg width="21" height="21" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20.4 4.3 12.9a5 5 0 0 1 7.1-7.1l.6.6.6-.6a5 5 0 0 1 7.1 7.1L12 20.4Z" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>';
const chevron = '<svg class="chev" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 5 7 7-7 7"/></svg>';
const arrow = d => `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d < 0 ? 'm14.5 5-7 7 7 7' : 'm9.5 5 7 7-7 7'}"/></svg>`;
export const arrows = () => `<div class="arrows"><button data-scroll="-1" aria-label="${tr('Листать назад')}" disabled>${arrow(-1)}</button><button data-scroll="1" aria-label="${tr('Листать вперёд')}">${arrow(1)}</button></div>`;

// ——— Карточки. o: { base, site, today, now, favs, hot, top }. base для картинок, site для ссылок: на английской версии он кончается на /en
const url = (e, o) => `${o.site}/events/${esc(e.id)}`;
export const blur = e => e.blur ? ` style="background-image:url(data:image/webp;base64,${e.blur})"` : '';
// Постер целиком поверх собственного размытого фона, без постера — обложка с названием.
// Постер подходящих пропорций заполняет рамку, остальные видны целиком: на них важный текст.
export const picture = (e, base, wide) => e.imageUrl
  ? `<img${(wide ? e.ratio >= 1.25 && e.ratio < 2 : e.ratio >= .66 && e.ratio < .95) ? ' class="fill"' : ''} src="${base}${esc(e.thumb || e.imageUrl)}" alt="" loading="lazy" decoding="async">`
  : `<span class="cover" aria-hidden="true"><b>${esc(e.title.split(/ [—–] |——|：/)[0])}</b><i>${MINI[e.category]}</i></span>`;
export const favButton = (e, o) => { const on = o.favs?.includes(e.id); return `<button class="fav" data-fav="${esc(e.id)}" aria-label="${tr(on ? 'Убрать из избранного' : 'В избранное')}: ${esc(e.title)}" aria-pressed="${!!on}">${heart}</button>`; };
function badge(e, o) {
  if (phase(e, o.today, o.now) === 'live') return `<span class="badge live">${tr('Идёт сейчас')}</span>`;
  if (o.hot?.includes(e.id)) return `<span class="badge hot">${flame}HOT</span>`;
  if (o.top?.includes(e.id)) return `<span class="badge top">${tr('Топ-10')}</span>`;
  return '';
}
export function card(e, o, wide) {
  const p = priceShort(orig(e).price);
  return `<article class="ev"><div class="ev-pic ${SLUG[e.category]}"${blur(e)}><a href="${url(e, o)}" tabindex="-1" aria-hidden="true">${picture(e, o.base, wide)}</a>${badge(e, o)}${favButton(e, o)}</div><h4><a href="${url(e, o)}">${esc(e.title)}</a></h4><p class="ev-when">${when(e, o.today)}</p><p class="ev-meta">${esc(tr(ONE[e.category]))} · ${esc(tr(e.area))}</p>${p ? `<p class="ev-price${p === tr('Бесплатно') ? ' free' : ''}">${p}</p>` : ''}</article>`;
}
// Строка с маленькой картинкой: для ленты бесплатных событий.
const row = (e, o) => `<article class="ev-row"><div class="ev-pic ${SLUG[e.category]}"${blur(e)}><a href="${url(e, o)}" tabindex="-1" aria-hidden="true">${e.imageUrl ? picture(e, o.base) : ''}</a></div><div><h4><a href="${url(e, o)}">${esc(e.title)}</a></h4><p class="ev-when">${when(e, o.today)}</p><p class="ev-meta">${esc(tr(ONE[e.category]))} · ${esc(tr(e.area))}</p></div>${favButton(e, o)}</article>`;

// ——— Ленты
// У Нового года есть своя страница /new-year, лента на главной ведёт туда. Дата та же, что в data/nye.json.
export const NYE = '2026-12-31';
export function lane({ key, title, go = '', total = 0, items, kind = '', note = '', page = '' }, o) {
  if (!items.length) return '';
  if (page) go = '';
  const href = page ? o.site + page : go && `${o.site}/?${go}#events`, more = go && total > items.length;
  return `<section class="lane ${kind}" data-lane="${key}" aria-label="${esc(title)}"><div class="lane-head"><h3>${href ? `<a href="${href}"${go && ` data-go="${go}"`}>${esc(title)}${chevron}</a>` : esc(title)}</h3>${note ? `<span class="lane-note">${note}</span>` : ''}${arrows()}</div><div class="lane-track">${items.map(e => kind === 'rows' ? row(e, o) : card(e, o, kind === 'wide')).join('')}${more ? `<a class="lane-more" href="${href}" data-go="${go}"><strong>${total}</strong><span>${plural(total)}<br>${tr('Смотреть все')}</span></a>` : page ? `<a class="lane-more" href="${href}"><strong>${+NYE.slice(0, 4) + 1}</strong><span>${tr('Сравнить')}<br>${tr('все варианты')}</span></a>` : ''}</div></section>`;
}
// Берёт в ленту разные события: без повторов по названию, сначала с постером, разовые и ещё не показанные выше.
function pick(list, n, used, o, from = o.today) {
  const seen = new Set(), score = e => (e.imageUrl ? 0 : 2) + (used.has(e.id) ? 3 : 0) + (e.date < from ? 1.5 : 0) + (e.days ? 1 + (e.days.length > 4) : 0) + (stale(e, o.today, o.now) ? 4 : 0) + Math.min(daysBetween(o.today, e.date < o.today ? o.today : e.date), 12) / 6;
  const out = list.filter(e => !seen.has(e.title) && seen.add(e.title) && phase(e, o.today, o.now) !== 'over')
    .map(e => [score(e), e]).sort((a, b) => a[0] - b[0]).slice(0, n).map(x => x[1]);
  out.forEach(e => used.add(e.id));
  return out.sort((x, y) => (x.date < o.today) - (y.date < o.today) || x.date.localeCompare(y.date) || startTime(x).padStart(5, '0').localeCompare(startTime(y).padStart(5, '0')));
}
export function feed(events, o, slots = {}) {
  const used = new Set(), S = x => select(events, { ...initialState('all'), ...x }, o.today);
  const L = (key, title, go, f, opt = {}) => { const all = S(f); return all.length < 3 ? '' : lane({ key, title, go, total: all.length, items: pick(all, opt.n || 14, used, o, opt.from), ...opt }, o); };
  const nye = o.today.slice(0, 5) + '12-31', left = daysBetween(o.today, nye);
  const cat = (key, title, c, opt) => L(key, title, 'cat=' + SLUG[c], { category: c }, opt);
  return [
    slots.favs || '',
    L('today', tr('Сегодня'), 'p=today', { period: 'today' }),
    L('weekend', tr('На выходных'), 'p=weekend', { period: 'weekend' }, { from: weekend(o.today)[0] }),
    slots.top || '',
    left <= 21 ? L('nye', tr('Новый год на Пхукете'), 'd=' + nye, { date: nye }, { from: nye, page: nye === NYE ? '/new-year' : '', note: left ? toGo(left) : tr('Сегодня ночью') }) : '',
    cat('night', tr('Вечеринки'), 'Вечеринки'),
    cat('music', tr('Концерты'), 'Live music'),
    L('ru', tr('На русском'), 'q=ru', { quick: 'ru' }),
    slots.areas || '',
    L('free', tr('Бесплатно'), 'q=free', { quick: 'free' }, { kind: 'rows', n: 18 }),
    cat('food', tr('Ужины и бранчи'), 'Еда и отдых', { kind: 'wide' }),
    L('market', tr('Рынки и ярмарки'), 'q=market', { quick: 'market' }),
    L('kids', tr('С детьми'), 'q=kids', { quick: 'kids' }),
    cat('culture', tr('Кино, шоу и выставки'), 'Кино и культура', { kind: 'wide' }),
    cat('sport', tr('Спорт, йога и встречи'), 'Спорт и встречи'),
  ].join('');
}

// Лента внизу страницы события: что ещё есть в тот же день.
export function related(events, e, o) {
  const d = e.date < o.today ? o.today : e.date, all = select(events, { ...initialState('all'), date: d }, o.today).filter(x => x.id !== e.id && x.title !== e.title);
  return lane({ key: 'related', title: tr(d === o.today ? 'Ещё сегодня' : 'Ещё в этот день'), go: 'd=' + d, total: all.length, items: pick(all, 10, new Set(), o) }, o);
}
export const areaLane = (events, o) => {
  const n = {}; for (const e of select(events, initialState('all'), o.today)) n[e.area] = (n[e.area] || 0) + 1;
  const list = Object.entries(n).sort((a, b) => b[1] - a[1]).slice(0, 12);
  return `<section class="lane areas" data-lane="areas" aria-label="${tr('По районам')}"><div class="lane-head"><h3>${tr('По районам')}</h3>${arrows()}</div><div class="lane-track">${list.map(([a, k]) => { const go = 'a=' + encodeURIComponent(a); return `<a class="area" href="${o.site}/?${go}#events" data-go="${go}"><strong>${esc(tr(a))}</strong><span>${k} ${plural(k)}</span></a>`; }).join('')}</div></section>`;
};

// ——— Полный список и полоса дат
export function groups(list, o, sort = 'date') {
  if (!list.length) return `<div class="empty"><h3>${tr('Ничего не нашлось')}</h3><p>${tr('Попробуй другой день, район или категорию.')}</p><button class="button orange" data-reset>${tr('Сбросить фильтры')}</button></div>`;
  const grid = l => `<div class="ev-grid">${l.map(e => card(e, o)).join('')}</div>`;
  if (sort !== 'date') return grid(list);
  const by = {}, from = o.from || o.today;
  for (const e of list) (by[e.date < from ? from : e.date] ||= []).push(e);
  const t1 = addDays(o.today, 1);
  return Object.entries(by).map(([d, l]) => `<section class="date-group"><h3 class="day-title">${d === o.today ? tr('Сегодня') : d === t1 ? tr('Завтра') : longDate(d)} ${d === o.today || d === t1 ? `<span>${longDate(d)}</span>` : ''}</h3>${grid(l)}</section>`).join('');
}
export const dateStrip = (today, sel) => Array.from({ length: 21 }, (_, i) => addDays(today, i)).map((d, i) => {
  const off = [0, 6].includes(noon(d).getUTCDay());
  return `<button class="day${off ? ' off' : ''}${d === sel ? ' selected' : ''}" data-date="${d}" aria-pressed="${d === sel}" aria-label="${longDate(d)}">${!i || d.endsWith('-01') ? `<em>${fmt(d, { month: 'long' })}</em>` : ''}<strong>${+d.slice(-2)}</strong><small>${weekday(d)}</small></button>`;
}).join('');
