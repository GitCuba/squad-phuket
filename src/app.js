import { select, groups, dateStrip, plural, todayPhuket, longDate, initialState } from './lib.mjs';
import { AREAS, normArea, mapHtml } from './map.mjs';

const root = document.querySelector('#events');
for (const el of document.querySelectorAll('[data-until]')) if (Date.now() > Date.parse(el.dataset.until)) el.remove();
const dateEl = document.querySelector('[data-today]');
if (dateEl) dateEl.textContent = longDate(todayPhuket());
if (root) init();

async function init() {
  const base = root.dataset.base, today = todayPhuket();
  const hotIds = [...document.querySelectorAll('.hot-event[data-id]')].map(x => x.dataset.id);
  let events;
  try { events = (await (await fetch(base + '/api/events.json')).json()).events; } catch { return; }
  let favs = [];
  try { const f = JSON.parse(localStorage.getItem('squad-favorites') || '[]'); if (Array.isArray(f)) favs = f.filter(x => typeof x === 'string'); } catch {}
  let s = initialState(root.dataset.period), view = 'list', region = '', names = false;
  const $ = q => root.querySelector(q), all = q => root.querySelectorAll(q);
  const mark = (q, on, cls) => all(q).forEach(b => { const v = on(b); b.classList.toggle(cls, v); b.setAttribute('aria-pressed', v); });

  function draw() {
    const found = select(events, s, today, favs), counts = {};
    for (const e of found) { const a = normArea(e.area); if (a) counts[a] = (counts[a] || 0) + 1; }
    const list = region ? found.filter(e => normArea(e.area) === region) : found;
    mark('[data-period-btn]', b => b.dataset.periodBtn === s.period, 'active');
    mark('[data-category]', b => b.dataset.category === s.category, 'chosen');
    mark('[data-quick]', b => b.dataset.quick === s.quick, 'chosen');
    mark('[data-view]', b => b.dataset.view === view, 'selected');
    mark('[data-favs]', () => s.favOnly, 'chosen');
    $('[data-favs]').textContent = '♡ Избранное ' + (favs.length || '');
    const strip = $('.date-strip'), x = strip.scrollLeft;
    strip.innerHTML = dateStrip(today, s.date); strip.scrollLeft = x;
    $('[data-map]').innerHTML = view === 'map' ? mapHtml(counts, region, names) : '';
    $('.results-count').textContent = `${list.length} ${plural(list.length)} · время Пхукета`;
    $('[data-list]').innerHTML = groups(list, today, base, favs, hotIds);
  }
  root.addEventListener('click', ev => {
    const b = ev.target.closest('button'); if (!b) return; const d = b.dataset;
    if (d.fav) { favs = favs.includes(d.fav) ? favs.filter(i => i !== d.fav) : [...favs, d.fav]; try { localStorage.setItem('squad-favorites', JSON.stringify(favs)); } catch {} }
    else if (d.periodBtn) { s.period = d.periodBtn; s.date = ''; region = ''; }
    else if (d.date) { s.date = s.date === d.date ? '' : d.date; s.period = 'all'; region = ''; }
    else if (d.category) s.category = d.category;
    else if (d.quick) { s.quick = s.quick === d.quick ? '' : d.quick; region = ''; }
    else if ('favs' in d) { s.favOnly = !s.favOnly; region = ''; }
    else if (d.view) { view = d.view; if (view === 'list') region = ''; }
    else if ('names' in d) names = !names;
    else if ('region' in d) region = d.region === region ? '' : d.region;
    else if ('reset' in d) { s = initialState('all'); region = ''; $('input').value = ''; $('select').value = 'Все районы'; }
    else return;
    draw();
  });
  $('input').addEventListener('input', e => { s.query = e.target.value; draw(); });
  $('select').addEventListener('change', e => { s.area = e.target.value; region = ''; draw(); });
  s.query = $('input').value; s.area = $('select').value;
  draw();
}
