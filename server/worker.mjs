// Сервер знакомств Squad Phuket: Cloudflare Worker + база D1. Вход через Telegram (OpenID Connect).
// Настройки: DB (база), SITE (адреса сайта через запятую, первый главный), TG_CLIENT, ADMIN_TG.
// Секреты: SECRET, TG_SECRET, BOT_TOKEN (необязательный, для сообщений о совпадениях). В репозиторий их не класть.
import { Buffer } from 'node:buffer';
const DAY = 86400, ACTIVE = 45 * DAY, LIKES_A_DAY = 60, PASS_FOR = 14 * DAY, HIDE_AT = 3;
export const LANGS = ['ru', 'en', 'uk', 'th'], REASONS = ['fake', 'rude', 'spam', 'minor', 'other'];
const now = () => Math.floor(Date.now() / 1000), enc = new TextEncoder();
const today = () => new Date(Date.now() + 7 * 36e5).toISOString().slice(0, 10);
const b64 = buf => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64 = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
const sha = async s => b64(await crypto.subtle.digest('SHA-256', enc.encode(s)));
const key = env => crypto.subtle.importKey('raw', enc.encode(env.SECRET), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']);
const mac = async (env, s) => b64(await crypto.subtle.sign('HMAC', await key(env), enc.encode(s)));
const same = async (env, s, sig) => { try { return await crypto.subtle.verify('HMAC', await key(env), unb64(sig), enc.encode(s)); } catch { return false; } };
// Подписанные записки: kind не даёт выдать одну за другую.
const seal = async (env, kind, data, ttl) => { const body = b64(enc.encode(JSON.stringify({ ...data, exp: now() + ttl }))); return `${body}.${await mac(env, `${kind}.${body}`)}`; };
const open = async (env, kind, token) => {
  const [body, sig] = String(token || '').split('.');
  if (!body || !sig || !await same(env, `${kind}.${body}`, sig)) return null;
  const d = JSON.parse(new TextDecoder().decode(unb64(body)));
  return d.exp > now() ? d : null;
};
class Fail extends Error { constructor(status, code) { super(code); this.status = status; } }
const sites = env => env.SITE.split(','), tgBase = env => env.TG || 'https://oauth.telegram.org';
const go = url => new Response(null, { status: 302, headers: { location: url, 'cache-control': 'no-store', 'referrer-policy': 'no-referrer' } });

// ——— Вход. Браузер придумывает секрет и присылает его отпечаток c, поэтому чужой ссылкой входа воспользоваться нельзя.
async function start(url, env) {
  const c = url.searchParams.get('c') || '', en = url.searchParams.get('lang') === 'en';
  if (!/^[\w-]{43}$/.test(c)) throw new Fail(400, 'bad');
  const state = await seal(env, 'state', { c, en }, 600);
  return go(`${tgBase(env)}/auth?` + new URLSearchParams({ client_id: env.TG_CLIENT, redirect_uri: url.origin + '/auth/callback', response_type: 'code',
    scope: 'openid profile' + (env.BOT_TOKEN ? ' telegram:bot_access' : ''), state, code_challenge: await sha(await mac(env, 'pkce.' + state)), code_challenge_method: 'S256' }));
}
async function callback(url, env) {
  const state = url.searchParams.get('state'), s = await open(env, 'state', state), page = `${sites(env)[0]}${s?.en ? '/en' : ''}/friends`;
  const code = url.searchParams.get('code');
  if (!s || !code) return go(page + '#login=no');
  const r = await fetch(`${tgBase(env)}/token`, { method: 'POST', headers: { authorization: 'Basic ' + btoa(`${env.TG_CLIENT}:${env.TG_SECRET}`), 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'authorization_code', code, redirect_uri: url.origin + '/auth/callback', client_id: env.TG_CLIENT, code_verifier: await mac(env, 'pkce.' + state) }) });
  if (!r.ok) return go(page + '#login=no');
  // id_token пришёл прямо от Telegram по HTTPS, поэтому достаточно проверить, кто, кому и на какой срок его выдал.
  const t = JSON.parse(new TextDecoder().decode(unb64((await r.json()).id_token.split('.')[1])));
  if (t.iss !== tgBase(env) || ![t.aud].flat().map(String).includes(String(env.TG_CLIENT)) || !(t.exp > now()) || !(t.id || t.sub)) return go(page + '#login=no');
  // id это номер в Telegram, по нему пишет бот. Если его не прислали, узнаём человека по sub, но без сообщений.
  const tg = t.id ? String(t.id) : 's' + t.sub, nick = /^\w{4,32}$/.test(t.preferred_username || '') ? t.preferred_username : null;
  await env.DB.prepare(`INSERT INTO users (id, tg, nick, lang, name, created, seen) VALUES (?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT (tg) DO UPDATE SET nick = excluded.nick, lang = excluded.lang, seen = excluded.seen`)
    .bind(b64(crypto.getRandomValues(new Uint8Array(12))), tg, nick, s.en ? 'en' : 'ru', String(t.given_name || t.name || '').slice(0, 30), now(), now()).run();
  const u = await env.DB.prepare('SELECT id FROM users WHERE tg = ?').bind(tg).first();
  return go(`${page}#login=${await seal(env, 'ticket', { u: u.id, c: s.c }, 120)}`);
}
async function finish(body, env) {
  const t = await open(env, 'ticket', body.ticket);
  if (!t || await sha(String(body.verifier || '')) !== t.c) throw new Fail(401, 'login');
  return { token: await seal(env, 'session', { u: t.u }, 60 * DAY) };
}

