// Язык страницы. Разметку пишем по-русски: tr('Сегодня'). Переводы интерфейса лежат в src/en.mjs, de.mjs, zh.mjs, тексты событий в data/en.json, de.json, zh.json.
// Чтобы добавить язык: строка в LANGS, WEEK и PLURAL, словарь src/xx.mjs, тексты data/xx.json, src/guide.xx.html, src/partners.xx.html и MONTH_TEXT в collections.mjs.
export const LANGS = {
  ru: { name: 'Русский', locale: 'ru-RU', og: 'ru_RU' }, en: { name: 'English', locale: 'en-GB', og: 'en_US', num: 'en-US' },
  de: { name: 'Deutsch', locale: 'de-DE', og: 'de_DE' }, zh: { name: '中文', locale: 'zh-CN', og: 'zh_CN' },
};
// Сборка кладёт сюда все словари. В браузере есть только словарь своей страницы, его приносит /js/dict-xx.js.
export const dicts = {};
const html = globalThis.document?.documentElement.lang;
export let lang = LANGS[html] ? html : 'ru';
if (globalThis.DICT) dicts[lang] = globalThis.DICT;
export const setLang = l => { lang = l; };
export const prefix = (l = lang) => l === 'ru' ? '' : '/' + l;
export const missed = new Set();
// Нет перевода на немецкий или китайский: показываем английский, нет и его: русский.
export const tr = s => { if (lang === 'ru' || !s) return s; const x = dicts[lang]?.[s]; if (!x) missed.add(lang + ': ' + s); return x || dicts.en?.[s] || s; };
// Пара для длинных текстов: русский и английский рядом, остальные языки ищем в словаре по английскому.
export const t = (ru, en) => { if (lang === 'ru') return ru; if (lang === 'en') return en; const x = dicts[lang]?.[en]; if (!x) missed.add(lang + ': ' + en); return x || en; };
export const locale = () => LANGS[lang].locale;
const form = (n, one, few, many) => n % 100 >= 11 && n % 100 <= 14 ? many : n % 10 === 1 ? one : n % 10 >= 2 && n % 10 <= 4 ? few : many;
const PLURAL = { de: { event: ['Event', 'Events'], day: ['Tag', 'Tage'], option: ['Angebot', 'Angebote'] }, zh: { event: ['场活动'], day: ['天'], option: ['个选择'] } };
// word(3, 'день', 'дня', 'дней', 'day'): слово к числу.
export const word = (n, one, few, many, eng) => { if (lang === 'ru') return form(n, one, few, many); const p = PLURAL[lang]?.[eng]; return p ? p[n === 1 ? 0 : 1] || p[0] : eng + (n === 1 ? '' : 's'); };
export const money = n => lang === 'ru' ? n.toLocaleString('ru-RU').replace(/\s/g, '\u00a0') + '\u00a0฿' : '฿' + n.toLocaleString(lang === 'de' ? 'de-DE' : 'en-US');
// Дни недели словами. one и many: «каждое воскресенье», «по средам и субботам».
const EN = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'], DE = ['Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag'], ZH = ['日', '一', '二', '三', '四', '五', '六'];
const RU_ONE = ['каждое воскресенье', 'каждый понедельник', 'каждый вторник', 'каждую среду', 'каждый четверг', 'каждую пятницу', 'каждую субботу'];
const RU_MANY = ['воскресеньям', 'понедельникам', 'вторникам', 'средам', 'четвергам', 'пятницам', 'субботам'], RU_NOT = ['воскресенья', 'понедельника', 'вторника', 'среды', 'четверга', 'пятницы', 'субботы'];
const and = (l, w) => l.length < 2 ? l.join('') : l.slice(0, -1).join(', ') + w + l.at(-1);
const WEEK = {
  ru: { all: 'каждый день', but: x => 'каждый день, кроме ' + RU_NOT[x], work: 'по будням', end: 'по выходным', one: x => RU_ONE[x], many: d => 'по ' + and(d.map(x => RU_MANY[x]), ' и ') },
  en: { all: 'every day', but: x => 'every day except ' + EN[x], work: 'on weekdays', end: 'every weekend', one: x => 'every ' + EN[x], many: d => 'every ' + and(d.map(x => EN[x]), ' and ') },
  de: { all: 'täglich', but: x => 'täglich außer ' + DE[x], work: 'montags bis freitags', end: 'jedes Wochenende', one: x => 'jeden ' + DE[x], many: d => and(d.map(x => DE[x].toLowerCase() + 's'), ' und ') },
  zh: { all: '每天', but: x => `每天（周${ZH[x]}除外）`, work: '周一至周五', end: '每周末', one: x => '每周' + ZH[x], many: d => '每周' + d.map(x => ZH[x]).join('、') },
};
export const week = () => WEEK[lang];
// Событие на языке страницы. Цену и время разбираем всегда по русскому тексту, он остаётся в orig.
export const inLang = e => lang === 'ru' ? e : { ...e, ...(e[lang] || e.en), orig: e };
export const orig = e => e.orig || e;
