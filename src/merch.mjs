// Страница /merch и баннер на главной: футболка Squad, карусель спереди и филворд на спине. Заказ идёт перепиской в Telegram.
// Всё меняется в data/merch.json: stock это остаток по размерам (ноль выключает размер), price показывается, когда заполнена.
import { esc } from './lib.mjs';
import { tr } from './i18n.mjs';

const ext = 'target="_blank" rel="noreferrer"';
// Ссылка открывает чат с уже набранным сообщением. Размер подставляет src/merch.js, без него человек допишет сам.
const text = () => `${tr('Привет! Хочу футболку Squad.')} ${tr('Размер')}: `;
const lines = () => `${tr('Два принта. Одно комьюнити.')}<br>${tr('Сделано для острова. Сделано для Squad.')}`;

export const merchPromo = () => `<a class="me-promo" href="/merch"><div><strong>Squad Phuket<br>Limited Drop 01</strong><p>${lines()}</p><span class="button orange">${tr('Смотреть футболку')}</span></div></a>`;

const photo = p => `<figure><button type="button" class="me-zoom" aria-pressed="false" aria-label="${tr('Увеличить принт')}: ${esc(tr(p.print))}"><img src="${esc(p.image)}" width="900" height="972" alt="${tr('Футболка Squad Phuket')}: ${esc(tr(p.side).toLowerCase())} ${esc(tr(p.print))}"></button><figcaption>${esc(tr(p.side))}</figcaption></figure>`;

export function merchPage({ telegram, price, stock, photos }, { plane, tg }) {
  const chat = `https://t.me/${esc(telegram)}?text=${encodeURIComponent(text())}`;
  return `<main class="me"><section class="me-hero"><img src="/images/merch.webp" width="1774" height="887" fetchpriority="high" alt="${tr('Белая футболка Squad Phuket: спереди карусель, на спине филворд')}"><div class="wrap"><h1>Limited<br>Drop 01</h1><div><p>${lines()}</p><a class="button orange" href="#order">${tr('Выбрать размер')}</a></div></div></section>
<div class="wrap"><div class="me-photos">${photos.map(photo).join('')}</div>
<section class="me-order" id="order"><div><h2>${tr('Футболка Squad')}</h2>${price ? `<strong>${esc(price)}</strong>` : ''}<p>${tr('Спереди карусель с танцующими силуэтами, на спине филворд. Найди в нём сквад, Пхукет, СНГ и коммьюнити.')}</p></div>
<div><fieldset class="me-sizes"><legend>${tr('Выбери размер')}</legend>${Object.entries(stock).map(([s, n]) => `<label><input type="radio" name="size" value="${esc(s)}"${n ? '' : ' disabled'}><span><b>${esc(s)}</b>${n ? `${tr('осталось')} ${+n}` : tr('нет')}</span></label>`).join('')}</fieldset>
<a class="button orange" data-order="${esc(text())}" href="${chat}" ${ext}>${plane} ${tr('Заказать в Telegram')}</a>
<p class="me-note">${tr(price ? 'Как забрать, подскажем в переписке.' : 'Цену и как забрать, подскажем в переписке.')} ${tr('Пиши на')} <a href="${chat}" ${ext}>@${esc(telegram)}</a>.</p></div></section>
<section class="me-own"><h2>${tr('Увидел такую же футболку в толпе? Подходи, это свои.')}</h2><a class="button glass" href="${esc(tg)}" ${ext}>${plane} ${tr('Вступить в чат')}</a></section></div></main>`;
}