// ——— Анкета
const photoUrl = async (env, base, u) => {
  if (!u.photo) return null;
  const e = Math.ceil(now() / DAY) * DAY + DAY, p = `/photo/${u.id}/${u.photo}`;
  return `${base}${p}?e=${e}&s=${await mac(env, `photo.${p}.${e}`)}`;
};
const card = async (env, base, u) => ({ id: u.id, name: u.name, age: u.age, about: u.about || '', langs: u.langs ? u.langs.split(',') : [], photo: await photoUrl(env, base, u), events: u.events ? u.events.split(',') : [] });
async function me(env, base, u) {
  const { results } = await env.DB.prepare('SELECT event FROM plans WHERE user = ? AND day >= ?').bind(u.id, today()).all();
  return { ...await card(env, base, u), events: results.map(x => x.event), state: u.state, nick: u.nick, admin: !!env.ADMIN_TG && u.tg === String(env.ADMIN_TG) };
}
// Контакты до совпадения не показываем: ссылки, ники и телефоны в анкете не принимаем.
const contacts = s => /https?:|www\.|t\.me|wa\.me|@\w{3,}|\d(?:[\s().-]?\d){7,}/i.test(s);
const clean = s => String(s ?? '').replace(/[\u0000-\u001f<>]/g, ' ').replace(/\s+/g, ' ').trim();
// Фото лежит в базе строкой base64: база отдаёт двоичные данные списком чисел, и на разбор ушла бы половина бесплатного времени процессора.
function image(s) {
  if (typeof s !== 'string' || !/^[\w+/-]+={0,2}$/.test(s)) throw new Fail(400, 'photo');
  const d = Buffer.from(s, 'base64'), jpg = d[0] === 0xff && d[1] === 0xd8 && d[2] === 0xff, webp = String.fromCharCode(...d.slice(0, 4), ...d.slice(8, 12)) === 'RIFFWEBP';
  if (d.length > 300000 || !jpg && !webp) throw new Fail(400, 'photo');
  return [jpg ? 'image/jpeg' : 'image/webp', d.toString('base64')];
}
async function saveMe(body, env, base, u) {
  if (!u.nick) throw new Fail(409, 'nick');
  const name = clean(body.name), about = clean(body.about), age = body.age, langs = LANGS.filter(l => [body.langs].flat().includes(l));
  if (body.agree !== true) throw new Fail(400, 'agree');
  if (name.length < 2 || name.length > 30) throw new Fail(400, 'name');
  if (!Number.isInteger(age) || age < 18 || age > 99) throw new Fail(400, 'age');
  if (about.length > 200) throw new Fail(400, 'about');
  if (contacts(name) || contacts(about)) throw new Fail(400, 'contacts');
  if (!langs.length) throw new Fail(400, 'langs');
  const jobs = [];
  let photo = u.photo;
  if (body.photo === null) { photo = 0; jobs.push(env.DB.prepare('DELETE FROM photos WHERE user = ?').bind(u.id)); }
  else if (body.photo !== undefined) { photo = now(); jobs.push(env.DB.prepare('INSERT INTO photos (user, type, data) VALUES (?, ?, ?) ON CONFLICT (user) DO UPDATE SET type = excluded.type, data = excluded.data').bind(u.id, ...image(body.photo))); }
  const state = u.state === 'new' ? 'on' : u.state;
  jobs.push(env.DB.prepare('UPDATE users SET name = ?, age = ?, about = ?, langs = ?, photo = ?, state = ?, seen = ? WHERE id = ?').bind(name, age, about, langs.join(','), photo, state, now(), u.id));
  await env.DB.batch(jobs);
  return me(env, base, { ...u, name, age, about, langs: langs.join(','), photo, state });
}
async function forget(env, u) {
  const del = sql => env.DB.prepare(sql).bind(u.id);
  // Скрытая или закрытая анкета теряет все данные, но остаётся отметка, чтобы не завести новую в обход жалоб.
  await env.DB.batch([del('DELETE FROM photos WHERE user = ?'), del('DELETE FROM plans WHERE user = ?'), del('DELETE FROM swipes WHERE who = ?'), del('DELETE FROM swipes WHERE whom = ?'), del('DELETE FROM blocks WHERE who = ?'),
    ...(u.state === 'on' || u.state === 'new' ? [del('DELETE FROM blocks WHERE whom = ?'), del('DELETE FROM users WHERE id = ?')] : [del('UPDATE users SET nick = NULL, name = NULL, age = NULL, about = NULL, langs = NULL, photo = 0 WHERE id = ?')])]);
  return { ok: true };
}
async function savePlans(body, env, u) {
  const list = Array.isArray(body.events) ? body.events : [], want = new Map();
  for (const e of list.slice(0, 60)) if (/^[a-z0-9-]{1,90}$/.test(e?.id) && /^20\d\d-\d\d-\d\d$/.test(e?.day) && e.day >= today()) want.set(e.id, e.day);
  const { results } = await env.DB.prepare('SELECT event FROM plans WHERE user = ?').bind(u.id).all(), have = new Set(results.map(x => x.event));
  const jobs = [...have].filter(x => !want.has(x)).map(x => env.DB.prepare('DELETE FROM plans WHERE user = ? AND event = ?').bind(u.id, x));
  for (const [id, day] of want) if (!have.has(id)) jobs.push(env.DB.prepare('INSERT INTO plans (user, event, day) VALUES (?, ?, ?)').bind(u.id, id, day));
  if (jobs.length) await env.DB.batch(jobs);
  return { events: [...want.keys()] };
}

