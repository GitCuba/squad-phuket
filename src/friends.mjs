// Страница «Найди компанию»: разметка-заготовка и список событий для карточек. Всё остальное рисует src/friends.js.
import { esc, when, priceShort, SLUG } from './lib.mjs';
import { tr, orig } from './i18n.mjs';

const FIRST = ['Фестивали', 'Вечеринки', 'Live music', 'Кино и культура'];
// Порядок в колоде: топ-10, потом концерты, вечеринки и фестивали по датам, потом остальное.
export function deck(list, top, today) {
  const rank = e => top.includes(e.id) ? top.indexOf(e.id) : (FIRST.includes(e.category) ? 100 : 200) + (e.days ? 150 : 0);
  return [...list].sort((a, b) => rank(a) - rank(b) || a.date.localeCompare(b.date)).map(e => ({ id: e.id, title: e.title, date: e.date, day: e.endDate || e.date, time: (orig(e).time.match(/\d{1,2}:\d{2}/) || [''])[0],
    venue: e.venue.split(',')[0], cat: tr(e.category), slug: SLUG[e.category], price: priceShort(orig(e).price), ...(e.imageUrl && { img: e.imageUrl }), ...(e.blur && { blur: e.blur }) }));
}
export const friendsPage = ({ api, data, tg }) => `<main class="wrap fr" data-api="${esc(api)}" data-events="${esc(data)}" data-tg="${esc(tg)}"><div class="fr-head"><h1>${tr('Найди компанию')}<span>.</span></h1><p>${tr('Выбирай, куда хочешь пойти, и смотри, кто собирается туда же.')}</p></div><nav class="fr-tabs" data-tabs aria-label="${tr('Разделы')}"></nav><div data-view><p class="fr-wait">${tr('Собираем карточки…')}</p></div><noscript><p>${tr('Карточкам нужен JavaScript. Компанию можно найти и в чате:')} <a href="${esc(tg)}">Telegram</a></p></noscript></main>
<dialog class="fr-dialog" data-dialog></dialog><p class="fr-toast" data-toast role="status" hidden></p>`;
