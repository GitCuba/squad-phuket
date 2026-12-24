# Возврат на ChatGPT Sites

GitHub Pages здесь временно, пока не обновится лимит GPT. Сайт на ChatGPT не удалён, домен в его настройках остаётся.

1. Перенести в сайт на ChatGPT то, что изменилось здесь: `data/events.json`, `data/pinned.json`, `data/top.json`, постеры, раздел для партнёров, новый вид афиши (`src/lib.mjs`, `src/app.js`, `src/extra.css`) и окно с приглашением в чат на `/nearby`.
2. В DNS Spaceship для `@` вернуть только эти A-записи: `162.159.143.30` и `172.66.3.26`. Перед этим сверить их с настройками домена в ChatGPT.
3. Две TXT-записи проверки (`_openai-site-verification`, `_cf-custom-hostname`) не удалять ни сейчас, ни потом.
4. Удалить CNAME `www` → `gitcuba.github.io` и вернуть в Spaceship редирект 301 с `www` на `https://squadphuket.com`.
5. Убрать домен из настроек GitHub Pages.
6. Проверить, что на новом месте открываются `/api/events.json` и `/api/home.json` с теми же полями и доступны с других адресов (CORS): из них берёт афишу мобильное приложение.
