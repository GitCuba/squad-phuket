// Страницы площадок (/venues/lotus-arena, данные data/venues.json) и праздников (/chinese-new-year, данные data/holidays.json).
// Тексты лежат в самих данных на каждом языке: text.ru, text.en, text.de, text.zh. Списки событий собираются сами.
import { esc, addDays, daysBetween, longDate, select, initialState, plural, span, meet } from './lib.mjs';
import { lang, tr, t, orig } from './i18n.mjs';
import { rows } from './collections.mjs';

const ext = 'target="_blank" rel="noreferrer"', last = e => e.endDate || e.date;
const say = x => x.text[lang] || x.text.en;
const p = x => `<p>${x}</p>`;
const faq = l => l?.length ? `<dl class="cl-ask">${l.map(([q, a]) => `<div><dt>${q}</dt><dd>${a}</dd></div>`).join('')}</dl>` : '';
const note = (checked, sources = []) => `<p class="top-note">${t('Проверено {date}. Цены и расписание меняются, перед выходом открой источник.', 'Checked {date}. Prices and times change, so open the source before you go.').replace('{date}', checked)}${sources.length ? ` ${t('Источники', 'Sources')}: ${sources.map(([n, u]) => `<a href="${esc(u)}" ${ext}>${esc(n)}</a>`).join(', ')}.` : ''}</p>`;
const foot = ({ tg, plane }) => `<div class="actions"><a class="button orange" href="${tg}" ${ext}>${plane} ${tr('Найти компанию в чате')}</a><a class="button secondary" href="/">${tr('Вся афиша')}</a></div>`;

// ——— Площадки
export const venueOf = (list, e) => list.find(v => new RegExp(v.match).test(orig(e).venue));
export const venuePath = v => '/venues/' + v.id;
// Площадки с событиями, где их больше, те выше. Без событий страница остаётся, но в общем списке её нет.
export const venues = (list, events, today) => { const all = select(events, initialState('all'), today); return list.map(v => ({ ...v, list: all.filter(e => venueOf(list, e) === v) })).sort((a, b) => b.list.length - a.list.length); };
// Две строки о площадке на странице события.
export const venueBlock = (list, e) => { const v = venueOf(list, e); return v ? `<section class="ev-more"><h2>${t('О площадке', 'About the venue')}</h2><p>${say(v).short}</p><p><a class="details-link" href="${venuePath(v)}">${esc(v.name)}: ${t('афиша и как добраться', 'what’s on and how to get there')}</a></p></section>` : ''; };
export function venuePage(v, all, o) {
  const x = say(v), l = v.list, once = l.filter(e => !e.days), week = l.filter(e => e.days), map = 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(v.map || `${v.name}, ${v.address}, Phuket, Thailand`);
  const facts = [[tr('Место'), esc(v.address)], [tr('Район'), esc(tr(v.area))], ...(x.facts || [])];
  return { title: x.title, desc: x.desc, image: l.find(e => e.imageUrl)?.imageUrl, body: `<main class="wrap subpage cl"><a class="crumb" href="/venues">← ${t('Все площадки', 'All venues')}</a><h1>${esc(v.name)}<span>.</span></h1><p class="lead">${x.lead}</p>
<div class="vn-top"><dl class="vn-facts">${facts.map(([k, a]) => `<div><dt>${k}</dt><dd>${a}</dd></div>`).join('')}</dl><div class="actions"><a class="button secondary" href="${esc(map)}" ${ext}>${tr('Открыть место на карте')}</a>${v.site ? `<a class="button secondary" href="${esc(v.site)}" ${ext}>${t('Официальный сайт', 'Official website')}</a>` : ''}</div></div>
${once.length ? `<section class="cl-day"><h2>${t('Афиша', 'What’s on')}: ${once.length} ${plural(once.length)}</h2>${rows(once, o.today, true)}</section>` : ''}${week.length ? `<section class="cl-day"><h2>${t('Каждую неделю', 'Every week')}</h2>${rows(week, o.today, true)}</section>` : ''}${l.length ? '' : `<p class="lead">${t('Сейчас в афише нет событий на этой площадке.', 'No events listed here right now.')}</p>`}
${(x.more || []).map(([h, ...ps]) => `<section class="ev-more"><h2>${h}</h2>${ps.map(p).join('')}</section>`).join('')}${faq(x.ask)}${note(o.checked(v.checked), v.sources)}
<section class="cl-fit"><h2>${t('Другие площадки', 'Other venues')}</h2><nav class="cl-nav">${all.filter(y => y.id !== v.id && y.list.length).slice(0, 10).map(y => `<a class="chip" href="${venuePath(y)}">${esc(y.name)}</a>`).join('')}</nav></section>${foot(o)}</main>` };
}
export function venuesPage(all, o) {
  const l = all.filter(v => v.list.length);
  return { title: t('Площадки Пхукета: концертные залы, клубы и пляжные клубы', 'Phuket venues: concert halls, nightclubs and beach clubs'),
    desc: t('Где проходят концерты и вечеринки на Пхукете: Lotus Arena, Café del Mar, Illuzion и другие. Афиша каждой площадки, адрес и как добраться.', 'Where concerts and parties happen in Phuket: Lotus Arena, Café del Mar, Illuzion and more. What’s on at each venue, address and how to get there.'),
    body: `<main class="wrap subpage cl"><p class="overline">${t('Афиша Squad Phuket', 'Squad Phuket events')}</p><h1>${t('Площадки<br>Пхукета', 'Phuket<br>venues')}<span>.</span></h1><p class="lead">${t('Выбери место и посмотри, кто там выступает, как вход устроен и как добраться.', 'Pick a place to see who is playing, how entry works and how to get there.')}</p><div class="cl-ways">${l.map(v => { const e = v.list.find(x => !x.days) || v.list[0]; return `<section><h2><a href="${venuePath(v)}">${esc(v.name)}</a></h2><p>${say(v).short}</p><p class="vn-next">${esc(tr(v.area))} · ${v.list.length} ${plural(v.list.length)} · ${t('ближайшее', 'next')}: <a href="/events/${esc(e.id)}">${esc(e.title)}</a>, ${e.days ? span(e).toLowerCase() : longDate(e.date)}</p></section>`; }).join('')}</div>${foot(o)}</main>` };
}

