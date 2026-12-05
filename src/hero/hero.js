import { SplitText, ScrollTrigger, clamp, finePointer, gsap, portrait, reducedMotion, scrollToTarget } from '../lib/motion.js';
import { FilmFrames } from './frames.js';

// The words over the film. Each line holds for a stretch of frames, so it stays on screen while you
// scroll through that part: the closed doors, the doors opening, the shop, and the clippers.
// `place` is top or bottom, `align` left, centre or right; `portrait` overrides both on phones.
const COPY = [
  { from: 0, to: 46, kicker: 'Strop · Barbers · Northern Quarter', title: 'Step<br /><em>inside.</em>', place: 'bottom', align: 'center', size: 'cover' },
  { from: 60, to: 116, title: 'No appointment?<br /><em>No problem.</em>', place: 'bottom', align: 'left' },
  { from: 128, to: 192, kicker: 'Sully · owner · thirty years on the clippers', title: 'Same hands<br /><em>since 2016.</em>', place: 'top', align: 'left' },
  { from: 206, to: 251, title: 'Short back.<br /><em>Sharp sides.</em>', place: 'bottom', align: 'left', actions: true },
];

// How the scroll moves through the film: [share of the scroll, frame]. The closed doors pass
// quickly, the doors opening and the walk through the shop take the most scrolling, and the last
// stretch holds still on the final frame so its words and buttons can be read.
const PACE = [
  [0, 0],
  [0.12, 46],
  [0.42, 118],
  [0.68, 196],
  [0.86, 251],
  [1, 251],
];

const paced = (progress, last) => {
  for (let i = 1; i < PACE.length; i++) {
    const [p1, f1] = PACE[i];
    if (progress <= p1) {
      const [p0, f0] = PACE[i - 1];
      return Math.min(last, f0 + ((f1 - f0) * (progress - p0)) / Math.max(p1 - p0, 1e-6));
    }
  }
  return last;
};

/** Which part of the picture to keep in view on a screen narrower than the film (see film.json). */
function focusAt(points, frame) {
  if (frame <= points[0][0]) return points[0][1];
  for (let i = 1; i < points.length; i++) {
    const [f1, v1] = points[i];
    if (frame <= f1) {
      const [f0, v0] = points[i - 1];
      return f1 - f0 > 1 ? v0 + ((v1 - v0) * (frame - f0)) / (f1 - f0) : v1;
    }
  }
  return points.at(-1)[1];
}

const timecode = (frame, fps) => {
  const seconds = Math.floor(frame / fps);
  return `00:00:${String(seconds).padStart(2, '0')}:${String(Math.round(frame) % fps).padStart(2, '0')}`;
};

/**
 * The opening: the film follows the scroll, forwards and backwards, with the stage pinned in place
 * (see .hero in site.css). Once the film ends, the page rises over its last frame like a sheet.
 */
export class Hero {
  constructor(root, plan) {
    this.root = root;
    this.plan = plan;
    this.last = plan.frames - 1;
    this.frame = root.querySelector('[data-frame]');
    this.depth = root.querySelector('[data-depth]');
    this.poster = root.querySelector('[data-poster]');
    this.copy = root.querySelector('[data-copy]');
    this.code = root.querySelector('[data-timecode]');
    this.bar = root.querySelector('[data-progress]');
    this.cue = root.querySelector('[data-cue]');
    this.film = new FilmFrames(root.querySelector('[data-film]'), plan);
    this.poster.src = this.film.url(0);
    this.target = 0;
    this.position = 0;
    this.lastTarget = 0;
    this.movedAt = 0;
    this.progress = 0;
    this.shown = -2;
    this.started = false;
    // With a touch screen the scroll comes in uneven steps from the finger, so the film eases after
    // it rather than jumping with each one; the mouse wheel is already smoothed (see motion.js).
    this.glide = finePointer ? 0 : 0.085;
    root.style.setProperty('--film-aspect', this.film.aspect.toFixed(4));
    // The frame hangs from the centre of the stage (GSAP owns its transform).
    gsap.set(this.frame, { xPercent: -50, yPercent: -50 });
    const measure = () => {
      this.frameWidth = this.frame.offsetWidth;
      this.frameHeight = this.frame.offsetHeight;
      this.placed = null;
    };
    measure();
    addEventListener('resize', measure);
    this.bindUi();
    gsap.ticker.add((time, delta) => this.tick(delta / 1000));
  }

  /** Ties the film to the scroll. Called once the intro has lifted. */
  start() {
    this.started = true;
    const update = (self) => {
      this.progress = self.progress;
      this.target = paced(self.progress, this.last);
    };
    ScrollTrigger.create({
      trigger: this.root,
      start: 'top top',
      // The film plays out while the stage is pinned, less the last screen, when the page rises over it.
      end: () => `+=${Math.max(1, this.root.offsetHeight - 2 * innerHeight)}`,
      onUpdate: update,
      onRefresh: update,
    });

    // As the page rises over the film, the film sinks back and darkens beneath it.
    if (!reducedMotion) {
      gsap.fromTo(
        this.depth,
        { scale: 1, '--dim': 0 },
        {
          scale: 0.9,
          '--dim': 0.75,
          ease: 'none',
          scrollTrigger: { trigger: '[data-page]', start: 'top bottom', end: 'top top', scrub: true },
        },
      );
    }

    // A slight drift with the pointer, as if the camera breathes.
    if (finePointer && !reducedMotion) {
      const x = gsap.quickTo(this.frame, 'xPercent', { duration: 1.4, ease: 'power3' });
      const y = gsap.quickTo(this.frame, 'yPercent', { duration: 1.4, ease: 'power3' });
      this.root.addEventListener('pointermove', (event) => {
        x(-50 + (event.clientX / innerWidth - 0.5) * -1.2);
        y(-50 + (event.clientY / innerHeight - 0.5) * -1.2);
      });
    }
  }

