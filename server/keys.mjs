// Ввод ключей сервера: node server/keys.mjs. Ключи идут прямо в Cloudflare, на экране и на диске не остаются.
import { spawnSync } from 'node:child_process'; import { randomBytes } from 'node:crypto'; import readline from 'node:readline';
const run = (args, input) => spawnSync(process.env.WRANGLER || 'npx -y wrangler@4.177.0', args, { cwd: import.meta.dirname, shell: true, input, encoding: 'utf8', env: { ...process.env, WRANGLER_SEND_METRICS: 'false', WRANGLER_HIDE_BANNER: 'true' } });
const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: process.stdin.isTTY }), lines = rl[Symbol.asyncIterator]();
let hide = false; const write = rl._writeToOutput; if (write) rl._writeToOutput = s => { if (!hide) write.call(rl, s); };
const stop = s => { console.log('\n' + s); process.exit(1); };
async function ask(text, test, secret) {
  for (;;) { process.stdout.write(text + (secret ? ' (при вставке ничего не видно, это нормально): ' : ': ')); hide = !!secret; const { value, done } = await lines.next(); hide = false; if (secret) console.log();
    if (done) stop('Ввод прерван, ничего не сохранено.'); const v = value.trim(); if (test.test(v)) return v; console.log('  Не похоже на нужное значение, вставь ещё раз.'); }
}
console.log('Проверяю сервер в Cloudflare…');
const list = run(['secret', 'list']); if (list.status) stop('Cloudflare не отвечает или вход не выполнен. Ничего не сохранено.');
const keys = { TG_CLIENT: await ask('1 из 3. Client ID', /^[\w-]{5,64}$/), TG_SECRET: await ask('2 из 3. Client Secret', /^\S{16,200}$/, true), BOT_TOKEN: await ask('3 из 3. Токен бота', /^\d{5,20}:[\w-]{30,60}$/, true) };
const bot = await fetch(`${process.env.TG_API || 'https://api.telegram.org'}/bot${keys.BOT_TOKEN}/getMe`).then(r => r.json()).catch(() => null);
if (!bot?.ok) stop('Telegram не принял токен бота. Ничего не сохранено, запусти ещё раз.');
if (!/"SECRET"/.test(list.stdout)) keys.SECRET = randomBytes(32).toString('hex'); // подпись входов: меняется только один раз, иначе всех выкинет
const put = run(['secret', 'bulk'], JSON.stringify(keys)); if (put.status) stop('Cloudflare не сохранил ключи. Напиши Claude, что здесь ошибка.');
console.log(`Готово. Бот @${bot.result.username}, ключи сохранены в Cloudflare. Окно можно закрыть.`); process.exit(0);
