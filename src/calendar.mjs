// Кнопки «Позвать друзей» и «В календарь» на странице события.
import { addDays, daysBetween, longDate, range } from './lib.mjs';
import { lang, tr, orig } from './i18n.mjs';

const link = e => `https://squadphuket.com${lang === 'en' ? '/en' : ''}/events/${e.id}`, last = e => e.endDate || e.date;
const stamp = (day, min) => new Date(Date.parse(day + 'T00:00:00+07:00') + min * 6e4).toISOString().replace(/[-:]|\.\d+/g, '');
// Когда поставить событие в календарь: { from, to } в UTC или { day, till } на весь день, till не входит.
export function slot(ev) {
  const e = orig(ev);
  const n = daysBetween(e.date, last(e)), m = /^(?:с\s+)?(\d{1,2}):(\d{2})(?:\s*[–-]\s*(\d{1,2}):(\d{2}))?/i.exec(e.time);
  if (n > 4) return { day: last(e), till: addDays(last(e), 1), final: true };
  if (m) {
    const a = m[1] * 60 + +m[2]; let b = m[3] ? m[3] * 60 + +m[4] : a + 180;
    if (b <= a) b += 1440;
    // Две даты бывают у одной ночи: 21:00–03:00. Два настоящих дня ставим целиком, часы видны в описании.
    const night = n === 1 && !/ежедневно|оба/i.test(e.time) && (m[3] ? b >= 1440 : a >= 17 * 60);
    if (!n || night) return { from: stamp(e.date, a), to: stamp(e.date, b) };
  }
  return { day: e.date, till: addDays(last(e), 1) };
}
const about = e => ({ title: (slot(e).final ? tr('Последний день') + ': ' : '') + e.title, place: `${e.venue}, Phuket`, text: `${tr('Время')}: ${e.time}\n${tr('Цена')}: ${e.price}\n${link(e)}` });
const plain = d => d.replaceAll('-', '');
export function googleUrl(e) {
  const s = slot(e), a = about(e);
  return 'https://calendar.google.com/calendar/render?' + new URLSearchParams({ action: 'TEMPLATE', text: a.title, dates: s.from ? `${s.from}/${s.to}` : `${plain(s.day)}/${plain(s.till)}`, details: a.text, location: a.place, ctz: 'Asia/Bangkok' });
}
// Файл .ics понимают календари iPhone, Mac и Outlook. Строка не длиннее 75 байт, перенос начинается с пробела.
const fold = s => { const out = []; let cur = '', size = 0; for (const c of s) { const n = Buffer.byteLength(c); if (size + n > 74) { out.push(cur); cur = ' '; size = 1; } cur += c; size += n; } return [...out, cur].join('\r\n'); };
const safe = s => s.replace(/[\\;,]/g, '\\$&').replace(/\r?\n/g, '\\n');
export function ics(e) {
  const s = slot(e), a = about(e);
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Squad Phuket//RU', 'METHOD:PUBLISH', 'BEGIN:VEVENT', `UID:${e.id}${e.days ? '-' + e.date : ''}@squadphuket.com`, `DTSTAMP:${new Date(e.verifiedAt).toISOString().replace(/[-:]|\.\d+/g, '')}`,
    ...(s.from ? [`DTSTART:${s.from}`, `DTEND:${s.to}`] : [`DTSTART;VALUE=DATE:${plain(s.day)}`, `DTEND;VALUE=DATE:${plain(s.till)}`]),
    `SUMMARY:${safe(a.title)}`, `LOCATION:${safe(a.place)}`, `DESCRIPTION:${safe(a.text)}`, `URL:${link(e)}`,
    'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${safe(a.title)}`, `TRIGGER:${s.from ? '-PT3H' : '-PT6H'}`, 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR', ''].map(fold).join('\r\n');
}
export const inviteUrl = e => 'https://t.me/share/url?' + new URLSearchParams({ url: link(e), text: `${tr('Иду сюда, кто со мной?')}\n${e.title}\n${daysBetween(e.date, last(e)) > 1 ? range(e) : longDate(e.date)}, ${e.venue.split(',')[0]}` }).toString().replaceAll('+', '%20');
