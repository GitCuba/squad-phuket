// Открытые столики для /yuuhi. Если бот не ответил, на странице остаётся ссылка на него.
import { esc } from './lib.mjs';
import { tr, locale } from './i18n.mjs';

const box = document.querySelector('[data-tables]'), bot = box.dataset.bot;
const part = (day, o) => new Intl.DateTimeFormat(locale(), { ...o, timeZone: 'UTC' }).format(new Date(day + 'T00:00:00Z'));
const row = t => { const [d, m] = [part(t.day, { day: 'numeric' }), part(t.day, { day: 'numeric', month: 'long' }).replace(/[\d\s]+/g, '')], info = [t.time && `${tr('Встречаемся в')} ${t.time}`, t.price].filter(Boolean);
  return `<li><div class="yu-day"><b>${d}</b><span>${m}<br>${part(t.day, { weekday: 'long' })}</span></div><div class="yu-what"><strong>${esc(t.title)}</strong>${info.length ? `<p>${esc(info.join(' · '))}</p>` : ''}${t.note ? `<p>${esc(t.note)}</p>` : ''}${t.full ? `<p class="yu-full">${tr('Мест нет, можно встать в лист ожидания')}</p>` : ''}</div><a class="button orange" href="https://t.me/${esc(bot)}?start=j_${esc(t.id)}" target="_blank" rel="noreferrer">${tr(t.full ? 'Встать в очередь' : 'Записаться')}</a></li>`; };
try {
  const r = await fetch(box.dataset.tables, { signal: AbortSignal.timeout(8000) }); if (!r.ok) throw 0;
  const { tables } = await r.json();
  box.innerHTML = tables.length ? `<ul>${tables.map(row).join('')}</ul>` : `<p>${tr('Сейчас запись закрыта. Открой бота и сохрани его: там появится следующий столик.')} <a href="https://t.me/${esc(bot)}?start=site" target="_blank" rel="noreferrer">@${esc(bot)}</a></p>`;
} catch {}