// ——— Люди. Сначала те, с кем больше общих планов, потом недавно заходившие. Кто тебя уже отметил, не раскрываем.
const FREE = `NOT EXISTS (SELECT 1 FROM blocks b WHERE (b.who = ?1 AND b.whom = u.id) OR (b.who = u.id AND b.whom = ?1))`;
async function people(url, env, base, u) {
  const event = url.searchParams.get('event') || '';
  const { results } = await env.DB.prepare(`SELECT u.*, (SELECT group_concat(event) FROM plans WHERE user = u.id AND day >= ?2) AS events,
      (SELECT count(*) FROM plans a JOIN plans m ON m.event = a.event AND m.user = ?1 WHERE a.user = u.id AND a.day >= ?2) AS shared
    FROM users u WHERE u.state = 'on' AND u.id <> ?1 AND u.seen > ?3 AND ${FREE}
      AND NOT EXISTS (SELECT 1 FROM swipes s WHERE s.who = ?1 AND s.whom = u.id AND (s.yes = 1 OR s.at > ?4))
      AND EXISTS (SELECT 1 FROM plans p WHERE p.user = u.id AND p.day >= ?2 AND (?5 = '' OR p.event = ?5))
    ORDER BY shared DESC, u.seen DESC LIMIT 20`).bind(u.id, today(), now() - ACTIVE, now() - PASS_FOR, event).all();
  return { people: await Promise.all(results.map(x => card(env, base, x))) };
}
const MATCH = `SELECT u.*, max(s.at, r.at) AS met, (SELECT group_concat(a.event) FROM plans a JOIN plans m ON m.event = a.event AND m.user = ?1 WHERE a.user = u.id AND a.day >= ?2) AS events
  FROM swipes s JOIN swipes r ON r.who = s.whom AND r.whom = s.who AND r.yes = 1 JOIN users u ON u.id = s.whom
  WHERE s.who = ?1 AND s.yes = 1 AND u.state = 'on' AND ${FREE}`;
