// Общий код сборки и браузера: даты, отбор событий, карточки.
export const CATEGORIES = ['Фестивали', 'Вечеринки', 'Live music', 'Кино и культура', 'Еда и отдых', 'Спорт и встречи'];
const CLASS = { 'Фестивали': 'festival', 'Вечеринки': 'night', 'Live music': 'music', 'Кино и культура': 'culture', 'Еда и отдых': 'food', 'Спорт и встречи': 'sport' };
const MINI = { 'Фестивали': 'FESTIVAL', 'Вечеринки': 'AFTER DARK', 'Live music': 'LIVE', 'Кино и культура': 'CULTURE', 'Еда и отдых': 'ISLAND TIME', 'Спорт и встречи': 'SQUAD' };
export const PERIODS = [['all', 'Все события'], ['today', 'Сегодня'], ['tomorrow', 'Завтра'], ['weekend', 'Выходные'], ['week', '7 дней']];
export const QUICK = [['free', 'Бесплатный вход'], ['party', 'Музыка и вечеринки'], ['social', 'Встречи и спорт'], ['evening', 'Вечером']];

export const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const noon = d => new Date(d + 'T12:00:00Z');
export const todayPhuket = (now = new Date()) => new Date(now.getTime() + 7 * 3600e3).toISOString().slice(0, 10);
export function addDays(d, n) { const x = noon(d); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); }
const fmt = (d, o) => new Intl.DateTimeFormat('ru-RU', { ...o, timeZone: 'UTC' }).format(noon(d));
export const longDate = d => fmt(d, { day: 'numeric', month: 'long', weekday: 'short' });
export const month = d => fmt(d, { month: 'short' });
export const weekday = d => fmt(d, { weekday: 'short' });
export const range = e => e.endDate && e.endDate !== e.date ? longDate(e.date) + ' — ' + longDate(e.endDate) : longDate(e.date);
const overlaps = (e, a, b) => e.date <= b && (e.endDate || e.date) >= a;
export function weekend(d) {
  const w = noon(d).getUTCDay();
  if (w === 6) return [d, addDays(d, 1)];
  if (w === 0) return [d, d];
  const f = addDays(d, (5 - w + 7) % 7);
  return [f, addDays(f, 2)];
}
const isFree = p => /^(бесплатно(?:$|[\s;,.])|бесплатный вход|вход бесплатный|свободный вход|вход свободный|free entry|free admission|free$)/i.test(p.trim())
  && !/(?:^|[\s;,.])(?:платный вход|вход платный|обязательный депозит|minimum spend|только для женщин)/i.test(p);

export const initialState = period => ({ period, category: 'Все', area: 'Все районы', query: '', date: '', quick: '', favOnly: false });
export function select(events, s, today, favs = []) {
  const [a, b] = weekend(today), t1 = addDays(today, 1), q = s.query.toLowerCase().trim();
  return events.filter(e => {
    const inTime = s.date ? overlaps(e, s.date, s.date)
      : s.period === 'today' ? overlaps(e, today, today)
      : s.period === 'tomorrow' ? overlaps(e, t1, t1)
      : s.period === 'weekend' ? overlaps(e, a, b)
      : s.period === 'week' ? overlaps(e, today, addDays(today, 6))
      : (e.endDate || e.date) >= today;
    const quick = s.quick === 'free' ? isFree(e.price)
      : s.quick === 'party' ? ['Вечеринки', 'Фестивали', 'Live music'].includes(e.category)
      : s.quick === 'social' ? e.category === 'Спорт и встречи'
      : s.quick === 'evening' ? /^(1[89]|2[0-3]):/.test(e.time) : true;
    return inTime && quick && (!s.favOnly || favs.includes(e.id)) && (s.category === 'Все' || e.category === s.category)
      && (s.area === 'Все районы' || e.area === s.area)
      && (!q || [e.title, e.venue, e.description, e.area, e.category].join(' ').toLowerCase().includes(q));
  }).sort((x, y) => x.date.localeCompare(y.date) || x.time.localeCompare(y.time));
}
export const plural = n => n % 100 >= 11 && n % 100 <= 14 ? 'событий' : n % 10 === 1 ? 'событие' : n % 10 >= 2 && n % 10 <= 4 ? 'события' : 'событий';

