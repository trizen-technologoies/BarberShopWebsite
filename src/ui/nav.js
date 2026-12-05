import { openState } from '../data/time.js';
import { ScrollTrigger, gsap, lockScroll, scrollToTarget } from '../lib/motion.js';

/**
 * The bar along the top: see-through over the film, solid once the page rises, tucked away while
 * scrolling down the page and back as soon as you scroll up. It carries a live open-or-closed dot.
 */
export function initNav() {
  const nav = document.querySelector('[data-nav]');
  const status = nav.querySelector('[data-nav-status]');

  const showStatus = () => {
    const state = openState();
    status.textContent = state.text.replace('Open now · ', 'Open · ');
    status.dataset.open = String(state.open);
  };
  showStatus();
  setInterval(showStatus, 30_000);

  ScrollTrigger.create({
    trigger: '[data-page]',
    start: 'top 72px',
    onToggle: (self) => nav.classList.toggle('is-solid', self.isActive),
  });
  ScrollTrigger.create({
    trigger: '[data-page]',
    start: 'top top',
    end: 'max',
    onUpdate: (self) => nav.classList.toggle('is-tucked', self.direction === 1 && self.progress > 0.01 && !nav.dataset.open),
    onLeaveBack: () => nav.classList.remove('is-tucked'),
  });

  initSheet(nav);
  initLinks();
}

/** Every in-page link glides to its section instead of jumping. */
function initLinks() {
  document.addEventListener('click', (event) => {
    const link = event.target.closest('a[data-go]');
    if (!link) return;
    const target = link.getAttribute('href');
    if (!target?.startsWith('#')) return;
    event.preventDefault();
    scrollToTarget(target === '#top' ? 0 : target, { duration: 1.8 });
  });
}

/** On phones, the menu button opens a full-screen list of the sections. */
function initSheet(nav) {
  const toggle = nav.querySelector('[data-menu-toggle]');
  const sheet = document.querySelector('[data-sheet]');
  const label = toggle.querySelector('.visually-hidden');
  const links = [...sheet.querySelectorAll('a')];
  let open = false;

  const set = (value) => {
    if (value === open) return;
    open = value;
    toggle.setAttribute('aria-expanded', String(open));
    label.textContent = open ? 'Close the menu' : 'Open the menu';
    if (open) nav.dataset.open = 'true';
    else delete nav.dataset.open;
    lockScroll(open);
    gsap.killTweensOf([sheet, ...links]);
    if (open) {
      sheet.hidden = false;
      gsap.fromTo(sheet, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.35, ease: 'power2.out' });
      gsap.fromTo(links, { yPercent: 40, opacity: 0 }, { yPercent: 0, opacity: 1, duration: 0.8, stagger: 0.06, delay: 0.05, ease: 'expo.out' });
      links[0].focus({ preventScroll: true });
    } else {
      gsap.to(sheet, { autoAlpha: 0, duration: 0.3, ease: 'power2.in', onComplete: () => (sheet.hidden = true) });
    }
  };

  toggle.addEventListener('click', () => set(!open));
  sheet.addEventListener('click', (event) => {
    if (event.target.closest('a')) set(false);
  });
  addEventListener('keydown', (event) => {
    if (event.key === 'Escape') set(false);
  });
  matchMedia('(min-width: 900px)').addEventListener('change', (event) => event.matches && set(false));
}
