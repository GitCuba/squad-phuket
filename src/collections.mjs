// Страницы под вопросы из поиска: афиша на месяц (/january-2027), концерты, вечеринки, бесплатное, с детьми, на русском, сообщество.
// Собираются сами из data/events.json. Тексты на русском и английском лежат здесь же: t('по-русски', 'in English'), немецкий и китайский в словарях по английской строке.
import { CATEGORIES, CAT_LABEL, meet, every, dayNames, weekOrder, esc, addDays, daysBetween, longDate, select, initialState, priceShort, priceValue, plural, lane } from './lib.mjs';
import { lang, tr, t, orig, locale } from './i18n.mjs';

const dot = () => lang === 'zh' ? '。' : '.', comma = () => lang === 'zh' ? '、' : ', ';
const last = e => e.endDate || e.date, ext = 'target="_blank" rel="noreferrer"';
const MONTHS = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];
const IN = ['январе', 'феврале', 'марте', 'апреле', 'мае', 'июне', 'июле', 'августе', 'сентябре', 'октябре', 'ноябре', 'декабре'];
const FIRST = '2027-01', MIN = 3; // С этого месяца есть страницы афиши. Меньше трёх событий: страница остаётся, но из поиска и ссылок уходит.
const fmt = (d, o) => new Intl.DateTimeFormat(locale(), { ...o, timeZone: 'UTC' }).format(new Date(d + 'T12:00:00Z'));
const dayMonth = d => fmt(d, { day: 'numeric', month: 'long' });
const next = m => addDays(m + '-28', 7).slice(0, 7);
const nameOf = m => lang === 'zh' ? `${m.slice(0, 4)}年${+m.slice(5)}月` : fmt(m + '-01', { month: 'long' }).replace(/^./, c => lang === 'ru' ? c.toLowerCase() : c) + ' ' + m.slice(0, 4);
const pathOf = m => `/${MONTHS[+m.slice(5) - 1]}-${m.slice(0, 4)}`;
const start = e => (/^(?:с\s+)?(\d{1,2}:\d{2})/i.exec(orig(e).time) || [])[1] || '';
// Короткое место: название зала вместе с клубом («Pyramid Stage, Café del Mar Phuket»), но без улиц и номеров домов.
const place = e => { const [a, b] = e.venue.split(',').map(x => x.trim()); return b && !/\d|road|soi|улиц|этаж|отправлен|посадка|у моря|departing|boarding|floor|moo/i.test(b) && (a + b).length < 58 ? `${a}, ${b}` : a; };
const show = e => /концерт|шоу|фест|трибьют/i.test(orig(e).title);

// Тексты страниц «афиша на месяц». k: [концертов, вечеринок, фестивалей], n: всего словами, span: с какого по какое число.
const some = (k, names) => k.map((n, i) => n ? n + ' ' + names[i](n) : '').filter(Boolean).join(', ');
const one = (a, b) => n => n === 1 ? a : b;
const ruForm = (a, b, c) => n => n % 100 >= 11 && n % 100 <= 14 ? c : n % 10 === 1 ? a : n % 10 >= 2 && n % 10 <= 4 ? b : c;
const MONTH_TEXT = {
  ru: { title: m => `Афиша Пхукета на ${m}: концерты, вечеринки, рынки`, h1: m => `Афиша Пхукета<br>на ${m}`, span: (a, b) => `с ${a} по ${b}`,
    desc: (m, i, y) => `Что будет на Пхукете в ${IN[i]} ${y}: концерты, вечеринки, фестивали, рынки и события для детей по дням. Время, места и цены.`,
    lead: (span, n, k, free) => `${span[0].toUpperCase() + span.slice(1)} на Пхукете ${n}: ${some(k, [ruForm('концерт или вечер живой музыки', 'концерта и вечера живой музыки', 'концертов и вечеров живой музыки'), ruForm('вечеринка', 'вечеринки', 'вечеринок'), ruForm('фестиваль или ярмарка', 'фестиваля и ярмарки', 'фестивалей и ярмарок')])} и другое.${free > 4 ? ` На ${free} из них вход бесплатный.` : ''}` },
  en: { title: m => `Phuket events in ${m}: concerts, parties, markets`, h1: m => `Phuket events<br>in ${m}`, span: (a, b) => `from ${a} to ${b}`,
    desc: m => `What’s on in Phuket in ${m}: concerts, parties, festivals, markets and family events day by day. Times, places and prices.`,
    lead: (span, n, k, free) => `${n} in Phuket ${span}: ${some(k, [one('concert', 'concerts and live music nights'), one('party', 'parties'), one('festival', 'festivals and fairs')])} and more.${free > 4 ? ` ${free} of them have free entry.` : ''}` },
  de: { title: m => `Phuket Veranstaltungen im ${m}: Konzerte, Partys, Märkte`, h1: m => `Phuket Events<br>im ${m}`, span: (a, b) => `vom ${a}. bis ${b}`,
    desc: m => `Was ist los auf Phuket im ${m}: Konzerte, Partys, Festivals, Märkte und Events für Familien, Tag für Tag. Mit Uhrzeit, Ort und Preis.`,
    lead: (span, n, k, free) => `${n} auf Phuket ${span}: ${some(k, [one('Konzert', 'Konzerte und Abende mit Livemusik'), one('Party', 'Partys'), one('Festival', 'Festivals und Jahrmärkte')])} und mehr.${free > 4 ? ` Bei ${free} davon ist der Eintritt frei.` : ''}` },
  zh: { title: m => `${m}普吉岛活动：演唱会、派对、夜市`, h1: m => `${m}<br>普吉岛活动`, span: (a, b) => `${a}日至${b}`,
    desc: m => `${m}普吉岛有什么活动：演唱会、派对、节日、夜市和亲子活动，按日期排列，附时间、地点和价格。`,
    lead: (span, n, k, free) => `${span}，普吉岛共有 ${n}：${some(k, [() => '场演出和现场音乐', () => '场派对', () => '个节日和集市'])}等。${free > 4 ? `其中 ${free} 场免费入场。` : ''}` },
};