const matched = async (env, base, x) => ({ ...await card(env, base, x), nick: x.nick, met: x.met });
async function matches(env, base, u) {
  const { results } = await env.DB.prepare(MATCH + ' ORDER BY met DESC LIMIT 100').bind(u.id, today()).all();
  return { matches: await Promise.all(results.map(x => matched(env, base, x))) };
}
async function swipe(body, env, base, u, later) {
  const yes = body.yes === true, to = String(body.to || '');
  const x = await env.DB.prepare(`SELECT u.id, u.tg, u.lang FROM users u WHERE u.id = ?2 AND u.id <> ?1 AND u.state = 'on' AND ${FREE}`).bind(u.id, to).first();
  if (!x) throw new Fail(404, 'gone');
  const old = await env.DB.prepare('SELECT yes FROM swipes WHERE who = ? AND whom = ?').bind(u.id, to).first();
  if (yes && !old?.yes) {
    const { n } = await env.DB.prepare('SELECT count(*) AS n FROM swipes WHERE who = ? AND yes = 1 AND at > ?').bind(u.id, now() - DAY).first();
    if (n >= LIKES_A_DAY) throw new Fail(429, 'limit');
  }
  await env.DB.prepare('INSERT INTO swipes (who, whom, yes, at) VALUES (?, ?, ?, ?) ON CONFLICT (who, whom) DO UPDATE SET yes = excluded.yes, at = excluded.at').bind(u.id, to, +yes, now()).run();
  if (!yes) return { match: null };
  const m = await env.DB.prepare(MATCH + ' AND u.id = ?3').bind(u.id, today(), to).first();
  if (m && !old?.yes) later(tell(env, x.tg, x.lang === 'en' ? `It’s a match on Squad Phuket: ${u.name} is up for going out with you.\n${sites(env)[0]}/en/friends#matches` : `Совпадение в Squad Phuket: ${u.name} тоже за то, чтобы пойти вместе.\n${sites(env)[0]}/friends#matches`));
  return { match: m ? await matched(env, base, m) : null };
}
const tell = async (env, chat, text) => { if (env.BOT_TOKEN && /^\d+$/.test(chat || '')) try { await fetch(`${env.TG_API || 'https://api.telegram.org'}/bot${env.BOT_TOKEN}/sendMessage`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ chat_id: chat, text }) }); } catch {} };

