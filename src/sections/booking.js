import { calendarFile, dayKey, describe, fromKey, nextDays, nextFree, saveBooking, shortDay, times, works } from '../data/booking.js';
import { BARBERS, SERVICES, barberById, duration, mediaUrl, money, serviceById } from '../data/shop.js';
import { ScrollTrigger, gsap, reducedMotion, scrollToTarget } from '../lib/motion.js';

const STEPS = 4;

const radio = (name, value, checked, body, disabled = false) => `
  <label class="option${disabled ? ' is-off' : ''}">
    <input type="radio" name="${name}" value="${value}"${checked ? ' checked' : ''}${disabled ? ' disabled' : ''} />
    <span class="option__body">${body}</span>
  </label>`;

const weekday = (day) => day.toLocaleDateString('en-GB', { weekday: 'short' });

/**
 * The booking, in four steps: the service, the barber, a day and a time, then a name and a mobile.
 * Picking on the board or in the barbers carousel arrives here already chosen. Picking a service or
 * a barber moves on by itself, so booking really does take thirty seconds. Confirming shows the
 * text the customer would get, and keeps the booking in this browser for the owner's side.
 */
export function initBooking(root) {
  const wizard = root.querySelector('[data-wizard]');
  const form = root.querySelector('[data-book-form]');
  const panels = [...form.querySelectorAll('[data-step]')];
  const tabs = [...wizard.querySelectorAll('[data-tab]')];
  const bar = wizard.querySelector('[data-progress-bar]');
  const back = form.querySelector('[data-back]');
  const next = form.querySelector('[data-next]');
  const counter = form.querySelector('[data-step-count]');
  const error = form.querySelector('[data-book-error]');
  const servicesEl = form.querySelector('[data-services]');
  const barbersEl = form.querySelector('[data-barbers]');
  const daysEl = form.querySelector('[data-days]');
  const timesEl = form.querySelector('[data-times]');
  const booked = root.querySelector('[data-booked]');
  const body = root.querySelector('[data-book-body]');
  const ticket = Object.fromEntries([...root.querySelectorAll('[data-ticket]')].map((el) => [el.dataset.ticket, el]));
  const days = nextDays(12);

  const state = { step: 0, reached: 0, service: 'fade', barber: 'any', day: null, time: null, taker: null };
  const minutes = () => serviceById(state.service).minutes;

  function renderServices() {
    servicesEl.innerHTML = SERVICES.map((service) =>
      radio('service', service.id, service.id === state.service, `<strong>${service.name}</strong><em class="mono">${duration(service.minutes)}</em><b>${money(service.price)}</b>`),
    ).join('');
  }

  function renderBarbers() {
    const soonest = nextFree('any', minutes(), days);
    const any = radio(
      'barber',
      'any',
      state.barber === 'any',
      `<span class="option__pole" aria-hidden="true"></span><strong>Anyone free</strong><em class="mono">Soonest chair</em>` +
        `<small>${soonest ? `${shortDay(soonest.day)}, ${soonest.label}` : 'Fully booked'}</small>`,
    );
    barbersEl.innerHTML =
      any +
      BARBERS.map((barber) => {
        const free = nextFree(barber.id, minutes(), days);
        return radio(
          'barber',
          barber.id,
          barber.id === state.barber,
          `<img class="option__face" src="${mediaUrl(`faces/${barber.id}.webp`)}" alt="" width="56" height="56" />` +
            `<strong>${barber.name}</strong><em class="mono">${barber.role.split(' · ').at(-1)}</em>` +
            `<small>${free ? `Next free · ${shortDay(free.day)}, ${free.label}` : 'Fully booked'}</small>`,
        );
      }).join('');
  }

  function renderDays() {
    const barber = state.barber === 'any' ? null : barberById(state.barber);
    const info = days.map((day) => {
      const off = barber && !works(barber, day);
      const free = off ? 0 : times(state.barber, day, minutes()).filter((time) => time.free).length;
      return { day, key: dayKey(day), off, free };
    });
    if (!info.some((d) => d.key === state.day && d.free)) state.day = info.find((d) => d.free)?.key ?? null;
    daysEl.innerHTML = info
      .map(({ day, key, off, free }) =>
        radio('day', key, key === state.day, `<em class="mono">${weekday(day)}</em><strong>${day.getDate()}</strong><small>${off ? 'Off' : free ? `${free} free` : 'Full'}</small>`, off || !free),
      )
      .join('');
  }

  function renderTimes() {
    if (!state.day) {
      timesEl.innerHTML = '<p class="times__none">No free chairs in the next twelve days. Try another barber.</p>';
      state.time = null;
      return;
    }
    const list = times(state.barber, fromKey(state.day), minutes());
    if (!list.some((t) => t.minute === state.time && t.free)) state.time = list.find((t) => t.free)?.minute ?? null;
    state.taker = list.find((t) => t.minute === state.time)?.barber ?? null;
    const groups = [
      ['Morning', list.filter((t) => t.minute < 720)],
      ['Afternoon', list.filter((t) => t.minute >= 720 && t.minute < 1020)],
      ['Evening', list.filter((t) => t.minute >= 1020)],
    ].filter(([, group]) => group.length);
    timesEl.innerHTML = groups
      .map(
        ([label, group]) =>
          `<div class="times__group"><p class="label">${label}</p><div class="times__list">${group
            .map((t) => radio('time', t.minute, t.minute === state.time, `<strong>${t.label}</strong>`, !t.free))
            .join('')}</div></div>`,
      )
      .join('');
  }

  function renderTicket() {
    const service = serviceById(state.service);
    const taker = barberById(state.barber === 'any' ? state.taker : state.barber);
    ticket.service.textContent = service.name;
    ticket.barber.textContent = state.barber === 'any' ? `Anyone free${taker ? ` · ${taker.name}` : ''}` : taker.name;
    ticket.when.textContent = state.day && state.time !== null ? `${shortDay(fromKey(state.day))} · ${String(Math.floor(state.time / 60)).padStart(2, '0')}:${String(state.time % 60).padStart(2, '0')}` : 'Pick a time';
    ticket.length.textContent = duration(service.minutes);
    ticket.total.textContent = money(service.price);
  }

  function renderAll() {
    renderServices();
    renderBarbers();
    renderDays();
    renderTimes();
    renderTicket();
  }

  function go(step) {
    const from = state.step;
    state.step = Math.max(0, Math.min(STEPS - 1, step));
    state.reached = Math.max(state.reached, state.step);
    error.textContent = '';
    const incoming = panels[state.step];
    if (from !== state.step || incoming.hidden) {
      const way = state.step >= from ? 1 : -1;
      // Whatever is on show (even half-way through a change, if the steps are clicked quickly) leaves.
      gsap.killTweensOf(panels);
      const showing = panels.filter((panel) => !panel.hidden && panel !== incoming);
      const enter = () => {
        incoming.hidden = false;
        if (reducedMotion) return;
        gsap.fromTo(incoming, { autoAlpha: 0, x: 28 * way }, { autoAlpha: 1, x: 0, duration: 0.6, ease: 'expo.out' });
        gsap.from(incoming.querySelectorAll('.option, .field, .toggle'), { autoAlpha: 0, y: 14, duration: 0.6, stagger: 0.025, ease: 'expo.out' });
      };
      const leave = () => showing.forEach((panel) => {
        panel.hidden = true;
        gsap.set(panel, { clearProps: 'all' });
      });
      if (reducedMotion || !showing.length) {
        leave();
        enter();
      } else {
        gsap.to(showing, { autoAlpha: 0, x: -28 * way, duration: 0.22, ease: 'power2.in', onComplete: () => (leave(), enter()) });
      }
    }
    tabs.forEach((tab, i) => {
      tab.setAttribute('aria-selected', String(i === state.step));
      tab.dataset.done = String(i < state.step);
      tab.disabled = i > state.reached;
    });
    bar.style.transform = `scaleX(${(state.step + 1) / STEPS})`;
    counter.textContent = `Step ${state.step + 1} of ${STEPS}`;
    back.hidden = state.step === 0;
    next.querySelector('span').textContent = state.step === STEPS - 1 ? 'Confirm booking' : 'Continue';
  }

  form.addEventListener('change', (event) => {
    const { name, value } = event.target;
    if (name === 'service') {
      state.service = value;
      renderBarbers();
      renderDays();
      renderTimes();
    } else if (name === 'barber') {
      state.barber = value;
      renderDays();
      renderTimes();
    } else if (name === 'day') {
      state.day = value;
      renderTimes();
    } else if (name === 'time') {
      state.time = Number(value);
      state.taker = times(state.barber, fromKey(state.day), minutes()).find((t) => t.minute === state.time)?.barber ?? null;
    } else return;
    renderTicket();
    // Choosing a service or a barber is the whole step, so it moves on by itself.
    if ((name === 'service' && state.step === 0) || (name === 'barber' && state.step === 1)) setTimeout(() => go(state.step + 1), 320);
  });

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    if (state.step < STEPS - 1) {
      if (state.step === 2 && state.time === null) return fail('Pick a time that’s free.', timesEl);
      return go(state.step + 1);
    }
    confirm();
  });
  back.addEventListener('click', () => go(state.step - 1));
  tabs.forEach((tab, i) => tab.addEventListener('click', () => i <= state.reached && go(i)));

  function fail(message, field) {
    error.textContent = message;
    field?.focus?.();
    if (!reducedMotion) gsap.fromTo(error, { x: -6 }, { x: 0, duration: 0.5, ease: 'elastic.out(1, 0.3)' });
  }

  function confirm() {
    const name = form.elements.name.value.trim();
    const phone = form.elements.phone.value.trim();
    if (!name) return fail('Just your name, and you’re booked in.', form.elements.name);
    if (phone.replace(/\D/g, '').length < 10) return fail('A mobile number, so we can text to confirm.', form.elements.phone);
    if (state.time === null) return fail('Pick a time that’s free.', null);
    const booking = {
      service: state.service,
      barber: state.barber === 'any' ? state.taker : state.barber,
      anyBarber: state.barber === 'any',
      day: state.day,
      time: state.time,
      name,
      phone,
      email: form.elements.email.value.trim(),
      rebook: form.elements.rebook.checked,
      total: serviceById(state.service).price,
      at: Date.now(),
    };
    saveBooking(booking);
    showBooked(booking);
  }

  let icsUrl = null;
  function showBooked(booking) {
    const said = describe(booking);
    booked.querySelector('[data-booked-name]').textContent = `${said.first}.`;
    booked.querySelector('[data-booked-when]').textContent = `${said.service.name} with ${said.barber.name} · ${said.whenLong} · ${said.total}`;
    const sms = booked.querySelector('[data-sms]');
    const typing = booked.querySelector('[data-typing]');
    sms.textContent = said.text;
    booked.querySelector('[data-phone-time]').textContent = new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
    if (icsUrl) URL.revokeObjectURL(icsUrl);
    icsUrl = URL.createObjectURL(new Blob([calendarFile(booking)], { type: 'text/calendar' }));
    booked.querySelector('[data-ics]').href = icsUrl;

    body.classList.add('is-booked');
    booked.hidden = false;
    ScrollTrigger.refresh();
    scrollToTarget(body, { offset: -100 });
    booked.querySelector('h3').focus({ preventScroll: true });
    if (reducedMotion) {
      typing.hidden = true;
      sms.hidden = false;
      return;
    }
    typing.hidden = false;
    sms.hidden = true;
    gsap
      .timeline()
      .from(booked.querySelectorAll('[data-booked-rise]'), { y: 30, autoAlpha: 0, duration: 1, ease: 'expo.out', stagger: 0.08 })
      .from(booked.querySelector('.phone'), { y: 80, rotation: 4, autoAlpha: 0, duration: 1.3, ease: 'expo.out' }, 0.1)
      .call(() => {
        typing.hidden = true;
        sms.hidden = false;
      }, null, 1.9)
      .from(sms, { y: 12, scale: 0.94, autoAlpha: 0, duration: 0.6, ease: 'back.out(1.6)', transformOrigin: 'left bottom' }, 1.9);
  }

  root.querySelector('[data-book-again]').addEventListener('click', () => {
    body.classList.remove('is-booked');
    booked.hidden = true;
    ScrollTrigger.refresh();
    go(2);
    scrollToTarget(body, { offset: -100 });
  });

  renderAll();
  go(0);

  return {
    /** Arriving from the board or a barber's card: that service and that barber, already chosen. */
    preselect({ service, barber } = {}) {
      if (service) state.service = service;
      if (barber) state.barber = barber;
      if (body.classList.contains('is-booked')) {
        body.classList.remove('is-booked');
        booked.hidden = true;
      }
      renderAll();
      const step = barber ? 2 : service ? 1 : 0;
      state.reached = Math.max(state.reached, step);
      go(step);
      ScrollTrigger.refresh();
      // Straight to the steps, just under the bar along the top.
      scrollToTarget(body, { offset: -100, duration: 1.8 });
    },
  };
}
