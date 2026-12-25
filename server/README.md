# Сервер карточек «Найди компанию»

Анкеты, выбор и совпадения живут здесь, сайт остаётся статичным. Cloudflare Workers + D1, бесплатный тариф: 100 000 запросов в сутки, база до 500 МБ. Вход через Telegram.

## Запуск (один раз)
1. Владелец заводит аккаунт на cloudflare.com и бота в @BotFather. У бота в разделе Login Widget добавляет адрес `https://<адрес сервера>/auth/callback` и берёт Client ID и Client Secret.
2. В папке `server`: `npx wrangler login`, `npx wrangler d1 create squad-friends`, номер базы записать в `wrangler.toml`.
3. `npx wrangler d1 execute squad-friends --remote --file schema.sql`
4. `npx wrangler secret put` для `SECRET` (случайная строка от 32 знаков), `TG_CLIENT`, `TG_SECRET`, `BOT_TOKEN` (для сообщений о совпадениях), `ADMIN_TG` (номер владельца в Telegram, ему приходят жалобы). Секреты вводит владелец, в репозиторий и в чат их не класть.
5. `npx wrangler deploy`, адрес записать в `../data/friends.json` и поставить `"on": true`.

Выключить: `"on": false` в `data/friends.json`. Страница и все ссылки на неё пропадут, анкеты останутся в базе.

## Правила
- Только 18+. Ник в Telegram виден после взаимного выбора. Кто кого отметил, до совпадения не показываем.
- Ссылки, ники и телефоны в анкетах сервер не принимает. Телефон и геопозицию не храним.
- Три жалобы скрывают анкету, жалоба «младше 18» скрывает сразу. Разбор: `/friends#admin`, только для `ADMIN_TG`.
- Не заводить выдуманные анкеты на настоящем сервере.

## Проверка у себя
`node --test server/test.mjs`. Пробный запуск с выдуманными людьми: `node server/dev.mjs`, затем `FRIENDS_API=http://localhost:8788 node build.mjs` и `node serve.mjs`.