// ——— Блокировка, жалобы и разбор жалоб владельцем
async function block(body, env, u, later) {
  const to = String(body.to || ''), reason = REASONS.includes(body.reason) ? body.reason : null;
  const x = await env.DB.prepare('SELECT id, name, state FROM users WHERE id = ? AND id <> ?').bind(to, u.id).first();
  if (!x) throw new Fail(404, 'gone');
  await env.DB.prepare('INSERT INTO blocks (who, whom, reason, at) VALUES (?, ?, ?, ?) ON CONFLICT (who, whom) DO UPDATE SET reason = coalesce(excluded.reason, reason)').bind(u.id, to, reason, now()).run();
  if (reason) {
    const { n } = await env.DB.prepare('SELECT count(*) AS n FROM blocks WHERE whom = ? AND reason IS NOT NULL').bind(to).first();
    if (x.state === 'on' && (n >= HIDE_AT || reason === 'minor')) await env.DB.prepare(`UPDATE users SET state = 'hidden' WHERE id = ?`).bind(to).run();
    later(tell(env, env.ADMIN_TG, `Жалоба на анкету «${x.name}»: ${reason}, всего ${n}.\n${sites(env)[0]}/friends#admin`));
  }
  return { ok: true };
}
async function reports(env, base) {
  const { results } = await env.DB.prepare(`SELECT u.*, (SELECT group_concat(reason) FROM blocks WHERE whom = u.id AND reason IS NOT NULL) AS reasons FROM users u
    WHERE u.state IN ('hidden', 'banned') OR EXISTS (SELECT 1 FROM blocks WHERE whom = u.id AND reason IS NOT NULL) ORDER BY u.state = 'banned', u.seen DESC LIMIT 100`).all();
  return { reports: await Promise.all(results.map(async x => ({ ...await card(env, base, x), state: x.state, nick: x.nick, reasons: x.reasons ? x.reasons.split(',') : [] }))) };
}
async function judge(body, env, base) {
  if (!['on', 'banned'].includes(body.state)) throw new Fail(400, 'bad');
  await env.DB.batch([env.DB.prepare(`UPDATE users SET state = CASE WHEN ?1 = 'on' AND age IS NULL THEN 'new' ELSE ?1 END WHERE id = ?2`).bind(body.state, String(body.id)),
    ...(body.state === 'on' ? [env.DB.prepare('UPDATE blocks SET reason = NULL WHERE whom = ?').bind(String(body.id))] : [])]);
  return reports(env, base);
}
async function photo(url, env) {
  const e = url.searchParams.get('e') || '', id = url.pathname.split('/')[2];
  if (!(Number(e) > now()) || !await same(env, `photo.${url.pathname}.${e}`, url.searchParams.get('s') || '')) throw new Fail(403, 'photo');
  const p = await env.DB.prepare('SELECT type, data FROM photos WHERE user = ?').bind(id).first();
  if (!p) throw new Fail(404, 'photo');
  return new Response(Buffer.from(p.data, 'base64'), { headers: { 'content-type': p.type, 'cache-control': 'private, max-age=86400', 'x-content-type-options': 'nosniff', 'cross-origin-resource-policy': 'cross-origin' } });
}

