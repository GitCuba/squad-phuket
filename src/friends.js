// Карточки «Найди компанию»: события, люди, совпадения. Сервер лежит в server/, его адрес в data/friends.json.
import { esc, todayPhuket } from './lib.mjs';
import { lang, prefix, tr, locale, word } from './i18n.mjs';

const main = document.querySelector('.fr'), view = main.querySelector('[data-view]'), tabs = main.querySelector('[data-tabs]'), dialog = document.querySelector('[data-dialog]'), toastEl = document.querySelector('[data-toast]');
const API = main.dataset.api, TG = main.dataset.tg, root = prefix(), calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const today = todayPhuket(), all = await (await fetch(main.dataset.events)).json(), byId = new Map(all.map(e => [e.id, e]));
const fresh = e => e && e.day >= today;

// ——— Память браузера: планы, пропущенное и вход
const KEY = 'squad-friends';
let mem = { yes: [], no: [], token: '' };
try { mem = { ...mem, ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch {}
mem.yes = mem.yes.filter(id => fresh(byId.get(id))); mem.no = mem.no.filter(id => fresh(byId.get(id)));
const keep = () => { try { localStorage.setItem(KEY, JSON.stringify(mem)); } catch {} };

const day = (d, week = true) => new Intl.DateTimeFormat(locale(), { ...(week && { weekday: 'short' }), day: 'numeric', month: 'short', timeZone: 'UTC' }).format(new Date(d + 'T00:00:00Z'));
const when = e => e.date < today ? `${tr('Идёт до')} ${day(e.day)}` : day(e.date) + (e.time ? `, ${e.time}` : '');
const icon = { no: '<path d="m6 6 12 12M18 6 6 18"/>', back: '<path d="M4 9h10a5.5 5.5 0 0 1 0 11H9M4 9l4.5-4.5M4 9l4.5 4.5"/>', yes: '<path d="M12 20.3 4.6 13a4.7 4.7 0 0 1 6.6-6.7l.8.8.8-.8a4.7 4.7 0 0 1 6.6 6.7Z" fill="currentColor"/>', more: '<path d="M5 12h.01M12 12h.01M19 12h.01"/>' };
const svg = k => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icon[k]}</svg>`;
let toastTimer;
function toast(s) { toastEl.textContent = s; toastEl.hidden = false; clearTimeout(toastTimer); toastTimer = setTimeout(() => { toastEl.hidden = true; }, 3200); }
const share = e => 'https://t.me/share/url?' + new URLSearchParams({ url: `https://squadphuket.com${root}/events/${e.id}`, text: `${tr('Хочу сюда, кто со мной?')}\n${e.title}\n${when(e)}, ${e.venue}` }).toString().replaceAll('+', '%20');

// ——— Сервер
const TEXT = { agree: 'Отметь, что тебе есть 18 и ты согласен показать анкету.', name: 'Имя: от 2 до 30 букв.', age: 'Возраст: от 18 до 99.', about: 'О себе: до 200 знаков.', langs: 'Выбери хотя бы один язык.', photo: 'Это фото не подошло, попробуй другое.',
  contacts: 'Убери из анкеты ссылки, ники и телефоны. Контакт откроется сам, когда вы выберете друг друга.', nick: 'В Telegram нужно имя пользователя, иначе тебе не смогут написать. Добавь его в настройках Telegram и войди ещё раз.',
  gone: 'Этой анкеты уже нет.', limit: 'На сегодня хватит: 60 отметок в день. Продолжай завтра.', hidden: 'Твою анкету скрыли после жалоб. Мы её проверим.', banned: 'Доступ к карточкам закрыт.', login: 'Войди ещё раз.' };
const say = e => toast(tr(TEXT[e.message] || 'Не получилось. Проверь интернет и попробуй ещё раз.'));
async function api(method, path, body) {
  let r, d;
  try { r = await fetch(API + path, { method, headers: { ...(mem.token && { authorization: 'Bearer ' + mem.token }), ...(body && { 'content-type': 'application/json' }) }, ...(body && { body: JSON.stringify(body) }) }); d = await r.json(); } catch { throw new Error('offline'); }
  if (r.ok) return d;
  if (r.status === 401 && mem.token) { mem.token = ''; me = null; keep(); }
  throw new Error(d.error);
}
let me = null, people = [], met = [], filter = '', plansSaved = null;
const random = () => btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(32)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=/g, '');
async function login() {
  const v = random(), h = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(v));
  sessionStorage.setItem('squad-login', v);
  location.href = `${API}/auth/start?` + new URLSearchParams({ c: btoa(String.fromCharCode(...new Uint8Array(h))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=/g, ''), lang: lang === 'ru' ? 'ru' : 'en' });
}
async function savePlans() {
  const now = mem.yes.join();
  if (!me || plansSaved === now) return;
  await api('PUT', '/plans', { events: mem.yes.map(id => ({ id, day: byId.get(id).day })) }); plansSaved = now;
}
const loadMatches = async () => { met = me?.state === 'on' ? (await api('GET', '/matches')).matches : []; drawTabs(); };
async function loadMe() { me = await api('GET', '/me'); if (me.admin) try { localStorage.setItem('squad-nocount', '1'); } catch {} const own = me.events.filter(id => byId.has(id)); plansSaved = own.join(); mem.yes = [...new Set([...mem.yes, ...own])]; mem.no = mem.no.filter(id => !mem.yes.includes(id)); keep(); }

