// Страница /yuuhi и блок на главной: столики Squad в YUUHI Beach Club. Запись идёт через Telegram-бота, настройки в data/yuuhi.json.
import { esc } from './lib.mjs';
import { lang, tr } from './i18n.mjs';

const ext = 'target="_blank" rel="noreferrer"';
const ticket = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round" aria-hidden="true"><path d="M3 7h18v3.2a2 2 0 0 0 0 3.6V17H3v-3.2a2 2 0 0 0 0-3.6Z"/><path d="M14.5 7v2m0 2v2m0 2v2" stroke-linecap="round"/></svg>';
// Yuuhi по-японски «закатное солнце»: диск садится в море, на воде дорожка.
const sun = id => `<svg class="yu-sun" viewBox="0 0 520 420" aria-hidden="true"><defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#ffd48a"/><stop offset=".55" stop-color="#ff7a45"/><stop offset="1" stop-color="#e23f4e"/></linearGradient><clipPath id="${id}c"><path d="M0 0h520v268H0z"/></clipPath></defs><circle cx="300" cy="220" r="156" fill="url(#${id})" clip-path="url(#${id}c)"/><g stroke="#ff8a55" stroke-width="7" stroke-linecap="round">${[[154, 292], [122, 314], [140, 336], [84, 358], [58, 380], [30, 402]].map(([w, y], i) => `<path style="animation-delay:${i * -.7}s" d="M${300 - w} ${y}h${w * 2}"/>`).join('')}</g></svg>`;

export const yuuhiPromo = () => `<a class="yu-promo" href="/yuuhi">${sun('yp')}<div><strong>${tr('Столик в YUUHI')}</strong><p>${tr('Собираем компанию на пляже Банг Тао. Приходи с друзьями или в одиночку.')}</p><span class="button orange">${ticket} ${tr('Записаться')}</span></div></a>`;

export function yuuhiPage({ bot, api, map, instagram }) {
  const url = `https://t.me/${bot}?start=site`, facts = [
    ['Вход', 'с 21:00 до 00:00–01:00'], ['Запись', 'до 19:00 в день столика'], ['Где', `<a href="${esc(map)}" ${ext}>${tr('пляж Банг Тао')}</a>`, 1], ['Кому писать', `<a href="https://t.me/squad_phuket" ${ext}>@squad_phuket</a>`, 1]];
  const steps = [['Открой бота', 'Выбери столик и нажми «Записаться».'], ['Пришли имя и фамилию', 'И ты сразу в списке. Если мест нет, бот поставит в очередь и напишет, когда место освободится.'], ['Позови друзей', 'Кнопка «Пригласить друга» даст ссылку, по ней друзья запишутся сами.'], ['Приходи', 'На месте нажми «Я пришёл»: тебя встретят и проводят за столик.']];
  return `<main class="wrap subpage yu"><section class="yu-hero">${sun('yh')}<div><p class="overline">YUUHI Beach Club × Squad</p><h1>${tr('Твоё место<br>за столиком')}<span>.</span></h1><p class="lead">${tr('Собираем компанию в пляжном клубе YUUHI. Приходи с друзьями или в одиночку: за одним столиком быстро знакомятся.')}</p><div class="actions"><a class="button orange" href="${url}" ${ext}>${ticket} ${tr('Записаться за столик')}</a><a class="button glass" href="${esc(map)}" ${ext}>${tr('Как добраться')}</a></div>${lang !== 'ru' ? `<small>${tr('Бот отвечает по-русски')}</small>` : ''}</div></section>
<section class="yu-tables" aria-labelledby="yu-next"><h2 id="yu-next">${tr('Ближайшие столики')}</h2><div data-tables="${esc(api)}" data-bot="${esc(bot)}" aria-live="polite"><p>${tr('Открытые столики показывает бот')} <a href="${url}" ${ext}>@${esc(bot)}</a>.</p></div></section>
<dl class="yu-facts">${facts.map(([k, v, raw]) => `<div><dt>${tr(k)}</dt><dd>${raw ? v : tr(v)}</dd></div>`).join('')}</dl>
<div class="yu-more"><section><h2>${tr('Как записаться')}</h2><ol class="yu-steps">${steps.map(([a, b]) => `<li><strong>${tr(a)}</strong><p>${tr(b)}</p></li>`).join('')}</ol></section>
<section class="yu-club"><h2>${tr('Что за место')}</h2><p>${tr('YUUHI Beach Club & Karaoke стоит прямо на песке Банг Тао. Днём здесь лежаки и ресторан у моря, вечером коктейли, диджеи, огненное шоу и караоке.')}</p><p>${tr('Меню, часы работы и афиша клуба')}: <a href="${esc(instagram)}" ${ext}>Instagram YUUHI</a></p></section></div></main>`;
}
