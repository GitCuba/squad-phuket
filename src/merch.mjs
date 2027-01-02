// Страница /merch и баннер на главной: футболки Squad. Заказ идёт перепиской в Telegram, товары и контакт лежат в data/merch.json.
// stock это остаток по размерам: в корне файла общий на обе футболки, внутри товара свой. Ноль выключает размер. price показывается, когда заполнена.
import { esc } from './lib.mjs';
import { lang, tr } from './i18n.mjs';

const ext = 'target="_blank" rel="noreferrer"';
const quote = name => lang === 'en' ? `“${tr(name)}”` : `«${tr(name)}»`;
// Ссылка открывает чат с уже набранным сообщением. Размер подставляет src/merch.js, без него человек допишет сам.
const text = name => `${tr('Привет! Хочу футболку Squad')} ${quote(name)}. ${tr('Размер')}: `;
const chat = (to, say) => `https://t.me/${to}?text=${encodeURIComponent(say)}`;
const lines = () => `${tr('Два принта. Одно комьюнити.')}<br>${tr('Сделано для острова. Сделано для Squad.')}`;

export const merchPromo = () => `<a class="me-promo" href="/merch"><div><strong>Squad Phuket<br>Limited Drop 01</strong><p>${lines()}</p><span class="button orange">${tr('Смотреть коллекцию')}</span></div></a>`;

const left = stock => stock ? `<p class="me-left">${tr('Осталось')}: ${Object.entries(stock).map(([s, n]) => `${esc(s)}&nbsp;<b>${+n}</b>`).join(' ')}</p>` : '';
const card = (x, { telegram, sizes, stock }, plane) => `<section class="me-item" id="${esc(x.id)}"><button type="button" class="me-zoom" aria-pressed="false" aria-label="${tr('Увеличить принт')} ${esc(quote(x.name))}"><img src="${esc(x.image)}" width="900" height="972" alt="${tr('Футболка')} ${esc(quote(x.name))}"></button>
<div class="me-about"><h2>${esc(tr(x.name))}</h2>${x.price ? `<strong>${esc(x.price)}</strong>` : ''}</div><p>${esc(tr(x.text))}</p>
<fieldset class="me-sizes"><legend>${tr('Размер')}</legend>${sizes.map(s => `<label><input type="radio" name="size-${esc(x.id)}" value="${esc(s)}"${(x.stock || stock)?.[s] === 0 ? ' disabled' : ''}><span>${esc(s)}</span></label>`).join('')}</fieldset>
${left(x.stock)}<a class="button orange" data-order="${esc(text(x.name))}" href="${esc(chat(telegram, text(x.name)))}" ${ext}>${plane} ${tr('Заказать в Telegram')}</a></section>`;

export function merchPage(data, { plane, tg }) {
  const { telegram, items, stock } = data;
  return `<main class="me"><section class="me-hero"><img src="/images/merch.webp" width="1774" height="887" fetchpriority="high" alt="${tr('Две белые футболки Squad Phuket: с красной каруселью и с филвордом')}"><div class="wrap"><h1>Limited<br>Drop 01</h1><div><p>${lines()}</p><a class="button orange" href="#collection">${tr('Смотреть коллекцию')}</a></div></div></section>
<div class="wrap" id="collection">${left(stock)}<div class="me-items">${items.map(x => card(x, data, plane)).join('')}</div>
<p class="me-note">${tr(items.every(x => x.price) ? 'Как забрать, подскажем в переписке.' : 'Цену и как забрать, подскажем в переписке.')} ${tr('Пиши на')} <a href="${esc(chat(telegram, tr('Привет! Хочу футболку Squad.')))}" ${ext}>@${esc(telegram)}</a>.</p>
<section class="me-own"><h2>${tr('Увидел такую же футболку в толпе? Подходи, это свои.')}</h2><a class="button glass" href="${esc(tg)}" ${ext}>${plane} ${tr('Вступить в чат')}</a></section></div></main>`;
}