// ——— Колода: тянем верхнюю карточку пальцем, мышью, стрелками или кнопками
function stack(box, { items, draw, done, undo, labels, empty }) {
  let i = 0, busy = false;
  box.innerHTML = `<div class="fr-stack" tabindex="0" aria-label="${esc(tr('Карточки. Стрелка вправо: да, влево: мимо.'))}"></div><div class="fr-buttons"><button class="fr-no" data-no aria-label="${esc(tr('Мимо'))}">${svg('no')}</button><button class="fr-back" data-back aria-label="${esc(tr('Вернуть карточку'))}">${svg('back')}</button><button class="fr-yes" data-yes aria-label="${esc(labels[0])}">${svg('yes')}</button></div>`;
  const pile = box.firstChild, [no, back, yes] = box.lastChild.children;
  const cardEl = (x, k) => { const el = document.createElement('article'); el.className = 'fr-card'; el.style.setProperty('--k', k); el.innerHTML = draw(x) + `<span class="fr-stamp yes" aria-hidden="true">${labels[0]}</span><span class="fr-stamp no" aria-hidden="true">${labels[1]}</span>`; if (k) el.inert = true; return el; };
  function show() {
    pile.replaceChildren(...items.slice(i, i + 3).map(cardEl).reverse());
    back.disabled = !undo.can(); no.disabled = yes.disabled = i >= items.length;
    if (i >= items.length) { pile.innerHTML = ''; empty(pile); }
  }
  async function go(ok, dx = 0) {
    if (busy || i >= items.length) return; busy = true;
    const el = pile.lastChild, x = items[i], w = innerWidth; el.classList.add('gone', ok ? 'is-yes' : 'is-no');
    el.style.transform = `translate(${(ok ? 1 : -1) * Math.max(w * .8, 420)}px, ${dx ? 30 : 60}px) rotate(${ok ? 22 : -22}deg)`; el.style.opacity = 0;
    [...pile.children].slice(0, -1).forEach((c, n, a) => c.style.setProperty('--k', a.length - 1 - n));
    const wait = new Promise(r => setTimeout(r, calm ? 0 : 260)), good = await done(x, ok);
    await wait; if (good !== false) i++; busy = false; if (box.isConnected) show();
  }
  let from = null;
  pile.addEventListener('pointerdown', e => { if (busy || e.button || e.target.closest('a, button') || !e.target.closest('.fr-card')) return; from = { x: e.clientX, y: e.clientY, t: e.timeStamp, el: pile.lastChild, id: e.pointerId }; });
  pile.addEventListener('pointermove', e => {
    if (!from || e.pointerId !== from.id) return; const dx = e.clientX - from.x, dy = e.clientY - from.y;
    if (!from.on) { if (Math.abs(dx) < 8) return; from.on = true; pile.setPointerCapture(e.pointerId); from.el.classList.add('drag'); }
    from.el.style.transform = `translate(${dx}px, ${dy * .25}px) rotate(${dx / 18}deg)`; from.el.style.setProperty('--yes', Math.min(1, Math.max(0, dx / 90))); from.el.style.setProperty('--no', Math.min(1, Math.max(0, -dx / 90)));
  });
  const end = e => {
    if (!from || e.pointerId !== from.id) return; const f = from, dx = e.clientX - f.x, fast = Math.abs(dx) / Math.max(1, e.timeStamp - f.t) > .55; from = null; if (!f.on) return; f.el.classList.remove('drag');
    if (e.type === 'pointerup' && (Math.abs(dx) > 95 || fast && Math.abs(dx) > 35)) go(dx > 0, dx); else { f.el.style.transform = ''; f.el.style.setProperty('--yes', 0); f.el.style.setProperty('--no', 0); }
  };
  pile.addEventListener('pointerup', end); pile.addEventListener('pointercancel', end);
  pile.addEventListener('keydown', e => { if (e.target !== pile) return; if (e.key === 'ArrowRight') { e.preventDefault(); go(true); } if (e.key === 'ArrowLeft') { e.preventDefault(); go(false); } });
  no.onclick = () => go(false); yes.onclick = () => go(true);
  back.onclick = () => { if (busy || !undo.can()) return; const x = undo.do(); items.splice(i, 0, x); show(); };
  show();
}

