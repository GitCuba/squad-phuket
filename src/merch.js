// Мерч: выбранный размер уходит в сообщение Telegram, принт увеличивается под курсором или по нажатию.
const order = document.querySelector('[data-order]'), sizes = document.querySelector('.me-sizes');
const pick = () => { const size = sizes.querySelector('input:checked')?.value; if (size) order.href = order.href.split('?')[0] + '?text=' + encodeURIComponent(order.dataset.order + size); };
sizes.addEventListener('change', pick); pick();
for (const zoom of document.querySelectorAll('.me-zoom')) {
  const aim = e => { const r = zoom.getBoundingClientRect(); zoom.style.setProperty('--x', (e.clientX - r.left) / r.width * 100 + '%'); zoom.style.setProperty('--y', (e.clientY - r.top) / r.height * 100 + '%'); };
  zoom.addEventListener('pointermove', e => { if (e.pointerType === 'mouse') aim(e); });
  zoom.addEventListener('click', e => {
    if (e.pointerType === 'mouse') return;
    if (e.detail) aim(e); // с клавиатуры координат нет, остаётся середина принта
    zoom.setAttribute('aria-pressed', zoom.getAttribute('aria-pressed') !== 'true');
  });
}
