import { ScrollTrigger, gsap, reducedMotion, scrollVelocity } from '../lib/motion.js';

const WORDS = ['Skin fades', 'Hot towel shaves', 'Beard sculpts', 'Walk-ins welcome', 'Open till 8', 'Kids’ cuts', 'Northern Quarter'];

/**
 * Two bands of words crossing at the top of the page, running opposite ways. They speed up with the
 * scroll and turn round when you scroll back up.
 */
export function initTapes(root) {
  const tracks = [...root.querySelectorAll('[data-tape]')];
  const item = (word) => `<span class="tape__word">${word}</span><i class="tape__mark" aria-hidden="true"></i>`;
  const half = Array.from({ length: 3 }, () => WORDS.map(item).join('')).join('');
  for (const track of tracks) track.innerHTML = `<span class="tape__half">${half}</span><span class="tape__half" aria-hidden="true">${half}</span>`;
  if (reducedMotion) return;

  const tapes = tracks.map((track) => ({ track, x: 0, way: track.dataset.reverse !== undefined ? 1 : -1, width: 0 }));
  const measure = () => tapes.forEach((tape) => (tape.width = tape.track.firstElementChild.offsetWidth));
  measure();
  addEventListener('resize', measure);
  document.fonts?.ready.then(measure);

  let visible = false;
  let heading = 1;
  let boost = 0;
  new IntersectionObserver(([entry]) => (visible = entry.isIntersecting)).observe(root);
  ScrollTrigger.create({ onUpdate: (self) => (heading = self.direction) });

  gsap.ticker.add((time, delta) => {
    if (!visible) return;
    const seconds = Math.min(delta, 50) / 1000;
    boost += (Math.min(Math.abs(scrollVelocity()) / 260, 7) - boost) * 0.1;
    for (const tape of tapes) {
      tape.x += tape.way * heading * (46 + boost * 46) * seconds;
      if (tape.x <= -tape.width) tape.x += tape.width;
      if (tape.x > 0) tape.x -= tape.width;
      tape.track.style.transform = `translate3d(${tape.x.toFixed(2)}px, 0, 0)`;
    }
  });
}
