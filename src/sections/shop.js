import { saveQueue, loadQueue } from '../data/booking.js';
import { chairsNow, waitNow } from '../data/live.js';
import { SHOP, mediaUrl } from '../data/shop.js';
import { openState, shopNow } from '../data/time.js';
import { ScrollTrigger, gsap, reducedMotion } from '../lib/motion.js';

const DATE = new Intl.DateTimeFormat('en-GB', { timeZone: SHOP.timeZone, weekday: 'long', day: 'numeric', month: 'long' });

/** One split-flap digit: two still halves, and two leaves that fold over when the digit changes. */
function flap() {
  const el = document.createElement('span');
  el.className = 'flap';
  el.innerHTML = `
    <span class="flap__half flap__half--top"><b></b></span>
    <span class="flap__half flap__half--bottom"><b></b></span>
    <span class="flap__leaf flap__leaf--front"><b></b></span>
    <span class="flap__leaf flap__leaf--back"><b></b></span>`;
  const [top, bottom, front, back] = el.querySelectorAll('b');
  let value = '';
  return {
    el,
    set(next, animate = true) {
      if (next === value) return;
      const old = value || next;
      value = next;
      if (!animate || reducedMotion) {
        top.textContent = bottom.textContent = front.textContent = back.textContent = next;
        return;
      }
      top.textContent = next;
      bottom.textContent = old;
      front.textContent = old;
      back.textContent = next;
      gsap
        .timeline()
        .fromTo(front.parentElement, { rotationX: 0 }, { rotationX: -90, duration: 0.22, ease: 'power2.in' })
        .fromTo(back.parentElement, { rotationX: 90 }, { rotationX: 0, duration: 0.32, ease: 'bounce.out' })
        .call(() => (bottom.textContent = next));
    },
  };
}

/**
 * The shop, live: the time in Manchester on a split-flap clock, what each chair is doing, how long a
 * walk-in would wait, and a place in the queue taken from your phone.
 */
export function initShop(root, { onBook }) {
  const live = root.querySelector('[data-live]');
  const digits = Array.from({ length: 4 }, flap);
  const clockEl = live.querySelector('[data-clock]');
  clockEl.append(digits[0].el, digits[1].el, Object.assign(document.createElement('i'), { className: 'flap__colon' }), digits[2].el, digits[3].el);
  const status = live.querySelector('[data-live-status]');
  const date = live.querySelector('[data-live-date]');
  const chairs = live.querySelector('[data-chairs]');
  const waitEl = live.querySelector('[data-wait]');
  const waitNote = live.querySelector('[data-wait-note]');
  const open = live.querySelector('[data-queue-open]');
  const form = live.querySelector('[data-queue-form]');
  const doneEl = live.querySelector('[data-queue-done]');
  let lastMinute = -1;
  let shuffled = false;
  let state = null;

  function render() {
    const now = shopNow();
    if (now.minutes === lastMinute) return;
    lastMinute = now.minutes;
    const time = `${String(now.hour).padStart(2, '0')}${String(now.minute).padStart(2, '0')}`;
    [...time].forEach((digit, i) => digits[i].set(digit, shuffled));

    const shop = openState(now);
    status.textContent = shop.text;
    live.dataset.open = String(shop.open);
    date.textContent = DATE.format(new Date());

    const list = chairsNow(now);
    chairs.innerHTML = list
      .map(
        ({ barber, state: s, text, progress }) => `
        <li class="chair chair--${s}">
          <img class="chair__face" src="${mediaUrl(`faces/${barber.id}.webp`)}" alt="" width="48" height="48" />
          <p class="chair__who"><strong>${barber.name}</strong><em class="mono">Chair 0${barber.chair}</em></p>
          <p class="chair__state"><span class="pill pill--${s}">${text}</span>
            ${s === 'busy' ? `<i class="chair__bar" aria-hidden="true"><b style="transform:scaleX(${progress.toFixed(3)})"></b></i>` : ''}</p>
        </li>`,
      )
      .join('');

    state = waitNow(list, now);
    if (!state) {
      waitEl.textContent = 'Closed';
      waitNote.textContent = shop.text.replace('Closed · ', '').replace(/^./, (c) => c.toUpperCase());
      open.textContent = 'Book a chair instead';
    } else if (state.minutes === 0) {
      waitEl.textContent = 'No wait';
      waitNote.textContent = 'A chair is free right now. Come straight in.';
      open.textContent = 'Join the queue';
    } else {
      waitEl.textContent = `About ${state.minutes} min`;
      waitNote.textContent = state.ahead ? `${state.ahead} ahead of you in the queue` : 'Next chair is nearly free';
      open.textContent = 'Join the queue';
    }
    if (loadQueue()) showDone(loadQueue(), false);
  }

  // The digits spin through numbers the first time the board comes into view.
  render();
  if (!reducedMotion) {
    ScrollTrigger.create({
      trigger: live,
      start: 'top 80%',
      once: true,
      onEnter: () => {
        const now = shopNow();
        const time = `${String(now.hour).padStart(2, '0')}${String(now.minute).padStart(2, '0')}`;
        digits.forEach((digit, i) => {
          let step = 0;
          const spin = setInterval(() => {
            step += 1;
            if (step > 5 + i * 2) {
              clearInterval(spin);
              digit.set(time[i]);
            } else {
              digit.set(String((Number(time[i]) + step) % 10));
            }
          }, 120);
        });
        shuffled = true;
      },
    });
  } else {
    shuffled = true;
  }
  setInterval(render, 1000);

  // Joining the queue.
  open.addEventListener('click', () => {
    if (!state) return onBook();
    open.hidden = true;
    form.hidden = false;
    if (!reducedMotion) gsap.from(form, { autoAlpha: 0, y: 12, duration: 0.6, ease: 'expo.out' });
    form.elements.name.focus();
  });

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const name = form.elements.name.value.trim();
    const phone = form.elements.phone.value.trim();
    const error = form.querySelector('[data-queue-error]');
    if (!name) {
      error.textContent = 'Your name, so we can call you up.';
      return form.elements.name.focus();
    }
    if (phone.replace(/\D/g, '').length < 10) {
      error.textContent = 'A mobile, so we can text when it’s nearly your turn.';
      return form.elements.phone.focus();
    }
    error.textContent = '';
    const place = { name, phone, at: Date.now(), position: (state?.ahead ?? 0) + 1, wait: state?.minutes ?? 0 };
    saveQueue(place);
    showDone(place, true);
  });

  function showDone(place, animate) {
    open.hidden = true;
    form.hidden = true;
    doneEl.hidden = false;
    const first = place.name.split(/\s+/)[0];
    const minutes = Math.max(0, place.wait - Math.round((Date.now() - place.at) / 60_000));
    doneEl.innerHTML = `
      <strong>You’re in, ${escapeText(first)}. Number ${place.position}.</strong>
      <span>${minutes ? `About ${minutes} minutes. We’ll text you when your chair is ten minutes away, so grab a coffee on Thomas Street.` : 'Come straight in, a chair is waiting.'}</span>`;
    if (animate && !reducedMotion) gsap.from(doneEl, { autoAlpha: 0, y: 12, duration: 0.7, ease: 'expo.out' });
  }
}

const escapeText = (text) => String(text).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
