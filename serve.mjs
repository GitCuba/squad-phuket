// Локальный просмотр: node build.mjs, затем node serve.mjs → http://localhost:4173
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
const T = { html: 'text/html; charset=utf-8', css: 'text/css', js: 'text/javascript', json: 'application/json', svg: 'image/svg+xml', webp: 'image/webp', jpg: 'image/jpeg', png: 'image/png', xml: 'application/xml', txt: 'text/plain' };
const root = path.join(import.meta.dirname, 'dist');
http.createServer((q, r) => { const u = decodeURIComponent(new URL(q.url, 'http://x').pathname);
  let f = path.join(root, u === '/' ? 'index.html' : u), code = 200;
  if (!f.startsWith(root)) f = root; if (u !== '/' && fs.existsSync(path.join(f, 'index.html'))) f = path.join(f, 'index.html');
  if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) f += '.html';
  if (!fs.existsSync(f)) { f = path.join(root, '404.html'); code = 404; }
  r.writeHead(code, { 'content-type': T[path.extname(f).slice(1)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
}).listen(4173, '127.0.0.1', () => console.log('http://localhost:4173'));
