import { SHOP } from '../data/shop.js';
import { hourLines, openState, shopNow } from '../data/time.js';
import { initMap } from './map.js';

/** Opening hours with today marked, a live open-or-closed line, directions, and the map. */
export function initVisit(root) {
  const status = root.querySelector('[data-open-status]');
  const hours = root.querySelector('[data-hours] tbody');

  const render = () => {
    const now = shopNow();
    const state = openState(now);
    status.textContent = state.text;
    status.dataset.open = String(state.open);
    hours.innerHTML = hourLines()
      .map(({ days, label, hours: time }) => `<tr${days.includes(now.weekday) ? ' class="is-today"' : ''}><th scope="row">${label}</th><td>${time}</td></tr>`)
      .join('');
  };
  render();
  setInterval(render, 30_000);

  root.querySelector('[data-directions]').href = `https://www.google.com/maps/dir/?api=1&destination=${SHOP.location.lat},${SHOP.location.lng}`;
  initMap(root);
}
