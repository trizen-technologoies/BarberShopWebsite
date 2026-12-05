import { gsap, lockScroll, reducedMotion } from '../lib/motion.js';

/**
 * The work: a grid of photos that open full screen. The picture grows out of its tile into the
 * viewer and shrinks back into it on closing; arrows (or the keyboard) step through the set.
 */
export function initWork(root) {
  const tiles = [...root.querySelectorAll('[data-tile]')];
  const box = document.querySelector('[data-lightbox]');
  const picture = box.querySelector('[data-lightbox-img]');
  const caption = box.querySelector('[data-lightbox-caption]');
  const counter = box.querySelector('[data-lightbox-count]');
  let index = -1;
  let opener = null;

  const fill = (i) => {
    index = (i + tiles.length) % tiles.length;
    const tile = tiles[index];
    picture.src = tile.dataset.large;
    picture.alt = tile.querySelector('img').alt;
    caption.textContent = tile.dataset.caption;
    counter.textContent = `${String(index + 1).padStart(2, '0')} / ${String(tiles.length).padStart(2, '0')}`;
  };

  /** Where the tile sits, relative to where the picture will sit in the viewer. */
  const fromTile = (tile) => {
    const from = tile.getBoundingClientRect();
    const to = picture.getBoundingClientRect();
    return {
      x: from.left + from.width / 2 - (to.left + to.width / 2),
      y: from.top + from.height / 2 - (to.top + to.height / 2),
      scale: Math.max(from.width / to.width, from.height / to.height),
    };
  };

  async function open(i) {
    opener = document.activeElement;
    fill(i);
    box.hidden = false;
    lockScroll(true);
    box.querySelector('[data-lightbox-close]').focus({ preventScroll: true });
    if (reducedMotion) return;
    await picture.decode().catch(() => {});
    gsap.fromTo(box, { '--backdrop': 0 }, { '--backdrop': 1, duration: 0.6, ease: 'power2.out' });
    gsap.fromTo(picture, { ...fromTile(tiles[index]), clipPath: 'inset(6% 6% 6% 6% round 18px)' }, { x: 0, y: 0, scale: 1, clipPath: 'inset(0% 0% 0% 0% round 6px)', duration: 0.9, ease: 'expo.out' });
    gsap.fromTo(box.querySelectorAll('.lightbox__bar > *'), { autoAlpha: 0, y: 12 }, { autoAlpha: 1, y: 0, duration: 0.6, stagger: 0.05, delay: 0.25 });
  }

  function close() {
    if (box.hidden) return;
    const finish = () => {
      box.hidden = true;
      lockScroll(false);
      gsap.set(picture, { clearProps: 'all' });
      opener?.focus?.({ preventScroll: true });
    };
    if (reducedMotion) return finish();
    gsap.to(box, { '--backdrop': 0, duration: 0.5, ease: 'power2.in' });
    gsap.to(picture, { ...fromTile(tiles[index]), duration: 0.6, ease: 'expo.inOut', onComplete: finish });
  }

  function step(by) {
    if (reducedMotion) return fill(index + by);
    gsap.to(picture, {
      xPercent: -8 * by,
      autoAlpha: 0,
      duration: 0.25,
      ease: 'power2.in',
      onComplete: () => {
        fill(index + by);
        gsap.fromTo(picture, { xPercent: 8 * by, autoAlpha: 0 }, { xPercent: 0, autoAlpha: 1, duration: 0.6, ease: 'expo.out' });
      },
    });
  }

  tiles.forEach((tile, i) => tile.addEventListener('click', () => open(i)));
  box.querySelector('[data-lightbox-close]').addEventListener('click', close);
  box.querySelector('[data-lightbox-prev]').addEventListener('click', () => step(-1));
  box.querySelector('[data-lightbox-next]').addEventListener('click', () => step(1));
  box.addEventListener('click', (event) => {
    if (event.target === box || event.target.classList.contains('lightbox__stage')) close();
  });
  addEventListener('keydown', (event) => {
    if (box.hidden) return;
    if (event.key === 'Escape') close();
    if (event.key === 'ArrowLeft') step(-1);
    if (event.key === 'ArrowRight') step(1);
  });
}
