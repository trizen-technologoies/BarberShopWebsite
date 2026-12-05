import { nextFree, shortDay } from '../data/booking.js';
import { BARBERS, mediaUrl } from '../data/shop.js';
import { finePointer, gsap, reducedMotion } from '../lib/motion.js';

/**
 * The barbers as tall portrait cards in a 3D carousel. Drag or swipe it, use the arrows or the
 * keyboard, or click a card at the side to bring it forward. The front card leans towards the
 * pointer, and its button books that barber.
 */
export function initBarbers(root, { onBook }) {
  const stage = root.querySelector('[data-cards]');
  const dots = root.querySelector('[data-dots]');
  const caption = root.querySelector('[data-viewing]');
  const count = BARBERS.length;
  let active = BARBERS.findIndex((barber) => barber.id === 'dev');

  stage.innerHTML = BARBERS.map((barber, i) => {
    const free = nextFree(barber.id, 45);
    return `
      <article class="card" data-card="${i}" aria-roledescription="slide" aria-label="${barber.name}, ${barber.role}">
        <div class="card__media">
          <img src="${mediaUrl(`stills/${barber.photo}.webp`)}" srcset="${mediaUrl(`stills/${barber.photo}-sm.webp`)} 640w, ${mediaUrl(`stills/${barber.photo}.webp`)} 1024w"
            sizes="(min-width: 900px) 380px, 70vw" alt="${barber.name} at chair ${barber.chair}" width="1024" height="1536" loading="lazy" draggable="false" />
          <i class="card__sheen" aria-hidden="true"></i>
        </div>
        <p class="card__chip mono">Chair 0${barber.chair}</p>
        <div class="card__body">
          <p class="card__role mono">${barber.role}</p>
          <h3 class="card__name">${barber.name}</h3>
          <p class="card__line">${barber.line}</p>
          <ul class="card__skills">${barber.skills.map((skill) => `<li>${skill}</li>`).join('')}</ul>
          <div class="card__foot">
            <p class="card__free mono">${free ? `Next free · ${shortDay(free.day)}, ${free.label}` : 'Fully booked'}</p>
            <button type="button" class="button button--cream card__book" data-book="${barber.id}"><span>Book with ${barber.name}</span></button>
          </div>
        </div>
      </article>`;
  }).join('');
  dots.innerHTML = BARBERS.map((barber, i) => `<button type="button" class="dots__dot" data-dot="${i}" aria-label="Show ${barber.name}"></button>`).join('');
  const cards = [...stage.querySelectorAll('[data-card]')];

  const offsetOf = (i) => {
    const half = Math.floor(count / 2);
    return ((i - active + count + half) % count) - half;
  };

  function layout(animate = true) {
    const width = cards[0].offsetWidth;
    const spread = Math.min(width * 0.74, innerWidth * 0.34);
    cards.forEach((card, i) => {
      const offset = offsetOf(i);
      const far = Math.abs(offset);
      card.classList.toggle('is-front', offset === 0);
      card.setAttribute('aria-hidden', String(offset !== 0));
      card.querySelectorAll('button').forEach((button) => (button.tabIndex = offset === 0 ? 0 : -1));
      gsap.to(card, {
        x: offset * spread,
        z: -far * 260,
        rotationY: -offset * 34,
        scale: 1 - far * 0.08,
        '--shade': far * 0.62,
        zIndex: 10 - far,
        duration: animate && !reducedMotion ? 1.1 : 0,
        ease: 'expo.out',
        overwrite: 'auto',
      });
    });
    dots.querySelectorAll('[data-dot]').forEach((dot, i) => dot.setAttribute('aria-current', String(i === active)));
    const barber = BARBERS[active];
    caption.innerHTML = `Now viewing <b>·</b> ${barber.name} <b>·</b> ${barber.role.split(' · ')[0]}`;
  }

  const go = (index) => {
    active = (index + count) % count;
    layout();
  };

  root.querySelector('[data-deck-prev]').addEventListener('click', () => go(active - 1));
  root.querySelector('[data-deck-next]').addEventListener('click', () => go(active + 1));
  dots.addEventListener('click', (event) => {
    const dot = event.target.closest('[data-dot]');
    if (dot) go(Number(dot.dataset.dot));
  });
  root.addEventListener('keydown', (event) => {
    if (event.key === 'ArrowLeft') go(active - 1);
    if (event.key === 'ArrowRight') go(active + 1);
  });
  stage.addEventListener('click', (event) => {
    const button = event.target.closest('[data-book]');
    if (button) return onBook({ barber: button.dataset.book });
    const card = event.target.closest('[data-card]');
    if (card && !card.classList.contains('is-front') && !dragged) go(Number(card.dataset.card));
  });

  // Dragging or swiping: the deck turns with the pointer, and a long enough pull moves on a card.
  let startX = null;
  let dragged = false;
  stage.addEventListener('pointerdown', (event) => {
    if (event.target.closest('button')) return;
    startX = event.clientX;
    dragged = false;
    stage.setPointerCapture(event.pointerId);
  });
  stage.addEventListener('pointermove', (event) => {
    if (startX === null) return;
    const dx = event.clientX - startX;
    if (Math.abs(dx) > 6) dragged = true;
    gsap.to(stage, { rotationY: dx * 0.04, x: dx * 0.3, duration: 0.4, overwrite: 'auto' });
  });
  const release = (event) => {
    if (startX === null) return;
    const dx = event.clientX - startX;
    startX = null;
    gsap.to(stage, { rotationY: 0, x: 0, duration: 1, ease: 'expo.out' });
    if (dx < -60) go(active + 1);
    else if (dx > 60) go(active - 1);
    setTimeout(() => (dragged = false), 0);
  };
  stage.addEventListener('pointerup', release);
  stage.addEventListener('pointercancel', release);

  // The front card leans towards the pointer, and a soft light follows it across the photo.
  if (finePointer && !reducedMotion) {
    stage.addEventListener('pointermove', (event) => {
      const card = event.target.closest('.card.is-front');
      if (!card || startX !== null) return;
      const box = card.getBoundingClientRect();
      const px = (event.clientX - box.left) / box.width - 0.5;
      const py = (event.clientY - box.top) / box.height - 0.5;
      gsap.to(card.querySelector('.card__media'), { rotationY: px * 10, rotationX: -py * 8, duration: 0.6, overwrite: 'auto' });
      card.style.setProperty('--mx', `${((px + 0.5) * 100).toFixed(1)}%`);
      card.style.setProperty('--my', `${((py + 0.5) * 100).toFixed(1)}%`);
    });
    stage.addEventListener('pointerleave', () => {
      cards.forEach((card) => gsap.to(card.querySelector('.card__media'), { rotationY: 0, rotationX: 0, duration: 1, ease: 'expo.out' }));
    });
  }

  layout(false);
  addEventListener('resize', () => layout(false));
}
