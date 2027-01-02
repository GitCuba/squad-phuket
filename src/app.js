import { select, firstDay, groups, dateStrip, plural, todayPhuket, minutesPhuket, longDate, initialState, feed, lane, CATEGORIES, SLUG, QUICK } from './lib.mjs';
import { normArea, mapHtml } from './map.mjs';
import { lang, tr, inLang } from './i18n.mjs';

for (const el of document.querySelectorAll('[data-until]')) if (Date.now() > Date.parse(el.dataset.until)) el.remove();
const dateEl = document.querySelector('[data-today]');
if (dateEl) dateEl.textContent = longDate(todayPhuket());
const smooth = matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';

// ——— Ленты: стрелки
function arrowState(track) {
  const box = track.closest('.lane')?.querySelector('.arrows'); if (!box) return;
  const max = track.scrollWidth - track.clientWidth;
  box.hidden = max < 8;
  box.children[0].disabled = track.scrollLeft < 8;
  box.children[1].disabled = track.scrollLeft > max - 8;
}
const allArrows = () => document.querySelectorAll('.lane-track').forEach(arrowState);
document.addEventListener('scroll', e => { if (e.target.classList?.contains('lane-track')) arrowState(e.target); }, { capture: true, passive: true });
addEventListener('resize', allArrows);
allArrows();

// ——— Избранное
let favs = [];
try { const f = JSON.parse(localStorage.getItem('squad-favorites') || '[]'); if (Array.isArray(f)) favs = f.filter(x => typeof x === 'string'); } catch {}
function markFavs() {
  document.querySelectorAll('[data-fav]').forEach(b => {
    const on = favs.includes(b.dataset.fav);
    b.setAttribute('aria-pressed', on);
    b.setAttribute('aria-label', b.getAttribute('aria-label').replace(/^[^:]+/, tr(on ? 'Убрать из избранного' : 'В избранное')));
  });
  const chip = document.querySelector('[data-favs]');
  if (chip) chip.textContent = tr('Избранное') + (favs.length ? ` · ${favs.length}` : '');
}

// ——— Кнопка «наверх»
const toTop = document.querySelector('[data-to-top]');
if (toTop) addEventListener('scroll', () => { toTop.hidden = scrollY < 1400; }, { passive: true });

// Окошко «В календарь» закрывается по нажатию мимо и по Esc.
const cal = document.querySelector('.cal');
if (cal) {
  document.addEventListener('click', e => { if (!cal.contains(e.target) || e.target.closest('.cal a')) cal.open = false; });
  addEventListener('keydown', e => { if (e.key === 'Escape' && cal.open) { cal.open = false; cal.querySelector('summary').focus(); } });
}

// Переключатель языка открывает ту же страницу с теми же фильтрами.
const menu = document.querySelector('details.lang');
document.addEventListener('click', e => { if (menu?.open && !menu.contains(e.target)) menu.open = false; });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && menu?.open) { menu.open = false; menu.firstElementChild.focus(); } });
document.addEventListener('click', e => { const a = e.target.closest('a[data-lang]'); if (a) a.href = a.pathname + location.search + location.hash; });

let redraw = () => {};
document.addEventListener('click', ev => {
  const b = ev.target.closest('button'); if (!b) return;
  if (b.dataset.scroll) { const t = b.closest('.lane').querySelector('.lane-track'); t.scrollBy({ left: b.dataset.scroll * t.clientWidth * .85, behavior: smooth }); }
  else if ('toTop' in b.dataset) scrollTo({ top: 0, behavior: smooth });
  else if (b.dataset.fav) {
    const id = b.dataset.fav;
    favs = favs.includes(id) ? favs.filter(i => i !== id) : [...favs, id];
    try { localStorage.setItem('squad-favorites', JSON.stringify(favs)); } catch {}
    markFavs(); redraw('fav');
  }
});
markFavs();

const root = document.querySelector('#events');
if (root) init();

