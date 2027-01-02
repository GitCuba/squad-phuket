// Мерч: выбранный размер уходит в сообщение Telegram, принт увеличивается под курсором или по нажатию.
for (const item of document.querySelectorAll('.me-item')) {
  const order = item.querySelector('[data-order]'), zoom = item.querySelector('.me-zoom');
  const pick = () => { const size = item.querySelector('input:checked')?.value; if (size) order.href = order.href.split('?')[0] + '?text=' + encodeURIComponent(order.dataset.order + size); };
  item.addEventListener('change', pick); pick();
  const aim = e => { const r = zoom.getBoundingClientRect(); zoom.style.setProperty('--x', (e.clientX - r.left) / r.width * 100 + '%'); zoom.style.setProperty('--y', (e.clientY - r.top) / r.height * 100 + '%'); };
  zoom.addEventListener('pointermove', e => { if (e.pointerType === 'mouse') aim(e); });
  zoom.addEventListener('click', e => {
    if (e.pointerType === 'mouse') return;
    if (e.detail) aim(e); // с клавиатуры координат нет, остаётся середина принта
    zoom.setAttribute('aria-pressed', zoom.getAttribute('aria-pressed') !== 'true');
  });
}
