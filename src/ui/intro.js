import { SplitText, gsap, reducedMotion, wait } from '../lib/motion.js';

/**
 * The loader: the name rises between two closed shop doors while the film arrives, then the name
 * lifts away and the doors swing apart onto the film's first frame, which is the same pair of doors.
 */
export class Intro {
  constructor(root) {
    this.root = root;
    this.bar = root.querySelector('[data-intro-bar]');
    this.note = root.querySelector('[data-intro-note]');
    this.doors = root.querySelectorAll('[data-door]');
    this.letters = SplitText.create(root.querySelector('[data-intro-word]'), { type: 'chars', mask: 'chars' }).chars;
    this.started = performance.now();
  }

  show() {
    if (reducedMotion) return;
    gsap
      .timeline()
      .from(this.letters, { yPercent: 110, duration: 1.4, stagger: 0.07, ease: 'expo.out' }, 0.15)
      .from(this.note, { autoAlpha: 0, y: 10, duration: 1 }, 0.6);
  }

  progress(share) {
    gsap.to(this.bar, { scaleX: Math.max(0.04, share), duration: 0.4, overwrite: true });
  }

  /** Waits for `ready` (a function returning 0 to 1), at least `least` ms and at most `most` ms. */
  async until(ready, { least = 1800, most = 10000 } = {}) {
    await new Promise((resolve) => {
      const check = () => {
        const elapsed = performance.now() - this.started;
        const share = ready();
        this.progress(Math.max(share, Math.min(elapsed / 8000, 0.9)));
        if ((share >= 1 && elapsed > least) || elapsed > most) resolve();
        else setTimeout(check, 120);
      };
      check();
    });
  }

  async hide() {
    if (reducedMotion) {
      this.root.remove();
      return;
    }
    const [left, right] = this.doors;
    const timeline = gsap
      .timeline()
      .to(this.bar, { scaleX: 1, duration: 0.3 })
      .to(this.letters, { yPercent: -110, duration: 0.9, stagger: { each: 0.04, from: 'center' }, ease: 'power3.in' })
      .to([this.note, this.bar.parentElement], { autoAlpha: 0, duration: 0.4 }, '<')
      .to(left, { xPercent: -100, duration: 1.7, ease: 'expo.inOut' }, '-=0.2')
      .to(right, { xPercent: 100, duration: 1.7, ease: 'expo.inOut' }, '<')
      .to(this.root.querySelector('[data-intro-glow]'), { autoAlpha: 0, duration: 1 }, '<')
      .set(this.root, { display: 'none' });
    await wait(timeline.duration() * 1000 - 900);
  }
}