const LISTS = [
  { path: '/concerts', nav: () => t('Концерты', 'Concerts'), pick: e => e.category === 'Live music',
    title: () => t('Концерты на Пхукете {y}: даты, площадки и цены билетов', 'Concerts in Phuket {y}: dates, venues and ticket prices'), h1: () => t('Концерты<br>на Пхукете', 'Concerts<br>in Phuket'),
    desc: () => t('Ближайшие концерты на Пхукете по датам: кто выступает, где, во сколько и почём билеты. Плюс живая музыка в барах и ресторанах.', 'Upcoming concerts in Phuket by date: who is playing, where, when and ticket prices. Plus live music in bars and restaurants.'),
    parts: l => [[t('Концерты', 'Concerts'), l.filter(show)], [t('Живая музыка в барах и ресторанах', 'Live music in bars and restaurants'), l.filter(e => !show(e))]],
    ask: l => [[t('Где проходят концерты на Пхукете?', 'Where are concerts held in Phuket?'), venues(l.filter(show))],
      [t('Где купить билеты?', 'Where can I buy tickets?'), t('Открой страницу концерта: кнопка «Источник и билеты» ведёт к организатору или продавцу билетов.', 'Open the concert page: the “Source and tickets” button leads to the organiser or ticket seller.')]] },
  { path: '/parties', nav: () => t('Вечеринки', 'Parties'), pick: e => e.category === 'Вечеринки',
    title: () => t('Вечеринки на Пхукете {y}: диджеи, пляжные клубы и даты', 'Phuket parties {y}: DJs, beach clubs and dates'), h1: () => t('Вечеринки<br>на Пхукете', 'Parties<br>in Phuket'),
    desc: () => t('Ближайшие вечеринки на Пхукете: диджеи, пляжные клубы, крыши и вечеринки на яхтах. Даты, площадки и цена входа.', 'Upcoming parties in Phuket: DJ sets, beach clubs, rooftops and boat parties. Dates, venues and entry prices.'),
    ask: l => [[t('Где проходят вечеринки на Пхукете?', 'Where are the parties in Phuket?'), venues(l)]] },
  { path: '/free', nav: () => t('Бесплатно', 'Free'), pick: e => priceValue(orig(e).price) === 0, parts: l => byCategory(l, { 'Live music': t('Живая музыка', 'Live music') }),
    title: () => t('Бесплатные события на Пхукете {y}: рынки, музыка, спорт', 'Free events in Phuket {y}: markets, music, sport'), h1: () => t('Бесплатно<br>на Пхукете', 'Free things<br>to do in Phuket'),
    desc: () => t('Куда сходить на Пхукете бесплатно: рынки и ярмарки, живая музыка, пробежки, йога, выставки и праздники со свободным входом.', 'Free things to do in Phuket: markets and fairs, live music, runs, yoga, exhibitions and festivals with free entry.'),
    ask: () => [[t('За что всё-таки придётся платить?', 'Is anything charged?'), t('Вход свободный, а еда, напитки и покупки за свой счёт. Иногда условия меняются, поэтому перед выходом открой страницу события и проверь источник.', 'Entry is free; food, drinks and shopping are not. Terms sometimes change, so open the event page and check the source before you go.')]] },
  { path: '/markets', week: true, nav: () => t('Рынки', 'Markets'), pick: e => e.tags?.includes('market'),
    title: () => t('Ночные рынки Пхукета {y}: дни и часы работы', 'Phuket night markets {y}: opening days and hours'), h1: () => t('Рынки<br>Пхукета', 'Phuket<br>markets'),
    desc: () => t('Какой рынок на Пхукете работает сегодня: вечерние и ночные рынки по дням недели, часы работы и районы. Вход везде бесплатный.', 'Which Phuket market is open today: evening and night markets by day of the week, with opening hours and areas. Entry is free.'),
    ask: l => [[t('Какой рынок открыт каждый день?', 'Which markets are open every day?'), l.filter(e => e.days?.length === 7).map(e => `<a href="/events/${esc(e.id)}">${esc(e.title)}</a> (${esc(tr(e.area))})`).join(', ')],
      [t('Когда лучше приходить?', 'What is the best time to go?'), t('К 17:00–18:00: открыты почти все ряды, уже не жарко. После 20:00 людей заметно больше.', 'Around 5–6 pm: most stalls are open and it is cooler. After 8 pm it gets noticeably busier.')]] },
  { path: '/kids', nav: () => t('С детьми', 'With kids'), pick: e => e.tags?.includes('kids'),
    title: () => t('Куда сходить с детьми на Пхукете: праздники, шоу и выставки', 'Phuket events for kids: festivals, shows and exhibitions'), h1: () => t('С детьми<br>на Пхукете', 'Phuket<br>with kids'),
    desc: () => t('События на Пхукете, куда можно с детьми: праздники, концерты, выставки и лагеря. Даты, места и цены.', 'Family-friendly events in Phuket: festivals, shows, exhibitions and camps. Dates, places and prices.') },
  { path: '/russian', nav: () => t('На русском', 'In Russian'), pick: e => e.tags?.includes('ru'), parts: l => byCategory(l, { 'Кино и культура': t('Стендап и шоу', 'Stand-up and shows') }),
    title: () => t('События на русском на Пхукете: концерты, стендап, вечеринки', 'Russian-language events in Phuket: concerts, stand-up and parties'), h1: () => t('На русском<br>на Пхукете', 'Events<br>in Russian'),
    desc: () => t('Русские артисты и стендап на Пхукете: даты, площадки и цены билетов. Плюс встречи и вечеринки русскоязычного сообщества.', 'Russian artists and stand-up in Phuket: dates, venues and ticket prices, plus meet-ups and parties of the Russian-speaking community.'),
    ask: () => [[t('Где найти компанию?', 'How do I find company?'), t('В Telegram-чате Squad Phuket больше тысячи человек. Напиши, куда идёшь, и позови с собой. <a href="/community">Как всё устроено</a>', 'The Squad Phuket Telegram chat has over a thousand members. Say where you’re going and invite people along. <a href="/community">How it works</a>')]] },
];

