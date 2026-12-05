import '@fontsource/anton/400.css';
import '@fontsource/instrument-serif/400.css';
import '@fontsource/instrument-serif/400-italic.css';
import '@fontsource-variable/inter-tight/wght.css';
import '@fontsource-variable/jetbrains-mono/wght.css';
import './styles/base.css';
import './styles/site.css';

import { mediaUrl } from './data/shop.js';
import { Hero } from './hero/hero.js';
import { ScrollTrigger, fitText, fontsReady, gsap, lockScroll, startSmoothScroll } from './lib/motion.js';
import { initBarbers } from './sections/barbers.js';
import { initBoard } from './sections/board.js';
import { initBooking } from './sections/booking.js';
import { initShop } from './sections/shop.js';
import { initTapes } from './sections/tapes.js';
import { initVisit } from './sections/visit.js';
import { initWork } from './sections/work.js';
import { initCursor } from './ui/cursor.js';
import { Intro } from './ui/intro.js';
import { initNav } from './ui/nav.js';
import { personalisation, personalise } from './ui/personalise.js';
import { initReveals } from './ui/reveals.js';

/** The giant name in the footer fills the page's width exactly. */
function initFooter() {
  const word = document.querySelector('[data-footer-word]');
  const fit = () => fitText(word, word.parentElement.clientWidth - parseFloat(getComputedStyle(word.parentElement).paddingLeft) * 2);
  fit();
  addEventListener('resize', fit);
}

async function start() {
  scrollTo(0, 0);
  personalise(personalisation());
  startSmoothScroll();
  lockScroll(true);
  const intro = new Intro(document.querySelector('[data-intro]'));
  intro.show();

  // Picking a cut on the board, a barber in the carousel, or "book instead" on the queue card all
  // arrive at the booking with that choice already made.
  const booking = initBooking(document.querySelector('#book'));
  const onBook = (choice) => booking.preselect(choice);
  initShop(document.querySelector('#shop'), { onBook });
  initBoard(document.querySelector('#prices'), { onBook });
  initBarbers(document.querySelector('#barbers'), { onBook });
  initWork(document.querySelector('#work'));
  initVisit(document.querySelector('#visit'));
  initTapes(document.querySelector('[data-tapes]'));

  let hero = null;
  try {
    // film.json says how many frames the opening has and what to keep in view; `npm run media` writes it.
    const plan = await fetch(mediaUrl('hero/film.json')).then((response) => response.json());
    hero = new Hero(document.querySelector('[data-hero]'), plan);
    if (import.meta.env.DEV) window.strop = hero;
    await Promise.all([intro.until(() => hero.film.progress()), fontsReady()]);
  } catch (error) {
    console.error(error);
    await fontsReady();
  }

  initFooter();
  initNav();
  initReveals();
  initCursor();
  await intro.hide();
  gsap.to('[data-nav]', { autoAlpha: 1, duration: 1.2 });
  hero?.start();
  lockScroll(false);
  ScrollTrigger.refresh();
}

start();
