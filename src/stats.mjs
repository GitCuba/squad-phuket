// «Посещения» для владельца: /friends#stats. Английского текста нет, страницу видит только он.
import { esc } from './lib.mjs';
const num = n => n.toLocaleString('ru-RU'), form = (n, a, b, c) => { const d = n % 10, h = n % 100; return d === 1 && h !== 11 ? a : d > 1 && d < 5 && (h < 12 || h > 14) ? b : c; };
const people = n => `${num(n)} ${form(n, 'человек', 'человека', 'человек')}`, views = n => `${num(n)} ${form(n, 'просмотр', 'просмотра', 'просмотров')}`;
const date = (d, o = { day: 'numeric', month: 'short' }) => new Intl.DateTimeFormat('ru-RU', { ...o, timeZone: 'UTC' }).format(new Date(d + 'T00:00:00Z'));
const shift = (d, n) => new Date(Date.parse(d + 'T00:00:00Z') + n * 864e5).toISOString().slice(0, 10);
const FROM = { direct: 'Напрямую или из приложения', telegram: 'Telegram', google: 'Google', yandex: 'Яндекс', instagram: 'Instagram', facebook: 'Facebook', vk: 'ВКонтакте', 'chatgpt.com': 'ChatGPT', 'com.openai.chatgpt': 'ChatGPT, приложение', 'claude.ai': 'Claude', 'perplexity.ai': 'Perplexity', 'copilot.microsoft.com': 'Copilot', 'bing.com': 'Bing', 'duckduckgo.com': 'DuckDuckGo', 'search.brave.com': 'Brave', chat: 'Ссылка из анонса в чате', 'squad-phuket.iridescentpony3.chatgpt.site': 'Карта «Кто рядом»' };
const PAGES = { '/': 'Главная', '/today': 'Сегодня', '/weekend': 'Выходные', '/top-10': 'Топ-10', '/guide': 'Гид', '/new-year': 'Новый год', '/friends': 'Карточки «Найди компанию»', '/nearby': 'Карта и приглашение в чат', '/404': 'Страница не найдена', '/yuuhi': 'Столик в YUUHI', '/community': 'Сообщество', '/concerts': 'Концерты', '/parties': 'Вечеринки', '/free': 'Бесплатно', '/kids': 'С детьми', '/russian': 'На русском' };
const MONTH = { january: 'январь', february: 'февраль', march: 'март', april: 'апрель', may: 'май', june: 'июнь', july: 'июль', august: 'август', september: 'сентябрь', october: 'октябрь', november: 'ноябрь', december: 'декабрь' };
const monthly = k => { const m = /^\/([a-z]+)-(\d{4})$/.exec(k); return m && MONTH[m[1]] ? `Афиша на ${MONTH[m[1]]} ${m[2]}` : ''; };

const rows = (list, name) => { const max = Math.max(...list.map(x => x.n)); return `<ul class="st-rows">${list.map(x => `<li><span>${esc(name(x.key))}</span><b>${num(x.n)}</b><i style="width:${Math.max(1, x.n / max * 100).toFixed(1)}%"></i></li>`).join('')}</ul>`; };
export function statsPage(s, title) {
  const by = new Map(s.days.map(d => [d.day, d])), at = d => by.get(d) || { day: d, people: 0, views: 0 }, now = at(s.today);
  const first = s.days[0]?.day || s.today, days = []; for (let d = first; d <= s.today; d = shift(d, 1)) days.push(at(d));
  const week = days.slice(-7), sum = (l, k) => l.reduce((a, d) => a + d[k], 0), chart = days.slice(-14), max = Math.max(1, ...chart.map(d => d.people)), peak = chart.find(d => d.people === max);
  const tile = (name, d, note = '') => `<div><dt>${name}</dt><dd>${num(d.people)}<small>${views(d.views)}${note}</small></dd></div>`;
  const all = sum(week, 'people'), other = [['en', 'английский'], ['de', 'немецкий'], ['zh', 'китайский']].map(([k, n]) => [n, s.langs.find(x => x.key === k)?.n || 0]).filter(x => x[1]);
  return `<section class="st"><h2>Посещения</h2><dl class="st-tiles">${tile('Сегодня', now)}${days.length > 1 ? tile('Вчера', at(shift(s.today, -1))) + tile(days.length < 7 ? `За ${days.length} ${form(days.length, 'день', 'дня', 'дней')}` : 'За 7 дней', { people: all, views: sum(week, 'views') }) : ''}</dl>
${days.length > 1 ? `<h3>Люди по дням</h3><ul class="st-days" style="--n:${chart.length}">${chart.map(d => `<li tabindex="0" data-tip="${date(d.day)}: ${people(d.people)}, ${views(d.views)}" aria-label="${date(d.day, { day: 'numeric', month: 'long' })}: ${people(d.people)}, ${views(d.views)}"><b>${d === peak || d.day === s.today ? num(d.people) : ''}</b><i style="height:${(d.people / max * 120).toFixed(1)}px"></i><small>${date(d.day, { day: 'numeric' })}</small></li>`).join('')}</ul>
<details><summary>Таблица по дням</summary><table><tr><th>День</th><th>Люди</th><th>Просмотры</th></tr>${[...days].reverse().map(d => `<tr><td>${date(d.day, { weekday: 'short', day: 'numeric', month: 'long' })}</td><td>${num(d.people)}</td><td>${num(d.views)}</td></tr>`).join('')}</table></details>` : `<p>Счёт идёт с ${date(first, { day: 'numeric', month: 'long' })}. График по дням появится завтра.</p>`}
${s.from.length ? `<h3>Откуда пришли, людей за неделю</h3>${rows(s.from, k => FROM[k] || (k.includes('.') ? k : `Ссылка с меткой «${k}»`))}` : ''}
${s.pages.length ? `<h3>Что смотрят, просмотров за неделю</h3>${rows(s.pages, k => PAGES[k] || monthly(k) || title(k.replace('/events/', '')))}` : ''}
<h3>Карточки «Найди компанию»</h3><p>Анкет: ${num(s.cards.n)}, с отмеченными событиями: ${num(s.cards.plans)}.${other.length ? ` Другие языки за неделю: ${other.map(([n, x]) => `${n} ${people(x)}`).join(', ')}.` : ''}</p>
<p class="st-note">Счёт примерный. Один человек с телефона и с компьютера считается дважды, а каждый новый день считается заново. Это устройство в счёт не идёт. Чтобы увидеть, сколько людей привёл анонс, добавь к ссылке метку: squadphuket.com/?from=chat</p></section>`;
}
