// Страница «Новый год на Пхукете». Разметка вариантов лежит в data/nye.json, остальное берём из афиши.
import { SLUG, esc, blur, picture, favButton, pluralDays } from './lib.mjs';
import { lang, tr, word, money } from './i18n.mjs';
import { normArea } from './map.mjs';

export const FORMATS = [['party', 'Вечеринка'], ['dinner', 'Ужин'], ['city', 'Концерты и салют']];
const budgets = () => [['0', tr('Бесплатно')], ...[2000, 5000, 10000].map(n => [String(n), `${tr('до')} ${money(n)}`]), ['more', `${tr('дороже')} ${money(10000)}`]];
// «++» в цене: сверху добавят сервис 10 % и налог 7 %.
const total = (n, plus) => plus ? Math.round(n * 1.177 / 50) * 50 : n;
// [цена, дата, новая цена]: с этой даты действует новая цена.
const now = (v, today) => Array.isArray(v) ? today >= v[1] ? v[2] : v[0] : v;

export function variants(data, events, today) {
  const min = v => Math.min(...FORMATS.map(([k]) => v.sums[k] ?? Infinity));
  return data.items.flatMap(x => {
    const e = events.find(e => e.id === x.id); if (!e) return [];
    const sums = {}, base = {};
    for (const [k] of FORMATS) if (k in x) { base[k] = now(x[k], today); sums[k] = base[k] === null ? null : total(base[k], x.plus); }
    return [{ ...x, e, base, sums, area: x.area || normArea(e.area) || e.area, time: x.time ?? (e.time.match(/\d{1,2}:\d{2}/) || [''])[0], ru: !!e.tags?.includes('ru') }];
  }).sort((a, b) => !!a.sold - !!b.sold || min(a) - min(b) || !a.e.imageUrl - !b.e.imageUrl || a.time.localeCompare(b.time));
}
const line = (k, v) => {
  const n = v.base[k], name = tr(FORMATS.find(f => f[0] === k)[1]);
  if (n === 0) return `<p class="ev-price free">${tr('Бесплатно')}</p>`;
  if (n == null) return v.sold ? '' : `<p class="ev-price none">${k === 'city' ? tr('Цена не указана') : `${name}: ${tr('цену уточняй')}`}</p>`;
  return `<p class="ev-price">${k === 'city' ? '' : name + ' '}${tr('от')} ${money(n)}${v.plus ? '++' : ''}${v.plus ? `<small>${tr('со сборами около')} ${money(v.sums[k])}</small>` : ''}</p>`;
};
function card(v, o) {
  const { e } = v, url = `${o.site}/events/${esc(e.id)}`, tags = [v.age, v.kids && tr('Можно с детьми'), v.ru && tr('На русском')].filter(Boolean);
  return `<article class="ev" data-nye="${FORMATS.filter(([k]) => k in v.base).map(([k]) => `${k}:${v.sums[k] ?? ''}`).join(' ')}" data-area="${esc(v.area)}" data-time="${v.time}"${v.kids ? ' data-kids' : ''}${v.ru ? ' data-ru' : ''}${v.sold ? ' data-sold' : ''}><div class="ev-pic ${SLUG[e.category]}"${blur(e)}><a href="${url}" tabindex="-1" aria-hidden="true">${picture(e, o.base)}</a>${v.sold ? `<span class="badge">${tr('Билеты распроданы')}</span>` : ''}${favButton(e, o)}</div><h3><a href="${url}">${esc(e.title)}</a></h3><p class="ev-when">${v.time === '00:00' ? tr('В полночь') : v.time ? `${tr('С')} ${v.time}` : tr('Время уточняют')} · ${esc(tr(v.area))}</p><p class="ev-meta">${esc(e.venue.split(',')[0])}</p>${FORMATS.filter(([k]) => k in v.base).map(([k]) => line(k, v)).join('')}${v.note ? `<p class="nye-note">${esc(v.note)}</p>` : ''}${tags.length ? `<p class="nye-tags">${tags.map(t => `<span>${t}</span>`).join('')}</p>` : ''}</article>`;
}
// Салют в шапке: лучи из случайных, но всегда одинаковых длин.
const burst = (x, y, r, n, color, d) => `<g transform="translate(${x} ${y})" stroke="${color}" style="animation-delay:${d}s">${Array.from({ length: n }, (_, i) => { const a = i / n * 2 * Math.PI, k = r * (.72 + (i * 7 % 5) / 14), c = Math.cos(a), s = Math.sin(a); return `<path d="M${(c * k * .3).toFixed(1)} ${(s * k * .3).toFixed(1)}L${(c * k).toFixed(1)} ${(s * k).toFixed(1)}"/>`; }).join('')}</g>`;
const fireworks = `<svg class="nye-sky" viewBox="0 0 520 360" fill="none" stroke-width="3" stroke-linecap="round" aria-hidden="true">${burst(330, 130, 118, 26, '#ff6439', 0)}${burst(150, 210, 70, 18, '#ffd27a', .7)}${burst(462, 262, 60, 16, '#ffa98b', 1.3)}</svg>`;