// ——— Вкладки
const LIST = [['events', 'События'], ['people', 'Люди'], ['matches', 'Совпадения']];
let at = '';
function drawTabs() {
  tabs.hidden = !API; if (!API) return;
  tabs.innerHTML = LIST.map(([k, t]) => `<a href="#${k}"${k === at ? ' aria-current="page"' : ''}>${tr(t)}${k === 'matches' && met.length ? ` <b>${met.length}</b>` : ''}</a>`).join('') + (me ? `<a class="fr-me" href="#profile"${at === 'profile' ? ' aria-current="page"' : ''} aria-label="${tr('Моя анкета')}">${me.photo ? `<img src="${esc(me.photo)}" alt="">` : esc((me.name || '?')[0].toUpperCase())}</a>` : '');
}
const note = (title, text, buttons = '') => `<div class="fr-note"><h2>${title}</h2><p>${text}</p>${buttons ? `<div class="actions">${buttons}</div>` : ''}</div>`;
const link = (href, text, kind = 'secondary') => `<a class="button ${kind}" href="${esc(href)}"${/^https/.test(href) ? ' target="_blank" rel="noreferrer"' : ''}>${text}</a>`;

// ——— События
const eventPic = e => e.img ? `<div class="fr-pic"${e.blur ? ` style="background-image:url(data:image/webp;base64,${e.blur})"` : ''}><img src="${esc(e.img)}" alt="" draggable="false"></div>` : `<div class="fr-pic fr-plain ${e.slug}"><span>${esc(e.title)}</span></div>`;
const drawEvent = e => `${eventPic(e)}<div class="fr-info"><p class="fr-when">${esc(when(e))}${e.price ? ` · ${esc(e.price)}` : ''}</p><h2>${esc(e.title)}</h2><p>${esc(e.venue)}</p><a href="${root}/events/${e.id}" target="_blank" rel="noopener">${tr('Подробнее')}</a></div>`;
function events() {
  const first = new URLSearchParams(location.search).get('e'), left = e => fresh(e) && !mem.yes.includes(e.id) && !mem.no.includes(e.id), history = [];
  const items = all.filter(e => left(e) && e.img && e.id !== first).slice(0, 120); if (byId.has(first) && left(byId.get(first))) items.unshift(byId.get(first));
  view.innerHTML = '<div class="fr-deck"></div><div class="fr-plans" data-plans></div>';
  stack(view.firstChild, { items, draw: drawEvent, labels: [tr('Хочу'), tr('Мимо')],
    done(e, ok) { mem[ok ? 'yes' : 'no'].push(e.id); history.push(e); keep(); if (ok) plans(); },
    undo: { can: () => history.length > 0, do() { const e = history.pop(); mem.yes = mem.yes.filter(x => x !== e.id); mem.no = mem.no.filter(x => x !== e.id); keep(); plans(); return e; } },
    empty(box) { box.innerHTML = note(tr('Афиша закончилась'), tr('Мы добавляем события каждую неделю. Пропущенные можно посмотреть заново.'), `<button class="button secondary" data-again>${tr('Показать пропущенные')}</button>`); box.querySelector('[data-again]').onclick = () => { mem.no = []; keep(); events(); }; } });
  plans();
}
function plans() {
  const box = view.querySelector('[data-plans]'), list = mem.yes.map(id => byId.get(id)).sort((a, b) => a.date.localeCompare(b.date)); if (!box) return;
  box.innerHTML = !list.length ? `<p class="fr-hint">${tr('Свайп вправо: хочу пойти. Влево: мимо.')}</p>` : `${API ? `<a class="button orange fr-next" href="#people">${tr('Смотреть, кто идёт')}</a>` : ''}<h2>${tr('Хочу пойти')} · ${list.length}</h2><ul>${list.map(e => `<li><a href="${root}/events/${e.id}"><strong>${esc(e.title)}</strong><small>${esc(when(e))}</small></a><a class="fr-share" href="${esc(share(e))}" target="_blank" rel="noreferrer">${tr('Позвать в чат')}</a><button data-drop="${e.id}" aria-label="${esc(tr('Убрать из планов'))}: ${esc(e.title)}">${svg('no')}</button></li>`).join('')}</ul>`;
  box.querySelectorAll('[data-drop]').forEach(b => b.onclick = () => { mem.yes = mem.yes.filter(x => x !== b.dataset.drop); mem.no.push(b.dataset.drop); keep(); plans(); });
}

