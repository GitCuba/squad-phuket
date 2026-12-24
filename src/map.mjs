// Карта районов: центры районов приблизительные.
import { tr } from './i18n.mjs';

export const AREAS = [['Май Кхао',8.153,98.305],['Най Янг',8.091,98.298],['Най Тон',8.054,98.278],['Лаян',8.028,98.289],['Банг Тао',7.996,98.3],['Чернгталай',7.993,98.326],['Камала',7.95,98.28],['Патонг',7.899,98.298],['Кату',7.914,98.346],['Карон',7.843,98.294],['Ката',7.819,98.299],['Най Харн',7.775,98.307],['Раваи',7.784,98.327],['Чалонг',7.832,98.343],['Панва',7.811,98.401],['Вичит',7.858,98.366],['Пхукет-таун',7.883,98.391],['Ратсада',7.918,98.407],['Ко Кео',7.956,98.39],['Срисунтхон',7.993,98.364],['Таланг',8.033,98.35],['Теп Красаттри',8.058,98.359]];
const ALIAS = {Бангтао:'Банг Тао',"Ката Ной":'Ката',"Ката / Карон":'Ката',"Мыс Панва":'Панва',Найтон:'Най Тон',"Най-Харн":'Най Харн',"Пхукет-таун, Старый город":'Пхукет-таун',"Раваи / Най Харн":'Раваи',"Сапхан Хин":'Пхукет-таун',Сисунтхон:'Срисунтхон'};
export const normArea = a => { const n = ALIAS[a] || a; return AREAS.some(x => x[0] === n) ? n : ''; };
const Z = 11, N = 2 ** Z, T = 256, W = 610, H = 780;
const px = (lat, lon) => { const r = lat * Math.PI / 180; return [(lon + 180) / 360 * N * T, (1 - Math.asinh(Math.tan(r)) / Math.PI) / 2 * N * T]; };
const c = px(7.966, 98.347), X0 = c[0] - W / 2, Y0 = c[1] - H / 2;
export function mapHtml(counts, sel, names) {
  let tiles = '';
  for (let y = Math.floor(Y0 / T); y <= Math.floor((Y0 + H) / T); y++) for (let x = Math.floor(X0 / T); x <= Math.floor((X0 + W) / T); x++)
    tiles += `<img src="https://tile.openstreetmap.org/${Z}/${x}/${y}.png" alt="" loading="lazy" referrerpolicy="strict-origin-when-cross-origin" style="position:absolute;left:${(x * T - X0) / W * 100}%;top:${(y * T - Y0) / H * 100}%;width:${T / W * 100}%;height:${T / H * 100}%">`;
  const pins = AREAS.filter(a => counts[a[0]] || names).map(([n, lat, lon]) => { const [x, y] = px(lat, lon), k = counts[n] || 0;
    return `<button class="map-pin${n === sel ? ' selected' : ''}${k ? '' : ' no-count'}" data-region="${n}" style="left:${(x - X0) / W * 100}%;top:${(y - Y0) / H * 100}%" title="${tr(n)}: ${k}" aria-label="${tr(n)}: ${k}" aria-pressed="${n === sel}">${k || '·'}${names || n === sel ? `<span>${tr(n)}</span>` : ''}</button>`; }).join('');
  const chips = AREAS.filter(a => counts[a[0]] || a[0] === sel).map(([n]) => `<button class="chip${n === sel ? ' chosen' : ''}" data-region="${n}">${tr(n)} · ${counts[n] || 0}</button>`).join('');
  return `<div class="island-map-panel"><div class="map-heading"><strong>${tr('События по районам')}</strong><button class="chip" data-names>${tr(names ? 'Скрыть названия' : 'Названия районов')}</button></div><div class="island-map" aria-label="${tr('События по районам')}">${tiles}${pins}<a class="map-credit" href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">© OpenStreetMap contributors</a></div><div class="map-area-list"><button class="chip${sel ? '' : ' chosen'}" data-region="">${tr('Все районы')}</button>${chips}</div><p class="map-note">${tr('Метки показывают приблизительные центры районов, не точные адреса. Выбирай район на карте или в списке.')}</p></div>`;
}