// ——— Счётчик посещений. Без cookies: человека за день узнаём по отпечатку адреса и браузера с секретом и датой.
// Отпечатки живут до ночи, дальше остаются только суммы. Источник и язык считаем по первому заходу за день.
const HITS_A_DAY = 300, BOTS = /(?<!cu)bot|crawl|spider|slurp|preview|headless|lighthouse|monitor|curl|wget|python|axios|electron|facebookexternalhit/i;
const APPS = [[/Telegram/i, 'telegram'], [/Instagram/i, 'instagram'], [/FBA[NV]/, 'facebook']];
const FROM = [[/(^|\.)(t\.me|telegram\.(org|me)|org\.telegram\..+)$/, 'telegram'], [/(^|\.)google\.[a-z.]+$|^com\.google\./, 'google'], [/(^|\.)(yandex\.[a-z.]+|ya\.ru|dzen\.ru)$/, 'yandex'], [/(^|\.)instagram\.com$/, 'instagram'], [/(^|\.)(facebook\.com|fb\.(com|me))$/, 'facebook'], [/(^|\.)(vk\.(com|ru)|com\.vkontakte\..+)$/, 'vk']];
const source = (b, ua) => {
  const tag = String(b.f || '').toLowerCase(), host = String(b.r || '').toLowerCase().replace(/^www\./, '');
  if (/^[a-z0-9_-]{1,20}$/.test(tag)) return tag;
  return APPS.find(x => x[0].test(ua))?.[1] || (!/^[a-z0-9.-]{3,60}$/.test(host) ? 'direct' : FROM.find(x => x[0].test(host))?.[1] || host);
};
async function hit(req, body, env) {
  const ua = req.headers.get('user-agent') || '', ip = req.headers.get('cf-connecting-ip') || '', done = new Response(null, { status: 204 });
  if (!sites(env).includes(req.headers.get('origin')) || !ua || BOTS.test(ua) || !/^\/(?:[a-z0-9-]{1,20}|events\/[a-z0-9-]{1,90}|venues\/[a-z0-9-]{1,40})?$/.test(body.p)) return done;
  if (env.HITS && !(await env.HITS.limit({ key: ip })).success) return done;
  const day = today(), id = (await mac(env, `visit.${day}.${ip.includes(':') ? ip.split(':').slice(0, 4).join(':') : ip}.${ua}`)).slice(0, 16);
  const v = await env.DB.prepare('INSERT INTO visitors (day, id, n) VALUES (?, ?, 1) ON CONFLICT (day, id) DO UPDATE SET n = n + 1 WHERE n < ? RETURNING n').bind(day, id, HITS_A_DAY).first();
  if (!v) return done;
  const add = (kind, key) => env.DB.prepare('INSERT INTO visits (day, kind, key, n) VALUES (?, ?, ?, 1) ON CONFLICT (day, kind, key) DO UPDATE SET n = n + 1').bind(day, kind, key);
  await env.DB.batch([add('page', body.p), ...(v.n === 1 ? [add('people', ['en', 'de', 'zh'].includes(body.l) ? body.l : 'ru'), add('from', source(body, ua))] : [])]);
  return done;
}
async function stats(env) {
  const ago = n => new Date(Date.now() + 7 * 36e5 - n * 864e5).toISOString().slice(0, 10), all = async (sql, ...a) => (await env.DB.prepare(sql).bind(...a).all()).results;
  const top = kind => all('SELECT key, sum(n) AS n FROM visits WHERE day >= ? AND kind = ? GROUP BY key ORDER BY n DESC, key LIMIT 15', ago(6), kind);
  const [days, from, pages, langs, cards] = await Promise.all([
    all(`SELECT day, sum(CASE WHEN kind = 'people' THEN n ELSE 0 END) AS people, sum(CASE WHEN kind = 'page' THEN n ELSE 0 END) AS views FROM visits WHERE day >= ? GROUP BY day ORDER BY day`, ago(29)),
    top('from'), top('page'), top('people'), env.DB.prepare(`SELECT count(*) AS n, (SELECT count(DISTINCT user) FROM plans WHERE day >= ?) AS plans FROM users WHERE state = 'on'`).bind(today()).first()]);
  return { today: today(), days, from, pages, langs, cards };
}