async function init() {
  const base = root.dataset.base, page = root.dataset.period, today = todayPhuket();
  let events;
  try { events = (await (await fetch(`${base}/api/events${['ru', 'en'].includes(lang) ? '' : '-' + lang}.json`)).json()).events.map(inLang); } catch { return; }
  const $ = q => root.querySelector(q), all = q => root.querySelectorAll(q);
  const [query, area, sort] = [$('input'), $('.search-row select'), $('[data-sort]')];
  const o = { base, site: root.dataset.site, today, now: minutesPhuket(), favs, hot: [...all('[data-hot]')].map(x => x.dataset.hot), top: root.dataset.top.split(' ') };
  const slots = { top: $('[data-lane=top]')?.outerHTML, areas: $('[data-lane=areas]')?.outerHTML };
  let s, map, showAll, region = '', names = false;

  // Фильтры живут в адресе: ссылкой можно поделиться, кнопка «назад» возвращает к лентам.
  function fromUrl() {
    const p = new URLSearchParams(location.search), get = k => p.get(k) || '';
    s = initialState(page); region = '';
    if (['all', 'today', 'tomorrow', 'weekend'].includes(get('p'))) s.period = get('p');
    if (/^\d{4}-\d\d-\d\d$/.test(get('d')) && !isNaN(Date.parse(get('d')))) { s.date = get('d'); s.period = 'all'; }
    s.category = CATEGORIES.find(c => SLUG[c] === get('cat')) || 'Все';
    if (QUICK.some(q => q[0] === get('q'))) s.quick = get('q');
    if ([...area.options].some(x => x.value === get('a'))) s.area = get('a');
    s.query = get('s'); s.favOnly = !!get('fav'); if (get('sort') === 'price') s.sort = 'price';
    map = !!get('map'); showAll = !!get('all');
    query.value = s.query; area.value = s.area; sort.value = s.sort;
  }
  function toUrl() {
    const p = new URLSearchParams(), set = (k, v) => v && p.set(k, v);
    set('d', s.date); if (!s.date && s.period !== page) p.set('p', s.period);
    set('cat', SLUG[s.category]); set('q', s.quick); set('a', s.area !== 'Все районы' && s.area); set('s', s.query.trim());
    set('fav', s.favOnly && 1); set('sort', s.sort !== 'date' && s.sort); set('map', map && 1); set('all', showAll && 1);
    return location.pathname + (p.size ? '?' + p : '');
  }
  const filtered = () => /\?/.test(toUrl());

  const mark = (q, on) => all(q).forEach(b => b.setAttribute('aria-pressed', on(b.dataset)));
  let feedDrawn = false;
  function drawFeed() {
    if (feedDrawn || !$('[data-feed]')) return;
    const pos = {}; all('[data-feed] .lane').forEach(l => { pos[l.dataset.lane] = l.querySelector('.lane-track').scrollLeft; });
    const mine = select(events, { ...initialState('all'), favOnly: true }, today, favs);
    $('[data-feed]').innerHTML = feed(events, { ...o, favs }, { ...slots, favs: lane({ key: 'favs', title: tr('Твоё избранное'), go: 'fav=1', total: mine.length, items: mine.slice(0, 14) }, { ...o, favs }) });
    all('[data-feed] .lane').forEach(l => { l.querySelector('.lane-track').scrollLeft = pos[l.dataset.lane] || 0; });
    feedDrawn = true;
  }
  function draw() {
    const home = page === 'all', on = filtered();
    mark('[data-period-btn]', d => !s.date && d.periodBtn === s.period);
    mark('[data-category]', d => d.category === s.category);
    mark('[data-quick]', d => d.quick === s.quick);
    mark('[data-favs]', () => s.favOnly);
    mark('[data-map-toggle]', () => map);
    const strip = $('.date-strip'), x = strip.scrollLeft;
    strip.innerHTML = dateStrip(today, s.date); strip.scrollLeft = x;
    $('[data-stage]').hidden = on;
    $('[data-results]').hidden = home && !on;
    $('[data-reset]').hidden = !on;
    if (home) $('[data-feed]').hidden = $('[data-feed-end]').hidden = on;
    if (home && !on) { drawFeed(); $('[data-list]').innerHTML = $('[data-map]').innerHTML = ''; return allArrows(); }
    const found = select(events, s, today, favs), counts = {};
    for (const e of found) { const a = normArea(e.area); if (a) counts[a] = (counts[a] || 0) + 1; }
    const list = region ? found.filter(e => normArea(e.area) === region) : found;
    $('[data-map]').innerHTML = map ? mapHtml(counts, region, names) : '';
    $('.results-count').textContent = `${list.length} ${plural(list.length)}${region ? ' · ' + tr(region) : ''}`;
    $('[data-list]').innerHTML = groups(list, { ...o, favs, from: firstDay(s, today) }, s.sort);
  }
  redraw = why => { if (why === 'fav' && s.favOnly) draw(); feedDrawn = why === 'fav' ? false : feedDrawn; };
  const update = () => { history.replaceState(history.state, '', toUrl()); draw(); };

  root.addEventListener('click', ev => {
    const go = ev.target.closest('a[data-go]');
    if (go && !ev.ctrlKey && !ev.metaKey && !ev.shiftKey && page === 'all') {
      ev.preventDefault();
      history.replaceState({ y: scrollY }, ''); history.pushState({}, '', go.getAttribute('href').replace('#events', ''));
      fromUrl(); draw(); root.scrollIntoView({ behavior: 'instant' });
      return;
    }
    const b = ev.target.closest('button'); if (!b) return; const d = b.dataset;
    if (d.periodBtn) { s.period = !s.date && s.period === d.periodBtn ? 'all' : d.periodBtn; s.date = ''; region = ''; }
    else if (d.date) { s.date = s.date === d.date ? '' : d.date; s.period = 'all'; region = ''; }
    else if (d.category) s.category = d.category;
    else if (d.quick) { s.quick = s.quick === d.quick ? '' : d.quick; region = ''; }
    else if ('favs' in d) { s.favOnly = !s.favOnly; region = ''; }
    else if ('mapToggle' in d) { map = !map; region = ''; }
    else if ('names' in d) names = !names;
    else if ('region' in d) region = d.region === region ? '' : d.region;
    else if ('reset' in d) { s = initialState(page); map = showAll = false; region = ''; query.value = ''; area.value = 'Все районы'; sort.value = 'date'; }
    else return;
    update();
  });
  query.addEventListener('input', () => { s.query = query.value; update(); });
  area.addEventListener('change', () => { s.area = area.value; region = ''; update(); });
  sort.addEventListener('change', () => { s.sort = sort.value; update(); });
  addEventListener('popstate', e => { fromUrl(); draw(); if (e.state?.y != null) requestAnimationFrame(() => scrollTo({ top: e.state.y, behavior: 'instant' })); });
  fromUrl();
  if (location.hash === '#events' && location.search) requestAnimationFrame(() => root.scrollIntoView({ behavior: 'instant' }));
  draw();
}