function byCategory(l, names = {}) { return CATEGORIES.map(c => [names[c] || tr(CAT_LABEL[c]), l.filter(e => e.category === c)]).sort((a, b) => b[1].length - a[1].length); }
function venues(l) {
  const n = new Map(); for (const e of l) { const k = /Café del Mar/.test(e.venue) ? 'Café del Mar Phuket' : e.venue.split(/[,(，（]/)[0].trim(), v = n.get(k) || { n: 0, area: e.area }; v.n++; n.set(k, v); }
  const top = [...n].sort((a, b) => b[1].n - a[1].n).filter(x => x[1].n > 1).slice(0, 4);
  return top.length ? t('Чаще всего: ', 'Most often: ') + top.map(([k, v]) => `${esc(k)} (${esc(tr(v.area))}, ${v.n})`).join(comma()) + dot() : '';
}

// Строка события. Повторы с тем же названием и местом идут одной строкой, остальные даты рядом.
function row(list, today, dated) {
  const e = list[0], week = !!e.days, more = week ? [] : list.slice(1, 9), p = priceShort(orig(e).price), long = daysBetween(e.date, last(e)) > 1, d = e.date < today ? last(e) : e.date;
  const date = !dated ? '' : week ? `<span class="cl-week">${dayNames(e) || t('Каждый<br>день', 'Every<br>day')}</span>` : `<time datetime="${d}">${e.date < today ? `<i>${t('до', 'until')}</i>` : ''}<b>${+d.slice(-2)}</b><span>${lang === 'zh' ? +d.slice(5, 7) + '月' : fmt(d, { day: 'numeric', month: 'short' }).replace(/[\d\s.]/g, '')}${e.date < today ? '' : `<br>${fmt(d, { weekday: 'short' })}`}</span></time>`;
  const info = [esc(place(e)), esc(tr(e.area)), week ? every(e) : '', long && e.date >= today ? `${t('до', 'until')} ${dayMonth(last(e))}` : ''].filter(Boolean).join(' · ');
  return `<li${dated ? ' class="dated"' : ''}>${date}<div><a href="/events/${esc(e.id)}">${esc(e.title)}</a><p>${info}</p>${more.length ? `<p class="cl-also">${t('Ещё', 'Also')}: ${more.map(x => `<a href="/events/${esc(x.id)}">${fmt(x.date, { day: 'numeric', month: 'short' }).replace('.', '')}</a>`).join(', ')}</p>` : ''}</div><span>${start(e)}</span><span${p === tr('Бесплатно') ? ' class="free"' : ''}>${p}</span></li>`;
}
export function rows(l, today, dated) {
  const by = new Map(); for (const e of l) { const k = dated ? e.title + '|' + e.venue : e.id; by.set(k, [...by.get(k) || [], e]); }
  return `<ul class="cl-list">${[...by.values()].map(x => row(x, today, dated)).join('')}</ul>`;
}

// Регулярные события отдельным блоком: сначала ежедневные, дальше с понедельника по воскресенье.
function regular(l, today, bare) {
  const key = e => e.days.length > 5 ? -1 : (weekOrder(e.days)[0] + 6) % 7, x = l.filter(e => e.days).sort((a, b) => key(a) - key(b) || a.days.length - b.days.length || start(a).padStart(5, '0').localeCompare(start(b).padStart(5, '0')));
  return x.length ? `<section class="cl-day" id="weekly">${bare ? '' : `<h2>${t('Каждую неделю', 'Every week')}</h2>`}${rows(x, today, true)}</section>` : '';
}

// Какие страницы есть сегодня: { path, nav, list, month, thin }. Порядок такой же в ссылках.
export function collections(events, today) {
  const all = select(events, initialState('all'), today), now = today.slice(0, 7), out = [];
  // Регулярное событие попадает в месяц со своей первой датой в нём.
  const inMonth = m => all.map(e => meet(e, m + '-01' > today ? m + '-01' : today, addDays(next(m) + '-01', -1))).filter(Boolean).sort((a, b) => a.date.localeCompare(b.date) || orig(a).time.localeCompare(orig(b).time));
  for (let m = now, i = 0; i < 4; m = next(m), i++) { const l = inMonth(m), fresh = l.filter(e => !e.days && e.date.startsWith(m)); if (!i || fresh.length >= 8) out.push({ path: pathOf(m), month: m, nav: nameOf(m), list: l, thin: l.length < MIN }); }
  for (const c of LISTS) { const l = all.filter(c.pick); out.push({ ...c, nav: c.nav(), list: l, thin: l.length < MIN || c.week && !l.some(e => e.days) }); }
  return out;
}
// Прошедшие месяцы ведут на текущий.
export const oldMonths = today => { const out = []; for (let m = FIRST; m < today.slice(0, 7); m = next(m)) out.push(pathOf(m)); return out; };
// Когда список менялся: правка афиши или день, когда из него ушло последнее прошедшее событие.
export function changed(c, events, today, updatedAt) {
  const pick = c.month ? e => e.date < next(c.month) + '-01' && last(e) >= c.month + '-01' : c.pick, gone = events.filter(e => last(e) < today && pick(e)).map(last).sort().at(-1);
  const day = gone ? addDays(gone, 1) : '', edit = new Date(Date.parse(updatedAt) + 7 * 3600e3).toISOString().slice(0, 10);
  return day > edit ? day : edit;
}
const chip = c => `<a class="chip" href="${c.path}">${esc(c.nav.replace(/^./, x => x.toUpperCase()))}</a>`;
export const nav = (cols, skip = '') => `<nav class="cl-nav" aria-label="${t('Подборки', 'Collections')}">${cols.filter(c => !c.thin && !c.over && c.path !== skip).map(chip).join('')}</nav>`;
// Подборки, куда входит событие: ссылки внизу его страницы.
export const navFor = (cols, e, today) => { const fit = cols.filter(c => !c.thin && !c.over && (c.month ? e.date >= today ? e.date.startsWith(c.month) : c === cols[0] : c.pick(e))); return fit.length ? `<section class="cl-fit"><h2>${t('Ещё по теме', 'More like this')}</h2><nav class="cl-nav">${fit.map(chip).join('')}</nav></section>` : ''; };

export function collectionPage(c, { cols, today, top, o, tg, plane, checked }) {
  const l = c.list, picks = top.filter(x => l.includes(x)), from = c.month && c.month + '-01' > today ? c.month + '-01' : today, n = x => l.filter(x).length;
  const names = picks.slice(0, 6).sort((a, b) => a.date.localeCompare(b.date)).map(e => `<a href="/events/${esc(e.id)}">${esc(e.title.split(/ [—–] |——|：/)[0])}</a> ${dayMonth(e.date < from ? from : e.date)}`).join(comma());
  let title = c.title?.().replace('{y}', today.slice(0, 4)), desc = c.desc?.(), h1 = c.h1?.(), body, lead = `${esc(desc || '')} ${t('Сейчас в списке', 'Currently listed:')} ${l.length} ${plural(l.length)}${dot()}`;
  if (c.month) {
    const i = +c.month.slice(5) - 1, y = c.month.slice(0, 4), end = addDays(next(c.month) + '-01', -1), name = nameOf(c.month), text = MONTH_TEXT[lang];
    title = text.title(name);
    desc = text.desc(name, i, y); h1 = text.h1(name);
    const span = from === end ? dayMonth(end) : text.span(lang === 'zh' ? dayMonth(from).replace('日', '') : +from.slice(-2), dayMonth(end)), cats = ['Live music', 'Вечеринки', 'Фестивали'].map(c => n(e => e.category === c));
    lead = text.lead(span, `${l.length} ${plural(l.length)}`, cats, n(e => priceValue(orig(e).price) === 0));
    const days = new Map(), going = l.filter(e => !e.days && e.date < from); for (const e of l) if (!e.days && e.date >= from) days.set(e.date, [...days.get(e.date) || [], e]);
    body = (going.length ? `<section class="cl-day"><h2>${t('Уже идёт', 'Already running')}</h2>${rows(going.sort((a, b) => last(a).localeCompare(last(b))), from, true)}</section>` : '') + [...days].map(([d, x]) => `<section class="cl-day" id="d${+d.slice(-2)}"><h2>${longDate(d)}</h2>${rows(x, from, false)}</section>`).join('') + regular(l, from);
  } else if (c.week) body = regular(l, today, true) + (l.some(e => !e.days) ? `<section class="cl-day"><h2>${t('Разовые ярмарки', 'One-off fairs')}</h2>${rows(l.filter(e => !e.days), today, true)}</section>` : '');
  else body = (one => c.parts ? c.parts(one) : [['', one]])(l.filter(e => !e.days)).filter(x => x[1].length).map(([h, x]) => `<section class="cl-day">${h ? `<h2>${esc(h)}</h2>` : ''}${rows(x, today, true)}</section>`).join('') + regular(l, today);
  const ask = (c.ask?.(l) || []).filter(x => x[1]);
  return { title, desc, image: picks.find(e => e.imageUrl)?.imageUrl, body: `<main class="wrap subpage cl"><p class="overline">${t('Афиша Squad Phuket', 'Squad Phuket events')}</p><h1>${h1}<span>.</span></h1><p class="lead">${lead}</p>${names ? `<p class="cl-picks">${t('Главное', 'Highlights')}${lang === 'zh' ? '：' : ':'} ${names}${dot()}</p>` : ''}${nav(cols, c.path)}
${picks.length > 3 ? `<div class="cl-lane">${lane({ key: 'picks', title: t('Выбор Squad', 'Squad’s picks'), items: picks.slice(0, 10) }, o)}</div>` : ''}${l.length ? body : `<p class="lead">${t('Сейчас таких событий нет, загляни на главную.', 'Nothing here right now, see the full guide.')}</p>`}
${ask.length ? `<dl class="cl-ask">${ask.map(([q, a]) => `<div><dt>${q}</dt><dd>${a}</dd></div>`).join('')}</dl>` : ''}<p class="top-note">${t('Афиша проверена {date}. Цены и расписание меняются, перед выходом проверь страницу события.', 'Listings checked {date}. Prices and times change, so check the event page before you go.').replace('{date}', checked)}</p><div class="actions"><a class="button orange" href="${tg}" ${ext}>${plane} ${tr('Найти компанию в чате')}</a><a class="button secondary" href="/">${tr('Вся афиша')}</a></div></main>` };
}

// Сообщество: ответ на «где найти компанию на Пхукете» и «русскоязычный чат Пхукета».
export function communityPage({ cols, tg, party, plane, friends, yuuhi }) {
  const ways = [
    [t('Чат Squad в Telegram', 'The Squad chat on Telegram'), t('Больше тысячи человек. Пиши, куда идёшь, спрашивай про остров, зови с собой. Общаемся на русском, вступить можно бесплатно.', 'Over a thousand people. Say where you’re going, ask about the island, invite others along. The chat is in Russian and free to join.'), tg, t('Вступить в чат', 'Join the chat'), 1],
    [t('Чат вечеринок', 'Party announcements'), t('Анонсы вечеринок и встреч Squad.', 'Announcements of Squad parties and meet-ups, in Russian.'), party, t('Открыть', 'Open'), 1],
    ...(friends ? [[t('Карточки «Найди компанию»', 'Find-company cards'), t('Выбери события и посмотри, кто собирается туда же. Контакт открывается, когда вы выбрали друг друга. Только 18+.', 'Pick events and see who else is going. Contacts open only when you’ve both picked each other. 18+ only.'), '/friends', t('Листать карточки', 'Browse cards')]] : []),
    ...(yuuhi ? [[t('Столик Squad в YUUHI', 'The Squad table at YUUHI'), t('Общий столик в пляжном клубе на Банг Тао. Можно прийти одному: за столиком быстро знакомятся.', 'A shared table at a beach club on Bang Tao. Coming alone is fine: people get to know each other fast.'), '/yuuhi', t('Записаться', 'Join a table')]] : []),
  ];
  return { title: t('Русскоязычное сообщество Пхукета: чат и где найти компанию', 'Russian-speaking community in Phuket: chat and how to meet people'),
    desc: t('Squad Phuket: русскоязычное сообщество Пхукета. Telegram-чат, где больше тысячи человек, компания на концерты и вечеринки, общие столики и афиша острова.', 'Squad Phuket is a Russian-speaking community in Phuket: a Telegram chat with over a thousand members, company for concerts and parties, shared tables and an events guide.'),
    body: `<main class="wrap subpage cl"><p class="overline">Squad Phuket</p><h1>${t('Русскоязычное<br>сообщество Пхукета', 'Russian-speaking<br>community in Phuket')}<span>.</span></h1><p class="lead">${t('Squad Phuket это афиша острова и люди, с которыми можно туда пойти. На неделю, на зиму или насовсем: компания на концерт, пляж или вечеринку найдётся.', 'Squad Phuket is an events guide and the people to go with. Whether you’re here alone, for the winter or for good, you’ll find company for a concert, the beach or a party.')}</p>
<div class="cl-ways">${ways.map(([h, p, u, b, out]) => `<section><h2>${h}</h2><p>${p}</p><a class="details-link" href="${esc(u)}"${out ? ' ' + ext : ''}>${b}</a></section>`).join('')}</div>
<h2 class="cl-h">${t('Куда сходить вместе', 'Where to go together')}</h2>${nav(cols)}
<dl class="cl-ask"><div><dt>${t('Как познакомиться, если я никого не знаю?', 'I don’t know anyone. Where do I start?')}</dt><dd>${t('Вступи в чат, напиши пару слов о себе и скинь событие из афиши: на его странице есть кнопка «Позвать друзей».', 'Join the chat, say a few words about yourself and share an event: each event page has an “Invite friends” button.')}</dd></div><div><dt>${t('Кому писать с вопросом или событием?', 'Who do I contact with a question or an event?')}</dt><dd>${t('В Telegram', 'On Telegram')}: <a href="https://t.me/squad_phuket" ${ext}>@squad_phuket</a></dd></div></dl>
<div class="actions"><a class="button orange" href="${tg}" ${ext}>${plane} ${tr('Вступить в Squad')}</a><a class="button secondary" href="/">${tr('Вся афиша')}</a></div></main>` };
}