export const options = n => `${n} ${word(n, 'вариант', 'варианта', 'вариантов', 'option')}`;
export function nyePage(list, o, { left, checked }) {
  const areas = {}; for (const v of list) areas[v.area] = (areas[v.area] || 0) + 1;
  const top = Math.max(...list.flatMap(v => Object.values(v.base).filter(Boolean)));
  const chips = (k, all, l) => `<div class="chips" role="group" aria-label="${tr(k === 'f' ? 'Формат' : 'Бюджет на человека')}"><button class="chip" data-nye-${k}="" aria-pressed="true">${all}</button>${l.map(([v, t]) => `<button class="chip" data-nye-${k}="${v}" aria-pressed="false">${t}</button>`).join('')}</div>`;
  return `<main class="wrap subpage nye"><section class="nye-hero">${fireworks}<p class="overline">${tr('31 декабря')} · ${left ? lang === 'en' ? `${left} ${pluralDays(left)} to go` : `осталось ${left} ${pluralDays(left)}` : tr('сегодня ночью')}</p><h1>${tr('Новый год')}<br>${tr('на Пхукете')}<span>.</span></h1><p class="lead">${options(list.length)} ${tr('на новогоднюю ночь: от бесплатного салюта до ужина за')} ${money(top)}. ${tr('Выбери бюджет и формат.')}</p></section>
<section data-nye-list><div class="nye-filters">${chips('f', tr('Всё'), FORMATS.map(([k, x]) => [k, tr(x)]))}${chips('b', tr('Любой бюджет'), budgets())}<div class="nye-row"><select data-nye-area aria-label="${tr('Район')}"><option value="">${tr('Все районы')}</option>${Object.entries(areas).sort((a, b) => b[1] - a[1]).map(([a, n]) => `<option value="${esc(a)}">${esc(tr(a))} · ${n}</option>`).join('')}</select><button class="chip" data-nye-kids aria-pressed="false">${tr('С детьми')}</button><button class="chip" data-nye-ru aria-pressed="false">${tr('На русском')}</button></div></div>
<div class="results-bar"><p class="results-count" aria-live="polite">${list.length}</p><button class="reset" data-nye-reset hidden>${tr('Сбросить')}</button><select data-nye-sort aria-label="${tr('Порядок')}"><option value="">${tr('По цене')}</option><option value="time">${tr('По времени')}</option></select></div>
<div class="ev-grid">${list.map(v => card(v, o)).join('')}</div>
<div class="empty" data-nye-empty hidden><h3>${tr('Такого варианта нет')}</h3><p>${tr('Попробуй другой бюджет или район.')}</p><button class="button orange" data-nye-reset>${tr('Сбросить фильтры')}</button></div></section>
<section class="nye-help"><div><h2>${tr('Прежде чем платить')}</h2><dl><dt>${tr('Что значит «++» в цене')}</dt><dd>${tr('К ней добавят сервис 10 % и налог 7 %. Поэтому рядом мы пишем примерный итог, и бюджет считаем по нему.')}</dd><dt>${tr('Цены могли измениться')}</dt><dd>${tr('Мы сверяли их')} ${checked}. ${tr('Дешёвые билеты кончаются первыми, перед оплатой проверь цену у организатора: ссылка есть на странице события.')}</dd><dt>${tr('С детьми')}</dt><dd>${tr('Так отмечены места, где есть детская цена, и городские праздники под открытым небом.')}</dd></dl></div>
<div class="nye-chat"><h2>${tr('Не с кем идти?')}</h2><p>${tr('В чате Squad собираются компании на вечеринки и праздники.')}</p><a class="button orange" href="/nearby?chat=1">${tr('Найти компанию')}</a></div></section>
<p class="nye-more"><a class="details-link" href="/?d=2026-12-31#events">${tr('Вся афиша на 31 декабря')}</a></p></main>`;
}