async function route(req, env, ctx) {
  const url = new URL(req.url), at = `${req.method} ${url.pathname}`, base = url.origin, later = p => ctx?.waitUntil ? ctx.waitUntil(p) : p;
  if (at === 'GET /auth/start') return start(url, env);
  if (at === 'GET /auth/callback') return callback(url, env);
  if (req.method === 'GET' && url.pathname.startsWith('/photo/')) return photo(url, env);
  let body = {};
  if (req.method === 'POST' || req.method === 'PUT') { const t = await req.text(); if (t.length > 420000) throw new Fail(413, 'photo'); try { body = JSON.parse(t) || {}; } catch { throw new Fail(400, 'bad'); } }
  if (at === 'POST /auth/finish') return finish(body, env);
  if (at === 'POST /v') return hit(req, body, env);
  const s = await open(env, 'session', (req.headers.get('authorization') || '').replace(/^Bearer /, ''));
  const u = s && await env.DB.prepare('SELECT * FROM users WHERE id = ?').bind(s.u).first();
  if (!u) throw new Fail(401, 'login');
  if (at === 'DELETE /me') return forget(env, u);
  if (u.state === 'banned') throw new Fail(403, 'banned');
  if (at === 'GET /me') { if (now() - u.seen > 3600) await env.DB.prepare('UPDATE users SET seen = ? WHERE id = ?').bind(now(), u.id).run(); return me(env, base, u); }
  if (at === 'PUT /me') return saveMe(body, env, base, u);
  if (at === 'PUT /plans') return savePlans(body, env, u);
  if (url.pathname === '/admin' || at === 'GET /stats') {
    if (!env.ADMIN_TG || u.tg !== String(env.ADMIN_TG)) throw new Fail(403, 'admin');
    return at === 'GET /stats' ? stats(env) : req.method === 'POST' ? judge(body, env, base) : reports(env, base);
  }
  // Смотреть людей может только тот, кого видно самому.
  if (u.state === 'new') throw new Fail(403, 'profile');
  if (u.state === 'hidden') throw new Fail(403, 'hidden');
  if (at === 'GET /people') return people(url, env, base, u);
  if (at === 'GET /matches') return matches(env, base, u);
  if (at === 'POST /swipe') return swipe(body, env, base, u, later);
  if (at === 'POST /block') return block(body, env, u, later);
  throw new Fail(404, 'bad');
}

export default {
  async fetch(req, env, ctx) {
    const origin = req.headers.get('origin'), cors = sites(env).includes(origin) ? { 'access-control-allow-origin': origin, vary: 'origin' } : {};
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: { ...cors, 'access-control-allow-methods': 'GET, POST, PUT, DELETE', 'access-control-allow-headers': 'authorization, content-type', 'access-control-max-age': '86400' } });
    const json = (x, status = 200) => new Response(JSON.stringify(x), { status, headers: { ...cors, 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } });
    try { const r = await route(req, env, ctx); return r instanceof Response ? r : json(r); }
    catch (e) { if (e instanceof Fail) return json({ error: e.message }, e.status); console.error(e); return json({ error: 'server' }, 500); }
  },
  // Раз в сутки: прошедшие планы, анкеты, где полгода никого не было, вчерашние отпечатки и суммы старше 400 дней.
  async scheduled(_, env) {
    const old = now() - 180 * DAY, stale = `(SELECT id FROM users WHERE seen < ? AND state IN ('on', 'new'))`;
    await env.DB.batch([env.DB.prepare('DELETE FROM plans WHERE day < ?').bind(today()), env.DB.prepare('DELETE FROM visitors WHERE day < ?').bind(today()),
      env.DB.prepare('DELETE FROM visits WHERE day < ?').bind(new Date(Date.now() - 400 * 864e5).toISOString().slice(0, 10)),
      ...['photos WHERE user', 'plans WHERE user', 'swipes WHERE who', 'swipes WHERE whom', 'blocks WHERE who', 'blocks WHERE whom'].map(x => env.DB.prepare(`DELETE FROM ${x} IN ${stale}`).bind(old)),
      env.DB.prepare(`DELETE FROM users WHERE seen < ? AND state IN ('on', 'new')`).bind(old)]);
  },
};
