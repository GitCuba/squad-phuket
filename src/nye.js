// Фильтры страницы «Новый год на Пхукете». Живут в адресе: выборкой можно поделиться.
import { word } from './i18n.mjs';

const root = document.querySelector('[data-nye-list]'), $ = q => root.querySelector(q), all = q => [...root.querySelectorAll(q)];
const grid = $('.ev-grid'), cards = all('[data-nye]').map((el, i) => ({ el, i, sums: Object.fromEntries(el.dataset.nye.split(' ').map(x => x.split(':'))), ...el.dataset }));
const area = $('[data-nye-area]'), sort = $('[data-nye-sort]'), empty = { f: '', b: '', a: '', kids: '', ru: '', sort: '' };
let s;
function fromUrl() {
  const p = new URLSearchParams(location.search); s = { ...empty };
  for (const k in s) s[k] = p.get(k) || '';
  if (!$(`[data-nye-f="${CSS.escape(s.f)}"]`)) s.f = '';
  if (!$(`[data-nye-b="${CSS.escape(s.b)}"]`)) s.b = '';
  if (![...area.options].some(o => o.value === s.a)) s.a = '';
  if (s.sort !== 'time') s.sort = '';
}
// Цены карточки в выбранном формате. Пустая строка: цена неизвестна.
const sums = c => (s.f ? [c.sums[s.f]] : Object.values(c.sums)).filter(x => x !== undefined && x !== '').map(Number);
const fits = n => s.b === '0' ? n === 0 : s.b === 'more' ? n > 10000 : n <= +s.b;
const time = c => c.time === '00:00' ? '24:00' : (c.time || '99').padStart(5, '0');
function draw() {
  const low = c => 'sold' in c ? 1e9 : Math.min(1e8, ...sums(c).filter(n => !s.b || fits(n)));
  let n = 0;
  for (const c of cards) {
    const on = (!s.f || s.f in c.sums) && (!s.b || !('sold' in c) && sums(c).some(fits)) && (!s.a || c.area === s.a) && (!s.kids || 'kids' in c) && (!s.ru || 'ru' in c);
    c.el.hidden = !on; n += on;
  }
  grid.append(...[...cards].sort((a, b) => s.sort ? time(a).localeCompare(time(b)) || a.i - b.i : low(a) - low(b) || a.i - b.i).map(c => c.el));
  for (const k of ['f', 'b']) all(`[data-nye-${k}]`).forEach(b => b.setAttribute('aria-pressed', b.getAttribute('data-nye-' + k) === s[k]));
  for (const k of ['kids', 'ru']) $(`[data-nye-${k}]`).setAttribute('aria-pressed', !!s[k]);
  area.value = s.a; sort.value = s.sort;
  $('.results-count').textContent = `${n} ${word(n, 'вариант', 'варианта', 'вариантов', 'option')}`;
  $('[data-nye-empty]').hidden = n > 0; $('.results-bar [data-nye-reset]').hidden = !['f', 'b', 'a', 'kids', 'ru'].some(k => s[k]);
}
function update(x) {
  Object.assign(s, x);
  const p = new URLSearchParams(Object.entries(s).filter(e => e[1]));
  history.replaceState(null, '', location.pathname + (p.size ? '?' + p : '')); draw();
}
root.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  for (const k of ['f', 'b']) if (b.hasAttribute('data-nye-' + k)) return update({ [k]: b.getAttribute('data-nye-' + k) });
  for (const k of ['kids', 'ru']) if (b.hasAttribute('data-nye-' + k)) return update({ [k]: s[k] ? '' : '1' });
  if (b.hasAttribute('data-nye-reset')) update({ ...empty, sort: s.sort });
});
area.addEventListener('change', () => update({ a: area.value }));
sort.addEventListener('change', () => update({ sort: sort.value }));
fromUrl(); draw();
// Выбранная кнопка может быть за краем экрана телефона.
all('.chips [aria-pressed=true]').forEach(b => { b.parentElement.scrollLeft = b.offsetLeft - 16; });
