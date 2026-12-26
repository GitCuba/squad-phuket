# Сервер карточек «Найди компанию»

Анкеты, выбор и совпадения живут здесь, сайт остаётся статичным. Cloudflare Workers + D1, бесплатный тариф: 100 000 запросов в сутки, база до 500 МБ. Вход через Telegram.

## Запуск (один раз)
1. Владелец заводит аккаунт на cloudflare.com и входит: `npx wrangler@4.177.0 login`.
2. В папке `server`: `npx wrangler@4.177.0 d1 create squad-friends --location apac`, номер базы записать в `wrangler.toml`, затем `npx wrangler@4.177.0 d1 execute squad-friends --remote --file schema.sql` и `npx wrangler@4.177.0 deploy`. Команда покажет адрес сервера.
3. Владелец создаёт бота в @BotFather, в его настройках Login Widget добавляет `https://squadphuket.com` и `https://<адрес сервера>/auth/callback`, берёт Client ID и Client Secret.
4. Владелец сам запускает `node server/keys.mjs` и вставляет три ключа. В репозиторий и в чат их не класть.
5. Адрес записать в `data/friends.json`. Владелец входит первым, его номер Telegram из базы кладём в `ADMIN_TG` (`wrangler secret put`): он разбирает жалобы. После этого `"on": true`.

Выключить: `"on": false` в `data/friends.json`. Страница и все ссылки на неё пропадут, анкеты останутся в базе.

## Правила
- Только 18+. Ник в Telegram виден после взаимного выбора. Кто кого отметил, до совпадения не показываем.
- Ссылки, ники и телефоны в анкетах сервер не принимает. Телефон и геопозицию не храним.
- Три жалобы скрывают анкету, жалоба «младше 18» скрывает сразу. Разбор: `/friends#admin`, только для `ADMIN_TG`.
- Не заводить выдуманные анкеты на настоящем сервере.

## Проверка у себя
`node --test server/test.mjs`. Пробный запуск с выдуманными людьми: `node server/dev.mjs`, затем `FRIENDS_API=http://localhost:8788 node build.mjs` и `node serve.mjs`.
