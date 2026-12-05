import { SplitText, ScrollTrigger, gsap, reducedMotion } from '../lib/motion.js';

/**
 * The page's entrances, set by attributes in the HTML:
 *   data-rise           a heading whose lines rise out of a mask
 *   data-fade           fades and lifts in
 *   data-reveal-media   a picture uncovered from the bottom, settling from a slight zoom
 *   data-parallax="8"   drifts by that many percent as it scrolls past
 *   data-count="4.9"    counts up to the number when it comes into view
 */
export function initReveals(scope = document) {
  if (reducedMotion) {
    scope.querySelectorAll('[data-count]').forEach((element) => (element.textContent = element.dataset.count));
    return;
  }

  scope.querySelectorAll('[data-rise]').forEach((heading) => {
    const split = SplitText.create(heading, { type: 'lines', mask: 'lines', linesClass: 'line' });
    gsap.from(split.lines, {
      yPercent: 118,
      duration: 1.3,
      stagger: 0.1,
      ease: 'expo.out',
      scrollTrigger: { trigger: heading, start: 'top 86%', once: true },
    });
  });

  ScrollTrigger.batch(scope.querySelectorAll('[data-fade]'), {
    start: 'top 90%',
    once: true,
    onEnter: (batch) => gsap.from(batch, { autoAlpha: 0, y: 28, duration: 1.2, stagger: 0.08, ease: 'expo.out', overwrite: true }),
  });

  scope.querySelectorAll('[data-reveal-media]').forEach((media) => {
    const inner = media.querySelector('img, video, canvas');
    gsap
      .timeline({ scrollTrigger: { trigger: media, start: 'top 88%', once: true } })
      .from(media, { clipPath: 'inset(100% 0% 0% 0%)', duration: 1.5, ease: 'expo.inOut' })
      .from(inner, { scale: 1.3, duration: 2, ease: 'expo.out' }, 0.1);
  });

  scope.querySelectorAll('[data-parallax]').forEach((element) => {
    const amount = Number(element.dataset.parallax) || 8;
    gsap.fromTo(
      element,
      { yPercent: -amount },
      { yPercent: amount, ease: 'none', scrollTrigger: { trigger: element.parentElement, start: 'top bottom', end: 'bottom top', scrub: true } },
    );
  });

  scope.querySelectorAll('[data-count]').forEach((element) => {
    const target = Number(element.dataset.count);
    const decimals = (element.dataset.count.split('.')[1] ?? '').length;
    const counter = { value: 0 };
    element.textContent = (0).toFixed(decimals);
    gsap.to(counter, {
      value: target,
      duration: 2.2,
      ease: 'expo.out',
      scrollTrigger: { trigger: element, start: 'top 90%', once: true },
      onUpdate: () => (element.textContent = counter.value.toFixed(decimals)),
    });
  });
}
