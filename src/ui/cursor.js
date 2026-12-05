import { finePointer, gsap, reducedMotion } from '../lib/motion.js';

/**
 * A brass ring that follows the mouse and opens into a label over things you can act on
 * (`data-cursor="Drag"`), plus a magnetic pull on buttons (`data-magnetic`). Mouse only.
 */
export function initCursor() {
  if (reducedMotion || !finePointer) return;
  document.documentElement.classList.add('has-cursor');

  const ring = document.querySelector('[data-cursor-ring]');
  const label = ring.querySelector('span');
  const moveX = gsap.quickTo(ring, 'x', { duration: 0.35, ease: 'power3' });
  const moveY = gsap.quickTo(ring, 'y', { duration: 0.35, ease: 'power3' });
  const pointer = { x: -100, y: -100 };
  let pending = false;
  let current = null;

  // Reads what is under the pointer, so the label stays right when the page scrolls beneath it.
  const refresh = () => {
    pending = false;
    const under = document.elementFromPoint(pointer.x, pointer.y);
    const target = under?.closest('[data-cursor]');
    const active = under?.closest('a, button, [role="radio"], input, select, label');
    const text = target?.dataset.cursor ?? '';
    if (text !== current) {
      current = text;
      label.textContent = text;
    }
    ring.classList.toggle('is-label', Boolean(text));
    ring.classList.toggle('is-active', !text && Boolean(active));
  };
  const schedule = () => {
    if (pending) return;
    pending = true;
    requestAnimationFrame(refresh);
  };

  addEventListener('pointermove', (event) => {
    if (event.pointerType !== 'mouse') return;
    pointer.x = event.clientX;
    pointer.y = event.clientY;
    moveX(pointer.x);
    moveY(pointer.y);
    ring.classList.add('is-on');
    schedule();
  });
  addEventListener('scroll', schedule, { passive: true });
  document.addEventListener('pointerleave', () => ring.classList.remove('is-on'));
  addEventListener('pointerdown', () => ring.classList.add('is-down'));
  addEventListener('pointerup', () => ring.classList.remove('is-down'));

  initMagnetic(document);
}

/** Buttons lean towards the pointer a little, and spring back when it leaves. */
export function initMagnetic(scope) {
  if (reducedMotion || !finePointer) return;
  scope.querySelectorAll('[data-magnetic]:not([data-magnetised])').forEach((element) => {
    element.dataset.magnetised = '';
    const pullX = gsap.quickTo(element, 'x', { duration: 0.8, ease: 'power3' });
    const pullY = gsap.quickTo(element, 'y', { duration: 0.8, ease: 'power3' });
    element.addEventListener('pointermove', (event) => {
      const box = element.getBoundingClientRect();
      pullX((event.clientX - box.left - box.width / 2) * 0.28);
      pullY((event.clientY - box.top - box.height / 2) * 0.36);
    });
    element.addEventListener('pointerleave', () => {
      pullX(0);
      pullY(0);
    });
  });
}