// ——— Праздники. from и until это даты этого года, после until страница остаётся и говорит, что праздник прошёл.
export const holidays = (list, events, today) => list.map(h => {
  const all = select(events, initialState('all'), today), ids = h.events || [], near = h.near ? all.filter(e => !e.days && e.date <= h.near[1] && last(e) >= h.near[0] && !ids.includes(e.id)) : [];
  return { ...h, path: '/' + h.id, holiday: true, over: h.until < today, nav: say(h).nav, list: [...ids.map(i => all.find(e => e.id === i)).filter(Boolean), ...near], main: ids, own: h.main, thin: false, pick: e => ids.includes(e.id) || !e.days && !!h.near && e.date >= h.near[0] && e.date <= h.near[1] };
});
export function holidayPage(h, o) {
  const x = say(h), main = h.list.filter(e => h.main.includes(e.id)), own = h.own && h.list.find(e => e.id === h.own), near = h.list.filter(e => !h.main.includes(e.id)), left = daysBetween(o.today, h.from);
  const when = h.over ? t('В этом году уже прошло. Даты следующего года появятся здесь, когда их объявят.', 'It is over for this year. Next year’s dates will appear here once they are announced.') : left > 0 ? o.toGo(left) : t('Идёт сейчас', 'On right now');
  const program = main.length ? `<section class="cl-day"><h2>${x.list || t('Программа', 'Programme')}</h2>${rows(main, o.today, true)}</section>` : '';
  return { title: x.title, desc: x.desc, image: h.image || main.find(e => e.imageUrl)?.imageUrl || near.find(e => e.imageUrl)?.imageUrl, body: `<main class="wrap subpage cl"><p class="overline">${when}</p><h1>${x.h1}<span>.</span></h1><p class="lead">${x.lead}</p>
${x.facts?.length ? `<dl class="vn-facts">${x.facts.map(([k, a]) => `<div><dt>${k}</dt><dd>${a}</dd></div>`).join('')}</dl>` : ''}
${own?.imageUrl ? `<figure class="detail-poster vn-pic"><img src="${esc(own.imageUrl)}" alt="${esc(own.title)}"><figcaption>${tr('Изображение')}: ${esc(own.sourceName)}</figcaption></figure>` : ''}${own ? '' : program}
${(x.blocks || []).map(([head, ...ps]) => `<section class="ev-more"><h2>${head}</h2>${ps.map(y => Array.isArray(y) ? `<ul>${y.map(z => `<li>${z}</li>`).join('')}</ul>` : p(y)).join('')}</section>`).join('')}${own ? program : ''}
${near.length ? `<section class="cl-day"><h2>${t('Что ещё в эти дни', 'Also on these days')}</h2>${rows(near.sort((a, b) => a.date.localeCompare(b.date)), o.today, true)}</section>` : ''}
${faq(x.ask)}${note(o.checked(h.checked), h.sources)}${o.nav}${foot(o)}</main>` };
}
