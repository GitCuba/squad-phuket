// Проба карточек на своём компьютере: node server/dev.mjs, затем FRIENDS_API=http://localhost:8788 node build.mjs и node serve.mjs.
// Telegram подставной, люди выдуманные, всё исчезает после остановки. Настоящему серверу этот файл не нужен.
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { randomBytes } from 'node:crypto';
import worker from './worker.mjs'; import { localDb, fakeToken } from './local.mjs';
const PORT = 8788, SELF = `http://localhost:${PORT}`, env = { DB: localDb(), SITE: 'http://localhost:4173', SECRET: randomBytes(24).toString('hex'), TG: SELF + '/tg', TG_CLIENT: '1', TG_SECRET: 'x', ADMIN_TG: '1' };
const day = n => new Date(Date.now() + (n * 24 + 7) * 36e5).toISOString().slice(0, 10), now = Math.floor(Date.now() / 1000);
const top = JSON.parse(fs.readFileSync('data/top.json')).map(x => x.id), ev = new Map(JSON.parse(fs.readFileSync('data/events.json')).events.map(e => [e.id, e])), soon = top.filter(id => (ev.get(id)?.endDate || ev.get(id)?.date) >= day(0));
const PEOPLE = [['Марина', 29, 'Хаус и закаты. Обычно хожу одна, но вдвоём веселее.', 'ru,en'], ['Тимур', 33, 'Живу на Раваи, есть машина, могу подвезти.', 'ru'], ['Olya', 26, 'Танцую до закрытия. Ищу девчонок на фестивали.', 'ru,uk'], ['Денис', 38, 'Рок и стендап. На острове третий год.', 'ru,en'],
  ['Mia', 31, 'New on the island, looking for concert buddies.', 'en'], ['Саша', 24, 'Техно, кофе и мотобайк.', 'ru'], ['Лена', 35, 'Люблю живую музыку и ранние концерты.', 'ru,en'], ['Артём', 28, 'Всегда беру лишний билет.', 'ru,uk'], ['Nok', 30, 'Local, happy to show good places after the show.', 'th,en'], ['Игорь', 41, '', 'ru']];
const art = '.cache/demo'; const db = env.DB.raw, put = (sql, ...a) => db.prepare(sql).run(...a);
PEOPLE.forEach(([name, age, about, langs], i) => { const id = 'demo' + i, f = path.join(art, i + '.jpg'), pic = fs.existsSync(f);
  put('INSERT INTO users (id, tg, nick, name, age, about, langs, photo, state, created, seen) VALUES (?,?,?,?,?,?,?,?,?,?,?)', id, 'd' + i, 'squad_demo_' + i, name, age, about, langs, pic ? 1 : 0, 'on', now, now - i * 60);
  if (pic) put('INSERT INTO photos VALUES (?,?,?)', id, 'image/jpeg', fs.readFileSync(f).toString('base64'));
  for (let k = 0; k < 4; k++) { const e = soon[(i * 3 + k * (k + 1)) % Math.min(12, soon.length)]; put('INSERT OR IGNORE INTO plans VALUES (?,?,?)', id, e, ev.get(e).endDate || ev.get(e).date); } });
// Выдуманные посещения за 20 дней, чтобы посмотреть /friends#stats.
for (let i = 19; i >= 0; i--) { const n = 20 + (i * 37) % 90 + (i === 4 ? 400 : 0), add = (kind, key, k) => put('INSERT INTO visits VALUES (?,?,?,?)', day(-i), kind, key, Math.max(1, Math.round(n * k)));
  add('people', 'ru', .8); add('people', 'en', .2); add('from', 'direct', .45); add('from', 'telegram', .3); add('from', 'google', .15); add('from', 'chat', .1); add('page', '/', 1); add('page', '/friends', .6); soon.slice(0, 6).forEach((id, k) => add('page', '/events/' + id, .5 / (k + 1))); }
http.createServer(async (q, s) => {
  const url = new URL(q.url, SELF), chunks = []; for await (const c of q) chunks.push(c); const body = Buffer.concat(chunks);
  if (url.pathname === '/tg/auth') { s.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }); const to = id => url.searchParams.get('redirect_uri') + '?' + new URLSearchParams({ code: Buffer.from(JSON.stringify({ id, preferred_username: id === 3 ? undefined : 'proba_' + id, given_name: id === 1 ? 'Проба' : 'Гость' })).toString('base64url'), state: url.searchParams.get('state') });
    return s.end(`<meta name="viewport" content="width=device-width"><body style="font:18px Arial;padding:30px"><h1>Подставной Telegram</h1><p>Здесь будет настоящий вход.</p><p><a id="in" href="${to(1)}">Войти как владелец</a></p><p><a href="${to(2)}">Войти как гость</a></p><p><a href="${to(3)}">Войти без имени пользователя</a></p>`); }
  if (url.pathname === '/tg/token') { s.writeHead(200, { 'content-type': 'application/json' }); return s.end(JSON.stringify({ id_token: fakeToken(JSON.parse(Buffer.from(new URLSearchParams(body.toString()).get('code'), 'base64url')), '1', env.TG) })); }
  const r = await worker.fetch(new Request(url, { method: q.method, headers: q.headers, ...(body.length && { body }) }), env);
  // Каждый второй выдуманный человек уже выбрал пробного участника, чтобы увидеть совпадение.
  if (q.method === 'PUT' && url.pathname === '/me' && r.ok) for (const u of db.prepare(`SELECT id FROM users WHERE id NOT LIKE 'demo%'`).all()) for (let i = 0; i < PEOPLE.length; i += 2) put('INSERT OR IGNORE INTO swipes VALUES (?,?,1,?)', 'demo' + i, u.id, now);
  s.writeHead(r.status, Object.fromEntries(r.headers)); s.end(Buffer.from(await r.arrayBuffer()));
}).listen(PORT, '127.0.0.1', () => console.log('Проба сервера: ' + SELF));
