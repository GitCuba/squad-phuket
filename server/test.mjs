// Проверка сервера: node --test server/test.mjs
import test from 'node:test'; import assert from 'node:assert/strict'; import { createHash, randomBytes } from 'node:crypto';
import worker from './worker.mjs'; import { localDb, fakeToken } from './local.mjs';
const H = 'https://api.test', S = 'https://squadphuket.com', DAY2 = new Date(Date.now() + 5 * 864e5).toISOString().slice(0, 10), PAST = '2026-01-01';
const jpg = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), randomBytes(500)]);
function world(extra = {}) {
  const env = { DB: localDb(), SITE: S, SECRET: 'проба', TG: 'https://tg.test', TG_CLIENT: '42', TG_SECRET: 's', BOT_TOKEN: 'b', ADMIN_TG: '1', ...extra }, sent = [], waits = [];
  globalThis.fetch = async (u, o) => { u = String(u);
    if (u === 'https://tg.test/token') { const f = new URLSearchParams(String(o.body)), who = JSON.parse(Buffer.from(f.get('code'), 'base64url')); world.pkce = [who.cc, createHash('sha256').update(f.get('code_verifier')).digest('base64url')]; return Response.json({ id_token: fakeToken(who, who.aud || '42', who.iss || 'https://tg.test') }); }
    if (u.includes('/sendMessage')) { sent.push(JSON.parse(o.body)); return Response.json({ ok: true }); } throw new Error('лишний запрос ' + u); };
  const call = async (method, path, body, token, headers = {}) => { const r = await worker.fetch(new Request(H + path, { method, headers: { origin: S, ...(token && { authorization: 'Bearer ' + token }), ...headers }, ...(body && { body: JSON.stringify(body) }) }), env, { waitUntil: p => waits.push(p) }); await Promise.all(waits); return r; };
  const j = async (...a) => { const r = await call(...a); return { status: r.status, ...await r.json() }; };
  const login = async (id, nick = 'user_' + id, more = {}) => {
    const verifier = randomBytes(32).toString('base64url'), c = createHash('sha256').update(verifier).digest('base64url');
    const a = new URL((await call('GET', `/auth/start?c=${c}&lang=ru`)).headers.get('location')), q = a.searchParams;
    const code = Buffer.from(JSON.stringify({ id, preferred_username: nick, given_name: 'Имя' + id, cc: q.get('code_challenge'), ...more })).toString('base64url');
    const back = (await call('GET', `/auth/callback?code=${code}&state=${encodeURIComponent(q.get('state'))}`)).headers.get('location');
    return { back, verifier, ticket: back.split('#login=')[1], token: (await j('POST', '/auth/finish', { ticket: back.split('#login=')[1], verifier })).token };
  };
  const person = async (id, events = ['a'], more = {}) => { const { token } = await login(id); const me = await j('PUT', '/me', { name: 'Имя ' + id, age: 30, about: '', langs: ['ru'], agree: true, ...more }, token); await j('PUT', '/plans', { events: events.map(id => ({ id, day: DAY2 })) }, token); return { token, id: me.id, me }; };
  return { env, sent, call, j, login, person };
}
test('вход: PKCE, свой браузер, чужая записка не подходит', async () => {
  const w = world(), a = await w.login(7);
  assert.ok(a.token); assert.equal(world.pkce[0], world.pkce[1]); assert.ok(a.back.startsWith(S + '/friends#login='));
  assert.equal((await w.j('POST', '/auth/finish', { ticket: a.ticket, verifier: 'чужой' })).status, 401);
  assert.equal((await w.j('GET', '/me', null, a.ticket)).status, 401); // записка для входа не заменяет вход
  assert.equal((await w.j('GET', '/me', null, a.token.replace(/\.(.)/, (_, x) => '.' + (x === 'A' ? 'B' : 'A')))).status, 401);
  assert.equal((await w.call('GET', '/auth/callback?code=x&state=y.z')).headers.get('location'), S + '/friends#login=no');
  assert.ok((await w.login(8, 'nick8', { aud: '43' })).back.endsWith('#login=no'));
  assert.ok((await w.login(8, 'nick8', { iss: 'https://evil.test' })).back.endsWith('#login=no'));
});
test('анкета: только 18+, без контактов, без ника нельзя', async () => {
  const w = world(), { token } = await w.login(7), ok = { name: 'Аня', age: 25, about: 'Люблю хаус', langs: ['ru', 'xx'], agree: true }, put = b => w.j('PUT', '/me', { ...ok, ...b }, token);
  for (const [b, code] of [[{ age: 17 }, 'age'], [{ age: '25' }, 'age'], [{ agree: false }, 'agree'], [{ name: 'А' }, 'name'], [{ about: 'x'.repeat(201) }, 'about'], [{ langs: ['xx'] }, 'langs'], [{ photo: 'PHN2Zz4' }, 'photo'],
    [{ about: 'пиши @anya_777' }, 'contacts'], [{ about: 't.me/anya' }, 'contacts'], [{ about: 'тел +66 81 234 5678' }, 'contacts']]) assert.equal((await put(b)).error, code, JSON.stringify(b));
  const me = await put({ about: 'Иду 27.12 и 31.12, нас 2–3' }); assert.equal(me.state, 'on'); assert.deepEqual(me.langs, ['ru']);
  const b = await w.login(9, null); assert.equal((await w.j('PUT', '/me', ok, b.token)).error, 'nick');
  assert.equal((await w.j('GET', '/people', null, b.token)).error, 'profile');
});
test('люди: общие планы выше, прошедшее не видно, контакт не раскрыт', async () => {
  const w = world(), me = await w.person(1, ['a', 'b']), x = await w.person(2, ['b', 'c']), y = await w.person(3, ['c']), z = await w.person(4, ['a', 'b']); const n = await w.person(5, []);
  await w.j('PUT', '/plans', { events: [{ id: 'a', day: PAST }] }, n.token);
  const r = await w.j('GET', '/people', null, me.token); assert.deepEqual(r.people.map(p => p.id), [z.id, x.id, y.id]);
  assert.ok(!JSON.stringify(r).includes('user_')); assert.ok(!/"tg"|"nick"/.test(JSON.stringify(r)));
  assert.deepEqual((await w.j('GET', '/people?event=c', null, me.token)).people.map(p => p.id).sort(), [x.id, y.id].sort());
});
test('совпадение: ник только при взаимности, сообщение один раз', async () => {
  const w = world(), a = await w.person(1), b = await w.person(2);
  assert.equal((await w.j('POST', '/swipe', { to: b.id, yes: true }, a.token)).match, null); assert.deepEqual((await w.j('GET', '/matches', null, a.token)).matches, []);
  const m = await w.j('POST', '/swipe', { to: a.id, yes: true }, b.token); assert.equal(m.match.nick, 'user_1'); assert.deepEqual(m.match.events, ['a']);
  await w.j('POST', '/swipe', { to: a.id, yes: true }, b.token); assert.equal(w.sent.length, 1); assert.equal(w.sent[0].chat_id, '1');
  assert.equal((await w.j('GET', '/matches', null, a.token)).matches[0].nick, 'user_2'); assert.deepEqual((await w.j('GET', '/people', null, a.token)).people, []);
  await w.j('POST', '/block', { to: b.id }, a.token); assert.deepEqual((await w.j('GET', '/matches', null, b.token)).matches, []); assert.equal((await w.j('POST', '/swipe', { to: a.id, yes: true }, b.token)).error, 'gone');
});
test('пропущенный вернётся через две недели, лимит лайков', async () => {
  const w = world(), a = await w.person(1), b = await w.person(2); await w.j('POST', '/swipe', { to: b.id, yes: false }, a.token);
  assert.equal((await w.j('GET', '/people', null, a.token)).people.length, 0); w.env.DB.raw.exec('UPDATE swipes SET at = at - 15 * 86400'); assert.equal((await w.j('GET', '/people', null, a.token)).people.length, 1);
  for (let i = 0; i < 60; i++) w.env.DB.raw.exec(`INSERT INTO swipes VALUES ('${a.id}', 'x${i}', 1, ${Math.floor(Date.now() / 1000)})`);
  assert.equal((await w.j('POST', '/swipe', { to: b.id, yes: true }, a.token)).error, 'limit'); assert.equal((await w.j('POST', '/swipe', { to: a.id, yes: true }, a.token)).error, 'gone');
});
test('жалобы: три скрывают, решает только владелец, бан не обойти удалением', async () => {
  const w = world(), boss = await w.person(1), bad = await w.person(2), l = [await w.person(3), await w.person(4), await w.person(5)];
  for (const [i, p] of l.entries()) { await w.j('POST', '/block', { to: bad.id, reason: 'rude' }, p.token); assert.equal((await w.j('GET', '/people', null, boss.token)).people.some(x => x.id === bad.id), i < 2); }
  assert.equal((await w.j('GET', '/people', null, bad.token)).error, 'hidden'); assert.equal((await w.j('GET', '/admin', null, l[0].token)).error, 'admin'); assert.equal(w.sent.filter(m => m.chat_id === '1').length, 3);
  assert.deepEqual((await w.j('GET', '/admin', null, boss.token)).reports[0].reasons, ['rude', 'rude', 'rude']);
  assert.equal((await w.j('POST', '/admin', { id: bad.id, state: 'on' }, boss.token)).reports.length, 0); assert.equal((await w.j('GET', '/people', null, bad.token)).status, 200);
  await w.j('POST', '/admin', { id: bad.id, state: 'banned' }, boss.token); assert.equal((await w.j('GET', '/me', null, bad.token)).error, 'banned');
  await w.j('DELETE', '/me', null, bad.token); const again = await w.login(2); assert.equal((await w.j('GET', '/me', null, again.token)).error, 'banned');
  await w.j('POST', '/block', { to: l[0].id, reason: 'minor' }, l[1].token); assert.equal((await w.j('GET', '/people', null, l[0].token)).error, 'hidden');
});
test('фото: только по подписанной ссылке, удаление стирает всё', async () => {
  const w = world(), a = await w.person(1), b = await w.person(2, ['a'], { photo: jpg.toString('base64') }), u = (await w.j('GET', '/people', null, a.token)).people[0].photo.replace(H, '');
  const r = await w.call('GET', u); assert.equal(r.headers.get('content-type'), 'image/jpeg'); assert.deepEqual(Buffer.from(await r.arrayBuffer()), jpg);
  assert.equal((await w.call('GET', u.split('?')[0])).status, 403); assert.equal((await w.call('GET', u.replace(b.id, a.id))).status, 403);
  await w.j('POST', '/swipe', { to: b.id, yes: true }, a.token); await w.j('DELETE', '/me', null, b.token); assert.equal((await w.call('GET', u)).status, 404); assert.equal((await w.j('GET', '/me', null, b.token)).status, 401);
  for (const t of ['photos', 'swipes']) assert.equal(w.env.DB.raw.prepare(`SELECT count(*) n FROM ${t}`).get().n, 0); assert.equal(w.env.DB.raw.prepare(`SELECT count(*) n FROM users`).get().n, 1);
});
test('чужой сайт не получает доступ, уборка чистит старое', async () => {
  const w = world(), a = await w.person(1), b = await w.person(2);
  assert.equal((await w.call('GET', '/me', null, a.token, { origin: 'https://evil.test' })).headers.get('access-control-allow-origin'), null); assert.equal((await w.call('OPTIONS', '/me')).headers.get('access-control-allow-origin'), S);
  w.env.DB.raw.exec(`UPDATE users SET seen = 1 WHERE id = '${b.id}'; UPDATE plans SET day = '${PAST}' WHERE user = '${a.id}'`); await worker.scheduled(null, w.env);
  assert.equal(w.env.DB.raw.prepare('SELECT count(*) n FROM users').get().n, 1); assert.equal(w.env.DB.raw.prepare('SELECT count(*) n FROM plans').get().n, 0);
  assert.equal((await w.call('PUT', '/me', null, a.token, {})).status, 400);
});