// ——— Люди
const LANG = { ru: 'Русский', en: 'English', uk: 'Українська', th: 'ไทย' };
const face = p => p.photo ? `<img src="${esc(p.photo)}" alt="" draggable="false">` : `<span class="fr-letter" style="--h:${[...p.id].reduce((n, c) => n + c.charCodeAt(0), 0) % 5}">${esc((p.name || '?')[0].toUpperCase())}</span>`;
const goes = (p, max = 2) => { const known = p.events.filter(id => fresh(byId.get(id))).sort((a, b) => byId.get(a).date.localeCompare(byId.get(b).date)), list = [...known.filter(id => mem.yes.includes(id)), ...known.filter(id => !mem.yes.includes(id))];
  return list.slice(0, max).map(id => `<li${mem.yes.includes(id) ? ' class="both"' : ''}><span>${esc(byId.get(id).title)}</span><small>${esc(day(byId.get(id).date < today ? byId.get(id).day : byId.get(id).date, false))}</small></li>`).join('') + (list.length > max ? `<li>+${list.length - max}</li>` : ''); };
const drawPerson = p => { const n = p.events.filter(id => mem.yes.includes(id)).length;
  return `<div class="fr-face">${face(p)}</div><button class="fr-more" data-more="${esc(p.id)}" aria-label="${tr('Скрыть или пожаловаться')}">${svg('more')}</button><div class="fr-info"><h2>${esc(p.name)}, ${p.age}</h2><p class="fr-langs">${p.langs.map(l => LANG[l]).join(' · ')}</p>${p.about ? `<p>${esc(p.about)}</p>` : ''}<p class="fr-when">${n ? `${tr('Общие планы')}: ${n}` : tr('Хочет пойти')}</p><ul class="fr-goes">${goes(p)}</ul></div>`; };
