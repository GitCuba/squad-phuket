// Сообщает Bing и другим поисковикам с поддержкой IndexNow, какие страницы сайта изменились: node tools/indexnow.mjs
// Берёт из sitemap.xml на сайте страницы со свежим lastmod. Все страницы сразу: node tools/indexnow.mjs --all
// Ключ не секретный: по правилам IndexNow он лежит открытым файлом в корне сайта (public/<ключ>.txt).
import fs from 'node:fs';
const HOST = 'squadphuket.com', all = process.argv.includes('--all');
const key = fs.readdirSync('public').map(f => /^([0-9a-f]{32})\.txt$/.exec(f)?.[1]).find(Boolean);
const since = new Date(Date.now() + 7 * 3600e3 - 864e5).toISOString().slice(0, 10); // вчера на Пхукете
const xml = await (await fetch(`https://${HOST}/sitemap.xml`)).text();
const urls = [...xml.matchAll(/<url><loc>([^<]+)<\/loc>(?:<lastmod>([^<]+)<\/lastmod>)?/g)].filter(m => all || m[2] >= since).map(m => m[1]);
if (!key || !urls.length) { console.log('Отправлять нечего.'); process.exit(0); }
const r = await fetch('https://api.indexnow.org/indexnow', { method: 'POST', headers: { 'content-type': 'application/json; charset=utf-8' }, body: JSON.stringify({ host: HOST, key, keyLocation: `https://${HOST}/${key}.txt`, urlList: urls }) });
console.log(`IndexNow: страниц ${urls.length}, ответ ${r.status}`); // 200 и 202: принято
if (!r.ok) process.exit(1);
