import { SERVICES, barberById, duration, mediaUrl, money, serviceById } from '../data/shop.js';
import { ScrollTrigger, gsap, reducedMotion } from '../lib/motion.js';

// A steady little tilt for each letter, so the board looks pressed by hand rather than typeset.
const tilt = (i) => (((i * 7919) % 13) - 6) / 6;

const pegs = (text, from) =>
  [...text]
    .map((char, i) =>
      char === ' '
        ? '<i class="peg peg--space"></i>'
        : `<span class="peg" style="--r:${(tilt(from + i) * 1.6).toFixed(2)}deg;--y:${(tilt(from + i + 3) * 0.04).toFixed(3)}em">${char}</span>`,
    )
    .join('');

/**
 * The price list as a felt letter board, the kind that hangs in every barbers. Tap a line to pick
 * it: a brass pointer slides to it, and the card beside it fills in with the time, the price and
 * who is best for it, ready to book.
 */
export function initBoard(root, { onBook }) {
  const list = root.querySelector('[data-board-lines]');
  const pointer = root.querySelector('[data-pointer]');
  const pick = root.querySelector('[data-pick]');
  const name = pick.querySelector('[data-pick-name]');
  const meta = pick.querySelector('[data-pick-meta]');
  const line = pick.querySelector('[data-pick-line]');
  const face = pick.querySelector('[data-pick-face]');
  const best = pick.querySelector('[data-pick-best]');
  const book = pick.querySelector('[data-pick-book]');
  const odometer = pick.querySelector('[data-odometer]');

  let count = 0;
  root.querySelectorAll('[data-board-text]').forEach((row) => {
    row.innerHTML = pegs(row.dataset.boardText, count);
    count += row.dataset.boardText.length;
  });
  list.innerHTML = SERVICES.map((service) => {
    const html = `
      <li>
        <button type="button" class="row" role="radio" aria-checked="false" data-id="${service.id}" data-cursor="Pick"
          aria-label="${service.name}, ${money(service.price)}, ${duration(service.minutes)}">
          <span class="row__name" aria-hidden="true">${pegs(service.board, count)}</span>
          <span class="row__price" aria-hidden="true">${pegs(`£${service.price}`, count + 40)}</span>
        </button>
      </li>`;
    count += service.board.length;
    return html;
  }).join('');
  const rows = [...list.querySelectorAll('.row')];

  // The price on the card rolls like a meter: each digit is a strip of 0 to 9.
  odometer.innerHTML = `<span class="odo__pound">£</span>${[0, 1].map(() => `<span class="odo__col"><span class="odo__strip">${[...'0123456789'].map((d) => `<b>${d}</b>`).join('')}</span></span>`).join('')}`;
  const strips = [...odometer.querySelectorAll('.odo__strip')];

  let current = null;

  function select(id, { focus = false, animate = true } = {}) {
    const service = serviceById(id);
    current = service;
    rows.forEach((row) => {
      const on = row.dataset.id === id;
      row.setAttribute('aria-checked', String(on));
      row.tabIndex = on ? 0 : -1;
      if (on && focus) row.focus();
    });
    const row = rows.find((r) => r.dataset.id === id);
    const y = row.offsetTop + row.offsetHeight / 2;
    gsap.to(pointer, { y, autoAlpha: 1, duration: animate && !reducedMotion ? 0.7 : 0, ease: 'expo.out' });

    const barber = barberById(service.best);
    const fill = () => {
      name.textContent = service.name;
      meta.textContent = `${duration(service.minutes)} in the chair`;
      line.textContent = service.line;
      face.src = mediaUrl(`faces/${barber.id}.webp`);
      best.textContent = `Best with ${barber.name}`;
      book.querySelector('span').textContent = `Book ${service.name.toLowerCase().startsWith('the ') ? service.name.toLowerCase() : `a ${service.name.toLowerCase()}`}`;
    };
    if (animate && !reducedMotion) {
      gsap
        .timeline()
        .to([name, meta, line], { autoAlpha: 0, y: -10, duration: 0.18, stagger: 0.03, ease: 'power2.in' })
        .call(fill)
        .to([name, meta, line], { autoAlpha: 1, y: 0, duration: 0.6, stagger: 0.05, ease: 'expo.out' });
    } else {
      fill();
    }
    String(service.price)
      .padStart(2, '0')
      .split('')
      .forEach((digit, i) => {
        strips[i].style.transition = animate && !reducedMotion ? '' : 'none';
        strips[i].style.transform = `translateY(${-Number(digit) * 10}%)`;
      });
    odometer.setAttribute('aria-label', money(service.price));
  }

  list.addEventListener('click', (event) => {
    const row = event.target.closest('.row');
    if (row) select(row.dataset.id);
  });
  list.addEventListener('keydown', (event) => {
    const step = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[event.key];
    if (!step) return;
    event.preventDefault();
    const index = SERVICES.findIndex((s) => s.id === current.id);
    select(SERVICES[(index + step + SERVICES.length) % SERVICES.length].id, { focus: true });
  });
  book.addEventListener('click', () => onBook({ service: current.id }));

  select('fade', { animate: false });
  // The pointer sits by a row's measured position, so it is measured again once the fonts settle.
  const remeasure = () => gsap.set(pointer, { y: rows.find((r) => r.dataset.id === current.id).offsetTop + rows[0].offsetHeight / 2 });
  addEventListener('resize', remeasure);
  document.fonts?.ready.then(remeasure);

  // The letters drop onto the board, each into its own groove, as it comes into view.
  if (!reducedMotion) {
    const letters = root.querySelectorAll('.peg:not(.peg--space)');
    gsap.set(letters, { autoAlpha: 0 });
    ScrollTrigger.create({
      trigger: root.querySelector('[data-board]'),
      start: 'top 75%',
      once: true,
      onEnter: () =>
        gsap.fromTo(
          letters,
          { autoAlpha: 0, yPercent: -60, rotation: () => gsap.utils.random(-25, 25) },
          { autoAlpha: 1, yPercent: 0, rotation: 0, duration: 0.7, ease: 'back.out(2.2)', stagger: { each: 0.006, from: 'random' }, clearProps: 'transform,rotate' },
        ),
    });
  }
}