const welcome = () => { view.innerHTML = note(tr('Кто ещё идёт?'), tr('Войди через Telegram и заполни короткую анкету. Дальше смотри, кто хочет туда же, и выбирай, с кем пойти.'), `<button class="button orange" data-login>${tr('Войти через Telegram')}</button>`) + `<ul class="fr-rules"><li>${tr('Контакт откроется, только если вы выберете друг друга.')}</li><li>${tr('Кого ты отметил, не видит никто, пока не будет совпадения.')}</li><li>${tr('Только для взрослых: 18+. Анкету можно удалить в любой момент.')}</li></ul>`; view.querySelector('[data-login]').onclick = login; };
async function gate() {
  if (!mem.token) { welcome(); return false; }
  if (!me) { view.innerHTML = `<p class="fr-wait">${tr('Собираем карточки…')}</p>`; try { await loadMe(); } catch (e) { if (!mem.token) welcome(); else view.innerHTML = note(tr('Карточки не загрузились'), tr(TEXT[e.message] || 'Проверь интернет и попробуй ещё раз.'), link(TG, tr('Найти компанию в чате'))); return false; } }
  if (me.state === 'new') { profile(); return false; }
  if (me.state === 'hidden') { view.innerHTML = note(tr('Анкета на проверке'), tr(TEXT.hidden), link('#profile', tr('Моя анкета'))); return false; }
  return true;
}
async function peopleView() {
  if (!await gate()) return;
  if (!mem.yes.length) { view.innerHTML = note(tr('Сначала выбери события'), tr('Отметь хотя бы одно, и мы покажем тех, кто хочет туда же.'), link('#events', tr('Выбрать события'), 'orange')); return; }
  view.innerHTML = `<p class="fr-wait">${tr('Собираем карточки…')}</p>`;
  if (filter && !mem.yes.includes(filter)) filter = '';
  try { await savePlans(); people = (await api('GET', '/people' + (filter ? '?event=' + filter : ''))).people; } catch (e) { say(e); if (!mem.token) return welcome(); people = []; }
  if (at !== 'people') return;
  let last = null;
  view.innerHTML = `<label class="fr-filter"><span>${tr('Кто идёт на')}</span><select><option value="">${tr('любое событие')}</option>${mem.yes.map(id => `<option value="${id}"${id === filter ? ' selected' : ''}>${esc(byId.get(id).title)}</option>`).join('')}</select></label><div class="fr-deck"></div>`;
  view.querySelector('select').onchange = e => { filter = e.target.value; peopleView(); };
  stack(view.querySelector('.fr-deck'), { items: people, draw: drawPerson, labels: [tr('Пойдём'), tr('Мимо')],
    async done(p, ok) { try { const r = await api('POST', '/swipe', { to: p.id, yes: ok }); last = ok ? null : p; if (r.match) { met = [r.match, ...met.filter(x => x.id !== p.id)]; drawTabs(); matched(r.match); } } catch (e) { say(e); return e.message === 'gone'; } },
    undo: { can: () => !!last, do() { const p = last; last = null; return p; } },
    empty(box) { const e = byId.get(filter || mem.yes[0]); box.innerHTML = note(tr('Пока это все'), tr('Новые люди появляются каждый день. Позови своих, и карточек станет больше.'), link(share(e), tr('Позвать в чат'), 'orange') + link('#events', tr('Выбрать ещё события'))); } });
}
view.addEventListener('click', e => { const b = e.target.closest('[data-more]'); if (b) more(b.dataset.more); });
const REASON = [['fake', 'Чужое фото или выдуманный человек'], ['rude', 'Грубость или домогательства'], ['spam', 'Реклама или мошенничество'], ['minor', 'Похоже, младше 18'], ['other', 'Другое']];
function more(id) {
  dialog.innerHTML = `<h2>${tr('Что не так?')}</h2><p>${tr('Человек исчезнет из твоих карточек и совпадений и не увидит тебя. О жалобе он не узнает.')}</p><div class="fr-choices">${REASON.map(([k, t]) => `<button data-why="${k}">${tr(t)}</button>`).join('')}<button data-why="">${tr('Просто скрыть')}</button></div><button class="button secondary" data-close>${tr('Отмена')}</button>`;
  dialog.querySelectorAll('[data-why]').forEach(b => b.onclick = async () => { try { await api('POST', '/block', { to: id, ...(b.dataset.why && { reason: b.dataset.why }) }); toast(tr(b.dataset.why ? 'Жалоба отправлена, человек скрыт.' : 'Человек скрыт.')); met = met.filter(x => x.id !== id); dialog.close(); drawTabs(); open(); } catch (e) { say(e); } });
  dialog.showModal();
}
dialog.addEventListener('click', e => { if (e.target === dialog || e.target.closest('[data-close]')) dialog.close(); });
function matched(m) {
  dialog.innerHTML = `<div class="fr-match"><div class="fr-pair"><i>${face(me)}</i><i>${face(m)}</i></div><h2>${tr('Идём вместе!')}</h2><p>${esc(m.name)} ${tr('тоже за. Напиши первым и договоритесь о встрече.')}</p><ul class="fr-goes">${goes(m, 3)}</ul><a class="button orange" href="https://t.me/${esc(m.nick)}" target="_blank" rel="noreferrer">${tr('Написать в Telegram')}</a><button class="button secondary" data-close>${tr('Смотреть дальше')}</button></div>`;
  dialog.showModal();
}
async function matchesView() {
  if (!await gate()) return;
  try { await savePlans(); await loadMatches(); } catch (e) { say(e); if (!mem.token) return welcome(); }
  if (at !== 'matches') return;
  view.innerHTML = met.length ? `<ul class="fr-met">${met.map(m => `<li><i>${face(m)}</i><div><h2>${esc(m.name)}, ${m.age}</h2></div><a class="button orange" href="https://t.me/${esc(m.nick)}" target="_blank" rel="noreferrer">${tr('Написать')}</a><button class="fr-more" data-more="${esc(m.id)}" aria-label="${tr('Скрыть или пожаловаться')}">${svg('more')}</button><ul class="fr-goes">${goes(m, 3)}</ul></li>`).join('')}</ul><p class="fr-hint">${tr('Первый раз встречайтесь в людном месте и расскажите друзьям, куда идёте.')}</p>` : note(tr('Совпадений пока нет'), tr('Когда вы с кем-то выберете друг друга, контакт появится здесь.'), link('#people', tr('Смотреть людей'), 'orange'));
}

