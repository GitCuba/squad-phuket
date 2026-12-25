// База D1 на своём компьютере: тот же набор команд поверх встроенного в Node SQLite. Нужна проверкам и пробному запуску.
import { DatabaseSync } from 'node:sqlite'; import fs from 'node:fs';
export function localDb() {
  const db = new DatabaseSync(':memory:'); db.exec(fs.readFileSync(import.meta.dirname + '/schema.sql', 'utf8'));
  // ?1, ?2 раскладываем в обычные ?, чтобы порядок значений был однозначным.
  const make = (sql, args) => { const order = []; const plain = sql.replace(/\?(\d+)/g, (_, n) => { order.push(args[n - 1]); return '?'; }); return [db.prepare(plain), order.length ? order : args]; };
  const stmt = (sql, args = []) => { const go = how => { const [s, a] = make(sql, args); return s[how](...a); };
    return { bind: (...a) => stmt(sql, a), first: async () => go('get') ?? null, all: async () => ({ results: go('all') }), run: async () => go('run'), now: () => go('run') }; };
  return { raw: db, prepare: sql => stmt(sql), batch: async list => { db.exec('BEGIN'); try { const r = list.map(s => s.now()); db.exec('COMMIT'); return r; } catch (e) { db.exec('ROLLBACK'); throw e; } } };
}
// Подставной Telegram: выдаёт вход тому, кого указали в code. Настоящий сервер его не знает.
export const fakeToken = (who, aud, iss) => ['e30', Buffer.from(JSON.stringify({ iss, aud, exp: Date.now() / 1000 + 600, ...who })).toString('base64url'), 'x'].join('.');