export const flame = '<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M13.5 1.5c.6 3.6-1.2 5.4-3 7.4C8.7 10.9 7 12.7 7 15.6A5.5 5.5 0 0 0 12.5 21.5c3.5 0 6-2.5 6-6 0-2.4-1-4.3-2.3-5.9-.2 1.5-.8 2.5-1.9 3.1.5-4-.3-8-.8-11.2Z"/></svg>';
// Постер целиком, по краям размытый фон из него же
const poster = (e, base, url) => `<a class="card-poster" href="${url}" tabindex="-1" aria-hidden="true"><img class="poster-blur" src="${base}${esc(e.imageUrl)}" alt="" loading="lazy" decoding="async"><img class="poster-main" src="${base}${esc(e.imageUrl)}" alt="" loading="lazy" decoding="async"></a>`;
export function card(e, base = '', fav = false, hot = false) {
  const url = `${base}/events/${esc(e.id)}`;
  return `<article class="event-card${e.imageUrl ? ' has-poster' : ''}"><div class="card-visual ${CLASS[e.category]}">${e.imageUrl ? poster(e, base, url) : ''}<div class="date-tile"><strong>${e.date.slice(-2)}</strong><span>${month(e.date)}</span></div><span class="category-tag">${esc(e.category)}</span><button class="favorite-button" data-fav="${esc(e.id)}" aria-label="${fav ? 'Удалить из избранного' : 'Добавить в избранное'}" aria-pressed="${fav}">${fav ? '♥' : '♡'}</button><div class="card-art" aria-hidden="true"><i></i><i></i><i></i></div><span class="event-mini">${MINI[e.category]}</span>${hot ? `<span class="hot-tag">${flame}HOT</span>` : ''}</div><div class="card-body"><div class="event-meta">${e.endDate && e.endDate !== e.date ? range(e) + ' · ' : ''}${esc(e.time)} · ${esc(e.area)}</div><h4><a href="${url}">${esc(e.title)}</a></h4><p class="venue">${esc(e.venue)}</p><p class="summary">${esc(e.description)}</p><div class="card-bottom"><strong class="price">${esc(e.price)}</strong><a class="details-link" href="${url}">Подробнее</a></div><div class="attribution"><span>${e.official ? 'Организатор / официальный источник' : 'Сторонняя афиша'}</span><a href="${esc(e.source)}" target="_blank" rel="noreferrer">${esc(e.sourceName)}</a></div></div></article>`;
}
export function groups(list, today, base, favs = [], hotIds = []) {
  if (!list.length) return '<div class="empty"><h3>Нет подтверждённых событий</h3><p>Попробуй другой день, район или категорию. Мы не публикуем непроверенные события.</p><button class="button orange" data-reset>Сбросить фильтры</button></div>';
  const by = {};
  for (const e of list) (by[e.date < today ? today : e.date] ||= []).push(e);
  const t1 = addDays(today, 1);
  return Object.entries(by).map(([d, l]) => `<section class="date-group"><h3 class="day-title">${d === today ? 'Сегодня' : d === t1 ? 'Завтра' : longDate(d)} ${d === today || d === t1 ? `<span>${longDate(d)}</span>` : ''}</h3><div class="event-grid">${l.map(e => card(e, base, favs.includes(e.id), hotIds.includes(e.id))).join('')}</div></section>`).join('');
}
export const dateStrip = (today, sel) => Array.from({ length: 14 }, (_, i) => addDays(today, i)).map(d => `<button class="date-option${d === sel ? ' selected' : ''}" data-date="${d}" aria-pressed="${d === sel}"><small>${weekday(d)}</small><strong>${d.slice(-2)}</strong><small>${month(d)}</small></button>`).join('');