  /* ---------- Following the scroll ---------- */

  tick(delta) {
    const now = performance.now();
    if (Math.abs(this.target - this.lastTarget) > 1e-4) {
      this.lastTarget = this.target;
      this.movedAt = now;
    }
    // While the scroll moves, follow it; once it rests, settle on the nearest whole frame.
    const moving = now - this.movedAt <= 90;
    const goal = moving ? this.target : Math.round(this.target);
    const ease = moving ? (this.glide ? 1 - Math.exp(-delta / this.glide) : 1) : 0.3;
    this.position += (goal - this.position) * ease;
    if (Math.abs(goal - this.position) < 0.02) this.position = goal;
    const line = this.lineAt(this.position);
    // Without motion, the film shows one still per line rather than moving.
    const frame = reducedMotion && line >= 0 ? COPY[line].to : this.position;
    this.film.show(frame);
    this.follow(frame);
    if (!this.started) return;
    this.setWords(line);
    this.code.textContent = timecode(frame, this.plan.fps);
    this.bar.style.transform = `scaleX(${clamp(this.progress / 0.86, 0, 1).toFixed(4)})`;
    this.cue.classList.toggle('is-gone', this.progress > 0.015);
  }

  lineAt(frame) {
    const at = Math.round(frame);
    return COPY.findIndex((line) => at >= line.from && at <= line.to);
  }

  /** Centres the film and, on a screen narrower than it, keeps the shot's subject in view. */
  follow(frame) {
    const width = this.frameWidth;
    const spare = width - innerWidth;
    const focus = this.film.size === '-tall' ? 0.5 : focusAt(this.plan.focus, frame);
    const pan = spare > 1 ? clamp((0.5 - focus) * width, -spare / 2, spare / 2) : 0;
    const x = Math.round(pan * devicePixelRatio) / devicePixelRatio;
    if (this.placed === x) return;
    this.placed = x;
    gsap.set(this.frame, { x });
  }

  /* ---------- Words ---------- */

  setWords(index) {
    if (index === this.shown) return;
    this.shown = index;
    const copy = COPY[index];
    if (!copy) return this.hideCopy();
    this.showCopy(portrait() && copy.portrait ? { ...copy, ...copy.portrait } : copy);
  }

  showCopy({ kicker, title, place = 'bottom', align = 'left', size = 'large', actions = false }) {
    this.copyTween?.kill();
    this.split?.revert();
    Object.assign(this.copy.dataset, { place, align, size });
    this.copy.innerHTML =
      `${kicker ? `<p class="hero__kicker mono"><i></i><span>${kicker}</span></p>` : ''}<h2 class="hero__title">${title}</h2>` +
      (actions
        ? `<div class="hero__actions"><a class="button button--brass" href="#book" data-hero-go data-magnetic><span>Book a chair</span></a>` +
          `<a class="link" href="#prices" data-hero-go>See the prices</a></div>`
        : '');
    const heading = this.copy.querySelector('.hero__title');
    this.split = SplitText.create(heading, { type: 'lines', mask: 'lines', linesClass: 'line' });
    gsap.set(this.copy, { autoAlpha: 1, y: 0 });
    this.copyTween = gsap.timeline();
    if (kicker) {
      this.copyTween
        .from(this.copy.querySelector('.hero__kicker i'), { scaleX: 0, duration: 0.9, ease: 'power3.inOut' }, 0)
        .from(this.copy.querySelector('.hero__kicker span'), { opacity: 0, x: -12, duration: 0.7 }, 0.2);
    }
    this.copyTween.from(this.split.lines, { yPercent: 120, duration: 1, stagger: 0.09, ease: 'expo.out' }, 0);
    if (actions) this.copyTween.from(this.copy.querySelector('.hero__actions'), { autoAlpha: 0, y: 16, duration: 0.8 }, 0.35);
  }

  hideCopy() {
    this.copyTween?.kill();
    this.copyTween = gsap.to(this.copy, { autoAlpha: 0, y: -14, duration: 0.35, ease: 'power2.in' });
  }

  /* ---------- Buttons ---------- */

  bindUi() {
    this.root.querySelector('[data-skip-hero]').addEventListener('click', () => scrollToTarget('#shop', { duration: 2 }));
    this.copy.addEventListener('click', (event) => {
      const link = event.target.closest('[data-hero-go]');
      if (!link) return;
      event.preventDefault();
      scrollToTarget(link.getAttribute('href'), { duration: 2 });
    });
  }
}
