// Счётчик посещений: какая страница открыта и откуда пришли, без cookies. Считает server/worker.mjs, смотрит владелец: /friends#stats.
(() => {
  const s = document.currentScript.dataset, q = new URLSearchParams(location.search), f = q.get('from') || '';
  // Метку ?from=chat убираем из адреса, чтобы она не уехала дальше, когда ссылкой поделятся.
  if (f) { q.delete('from'); history.replaceState(history.state, '', location.pathname + (String(q) && '?' + q) + location.hash); }
  let off = navigator.webdriver, r = '';
  try { off = off || localStorage.getItem('squad-nocount'); } catch {}
  if (off) return;
  try { const h = new URL(document.referrer).host; if (h !== location.host) r = h; } catch {}
  const send = () => fetch(s.api + '/v', { method: 'POST', mode: 'no-cors', credentials: 'omit', keepalive: true, body: JSON.stringify({ p: s.p, l: document.documentElement.lang, r, f }) }).catch(() => {});
  if (document.prerendering) document.addEventListener('prerenderingchange', send, { once: true }); else send();
})();