// ——— Анкета. Фото уменьшаем в браузере: так из него пропадают и место съёмки, и лишние мегабайты.
async function shrink(file) {
  const im = await createImageBitmap(file), W = 720, H = 960, k = Math.max(W / im.width, H / im.height), c = Object.assign(document.createElement('canvas'), { width: W, height: H });
  c.getContext('2d').drawImage(im, (W - im.width * k) / 2, (H - im.height * k) / 2.6, im.width * k, im.height * k);
  return c.toDataURL('image/jpeg', .82);
}
function profile() {
  let pic; const isNew = me.state === 'new';
  view.innerHTML = `<form class="fr-form" novalidate><h2>${tr(isNew ? 'Расскажи о себе' : 'Моя анкета')}</h2>${me.nick ? '' : `<p class="fr-warn">${tr(TEXT.nick)}</p>`}<label class="fr-photo"><span data-face>${me.photo ? `<img src="${esc(me.photo)}" alt="">` : tr('Добавить фото')}</span><input type="file" accept="image/*"></label><button type="button" class="fr-text" data-nophoto${me.photo ? '' : ' hidden'}>${tr('Убрать фото')}</button>
<label><span>${tr('Имя')}</span><input name="name" maxlength="30" autocomplete="given-name" value="${esc(me.name || '')}"></label><label><span>${tr('Возраст')}</span><input name="age" type="number" inputmode="numeric" min="18" max="99" value="${me.age || ''}"></label>
<fieldset><legend>${tr('На каких языках общаешься')}</legend>${Object.entries(LANG).map(([k, t]) => `<label class="chip"><input type="checkbox" name="langs" value="${k}"${(me.langs.length ? me.langs : [LANG[lang] ? lang : 'en']).includes(k) ? ' checked' : ''}>${t}</label>`).join('')}</fieldset>
<label><span>${tr('О себе')}</span><textarea name="about" maxlength="200" rows="3" placeholder="${esc(tr('Что слушаешь, с кем обычно ходишь, кого ищешь'))}">${esc(me.about)}</textarea></label>
<label class="fr-agree"><input type="checkbox" name="agree"${isNew ? '' : ' checked'}><span>${tr('Мне есть 18 лет, и я согласен показывать анкету и планы другим участникам.')}</span></label>
<button class="button orange">${tr(isNew ? 'Показать людей' : 'Сохранить')}</button>
<details><summary>${tr('Что мы храним')}</summary><p>${tr('Анкету, фото, отмеченные события, твой выбор в карточках и имя пользователя в Telegram. Номер телефона и геопозицию не запрашиваем. Анкету видят только вошедшие участники, имя пользователя видят только совпадения. После удаления анкеты данные стираются. Если её закрыли по жалобам, остаётся только отметка о закрытии.')}</p></details>
<div class="fr-end"><button type="button" class="fr-text" data-out>${tr('Выйти')}</button>${me.admin ? `<a class="fr-text" href="#stats">Посещения</a><a class="fr-text" href="#admin">${tr('Жалобы')}</a>` : ''}<button type="button" class="fr-text" data-forget>${tr('Удалить анкету')}</button></div></form>`;
  const f = view.firstChild, spot = f.querySelector('[data-face]'), drop = f.querySelector('[data-nophoto]'), forget = f.querySelector('[data-forget]');
  f.querySelector('[type=file]').onchange = async e => { try { pic = await shrink(e.target.files[0]); spot.innerHTML = `<img src="${pic}" alt="">`; drop.hidden = false; } catch { toast(tr(TEXT.photo)); } e.target.value = ''; };
  drop.onclick = () => { pic = null; spot.textContent = tr('Добавить фото'); drop.hidden = true; };
  f.onsubmit = async e => { e.preventDefault(); const d = new FormData(f), b = f.querySelector('.orange'); b.disabled = true;
    try { me = await api('PUT', '/me', { name: d.get('name'), age: Number(d.get('age')), about: d.get('about'), langs: d.getAll('langs'), agree: d.get('agree') === 'on', ...(pic === null ? { photo: null } : pic && { photo: pic.split(',')[1] }) }); plansSaved = null; toast(tr('Анкета сохранена.')); if (at === 'people') peopleView(); else location.hash = 'people'; drawTabs(); } catch (e) { say(e); if (!mem.token) welcome(); }
    b.disabled = false; };
  const bye = () => { mem.token = ''; me = null; met = []; plansSaved = null; keep(); drawTabs(); if (at === 'people') welcome(); else location.hash = 'people'; };
  f.querySelector('[data-out]').onclick = bye;
  forget.onclick = async () => { if (!forget.dataset.sure) { forget.dataset.sure = 1; forget.textContent = tr('Точно удалить? Нажми ещё раз'); return; } try { await api('DELETE', '/me'); bye(); toast(tr('Анкета удалена.')); } catch (e) { say(e); } };
}
async function admin() {
  if (!await gate()) return; const show = ({ reports }) => { view.innerHTML = `<h2>${tr('Жалобы')}</h2>` + (reports.length ? `<ul class="fr-met fr-reports">${reports.map(p => `<li><i>${face(p)}</i><div><h2>${esc(p.name || tr('Удалённая анкета'))}${p.age ? ', ' + p.age : ''}</h2><p>${esc(p.about)}</p><p><strong>${tr({ on: 'Видна', hidden: 'Скрыта', banned: 'Закрыта', new: 'Нет анкеты' }[p.state])}</strong> · ${p.reasons.map(r => tr(REASON.find(x => x[0] === r)[1])).join('; ')}</p></div><button class="button secondary" data-id="${esc(p.id)}" data-state="on">${tr('Вернуть')}</button><button class="button orange" data-id="${esc(p.id)}" data-state="banned">${tr('Закрыть')}</button></li>`).join('')}</ul>` : `<p>${tr('Жалоб нет.')}</p>`);
    view.querySelectorAll('[data-state]').forEach(b => b.onclick = async () => { try { show(await api('POST', '/admin', { id: b.dataset.id, state: b.dataset.state })); } catch (e) { say(e); } }); };
  try { show(await api('GET', '/admin')); } catch { location.hash = 'events'; }
}
// Посещения сайта: код подгружается только владельцу.
async function stats() {
  if (!await gate()) return;
  try { const s = await api('GET', '/stats'), { statsPage } = await import('./stats.mjs'); if (at === 'stats') view.innerHTML = statsPage(s, id => byId.get(id)?.title || id); } catch (e) { if (e.message === 'admin') location.hash = 'events'; else say(e); }
}

