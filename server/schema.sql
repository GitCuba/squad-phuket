-- Таблицы сервера знакомств (Cloudflare D1).
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY, tg TEXT NOT NULL UNIQUE, nick TEXT, lang TEXT NOT NULL DEFAULT 'ru',
  name TEXT, age INTEGER, about TEXT, langs TEXT, photo INTEGER NOT NULL DEFAULT 0,
  state TEXT NOT NULL DEFAULT 'new', -- new: анкеты ещё нет, on: видна, hidden: скрыта по жалобам, banned: закрыта владельцем
  created INTEGER NOT NULL, seen INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS photos (user TEXT PRIMARY KEY, type TEXT NOT NULL, data TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS plans (user TEXT NOT NULL, event TEXT NOT NULL, day TEXT NOT NULL, PRIMARY KEY (user, event)) WITHOUT ROWID;
CREATE INDEX IF NOT EXISTS plans_event ON plans (event, user);
CREATE TABLE IF NOT EXISTS swipes (who TEXT NOT NULL, whom TEXT NOT NULL, yes INTEGER NOT NULL, at INTEGER NOT NULL, PRIMARY KEY (who, whom)) WITHOUT ROWID;
CREATE INDEX IF NOT EXISTS swipes_whom ON swipes (whom, yes);
CREATE TABLE IF NOT EXISTS blocks (who TEXT NOT NULL, whom TEXT NOT NULL, reason TEXT, at INTEGER NOT NULL, PRIMARY KEY (who, whom)) WITHOUT ROWID;
CREATE INDEX IF NOT EXISTS blocks_whom ON blocks (whom);
-- Счётчик посещений сайта. visitors: отпечатки за текущие сутки, ночью стираются. visits: готовые суммы по дням без людей.
CREATE TABLE IF NOT EXISTS visitors (day TEXT NOT NULL, id TEXT NOT NULL, n INTEGER NOT NULL, PRIMARY KEY (day, id)) WITHOUT ROWID;
CREATE TABLE IF NOT EXISTS visits (day TEXT NOT NULL, kind TEXT NOT NULL, key TEXT NOT NULL, n INTEGER NOT NULL, PRIMARY KEY (day, kind, key)) WITHOUT ROWID;
