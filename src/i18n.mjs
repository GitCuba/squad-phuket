// Язык страницы. Разметку пишем по-русски: tr('Сегодня'). Английский лежит в src/en.mjs, тексты событий в data/en.json.
import en from './en.mjs';

export let lang = globalThis.document?.documentElement.lang === 'en' ? 'en' : 'ru';
export const setLang = l => { lang = l; };
export const missed = new Set();
export const tr = s => { if (lang === 'ru' || !s) return s; if (!en[s]) missed.add(s); return en[s] || s; };
export const locale = () => lang === 'en' ? 'en-GB' : 'ru-RU';
const form = (n, one, few, many) => n % 100 >= 11 && n % 100 <= 14 ? many : n % 10 === 1 ? one : n % 10 >= 2 && n % 10 <= 4 ? few : many;
// word(3, 'день', 'дня', 'дней', 'day'): слово к числу.
export const word = (n, one, few, many, eng) => lang === 'en' ? eng + (n === 1 ? '' : 's') : form(n, one, few, many);
export const money = n => lang === 'en' ? '฿' + n.toLocaleString('en-US') : n.toLocaleString('ru-RU').replace(/\s/g, '\u00a0') + '\u00a0฿';
// Событие на языке страницы. Цену и время разбираем всегда по русскому тексту, он остаётся в orig.
export const inLang = e => lang === 'en' ? { ...e, ...e.en, orig: e } : e;
export const orig = e => e.orig || e;