const VIEWS = { events, people: peopleView, matches: matchesView, profile: async () => { if (await gate() || me?.state === 'hidden') profile(); }, admin, stats };
function open() { at = API && VIEWS[location.hash.slice(1)] ? location.hash.slice(1) : 'events'; main.dataset.at = at; drawTabs(); return VIEWS[at](); }
addEventListener('hashchange', () => { if (dialog.open) dialog.close(); scrollTo({ top: 0, behavior: 'instant' }); open(); });

// Возвращение из Telegram
const ticket = /^#login=(.+)$/.exec(location.hash)?.[1];
if (ticket && API) {
  history.replaceState(null, '', location.pathname + location.search + '#people');
  try { if (ticket === 'no') throw new Error('login'); mem.token = (await api('POST', '/auth/finish', { ticket, verifier: sessionStorage.getItem('squad-login') })).token; keep(); } catch { toast(tr('Войти не получилось. Попробуй ещё раз.')); }
  sessionStorage.removeItem('squad-login');
}
// Со страницы события, которое уже в планах, ведём сразу к людям на него.
const asked = new URLSearchParams(location.search).get('e');
if (API && !location.hash && mem.yes.includes(asked)) { filter = asked; history.replaceState(null, '', location.pathname + '#people'); }
await open();
if (API && mem.token) try { if (!me) await loadMe(); await loadMatches(); if (at === 'events') plans(); } catch {}
