import { dayKey, isBooked, loadBooking, loadQueue, longDay, nextFree, steady, works } from '../data/booking.js';
import { BARBERS, SHOP, mediaUrl, money, serviceById } from '../data/shop.js';
import { hhmm, shopNow } from '../data/time.js';
import { gsap, reducedMotion } from '../lib/motion.js';
import { ago, buildLeads } from './leads.js';

/** The visitor types their own name and number, so anything from them is escaped before showing. */
const escape = (text) =>
  String(text ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

const SOURCE = {
  Website: 'web',
  Google: 'google',
  Instagram: 'instagram',
  TikTok: 'tiktok',
  'Missed call': 'call',
  'Walk-in queue': 'queue',
  'Rebook text': 'rebook',
};

// This week's numbers before the visitor's own booking is added.
const WEEK = { bookings: 86, takings: 2754 };

// Made-up first names for the other bookings in the chairs, chosen steadily from the time slot.
const NAMES = ['Aaron', 'Bilal', 'Connor', 'Danny', 'Elliot', 'Femi', 'George', 'Harvey', 'Imran', 'Jack', 'Kofi', 'Liam', 'Mo', 'Nathan', 'Oscar', 'Reece', 'Sami', 'Theo', 'Will', 'Yusuf'];
const KINDS = ['fade', 'classic', 'beard', 'cutbeard', 'lineup', 'fade', 'towel'];

/** When nobody has booked in this browser yet, the owner's side shows this booking instead. */
function exampleBooking() {
  const free = nextFree('dev', 45);
  return {
    example: true,
    name: 'James Carter',
    phone: '07700 900123',
    service: 'fade',
    barber: 'dev',
    anyBarber: false,
    day: dayKey(free.day),
    time: free.minute,
    rebook: true,
    total: serviceById('fade').price,
    at: Date.now() - 40_000,
  };
}

function row(lead) {
  return `
    <tr class="${lead.yours ? 'is-yours' : ''}" data-lead="${lead.id}">
      <td class="leads__who">
        <button type="button" data-open="${lead.id}">${escape(lead.name)}</button>
        ${lead.yours ? '<span class="you">You</span>' : ''}
        <em>${ago(lead.at)}</em>
      </td>
      <td>${lead.service}</td>
      <td>${lead.barber}</td>
      <td>${escape(lead.when)}</td>
      <td><span class="source source--${SOURCE[lead.source]}">${lead.source}</span></td>
      <td><span class="status status--${lead.tone}">${lead.status}</span></td>
      <td class="leads__next">${lead.next}</td>
    </tr>`;
}

function details(lead) {
  const facts = [
    ['When', lead.when],
    ['Barber', lead.barber],
    ['Phone', lead.phone ?? 'Not given'],
    ['Came from', lead.source],
    ['Status', lead.status],
    ...(lead.total ? [['Total', lead.total]] : []),
  ];
  return `
    <header class="drawer__head">
      <p class="label">${lead.yours ? 'Your booking · ' : ''}${ago(lead.at)}</p>
      <h2 id="drawer-title">${escape(lead.name)}</h2>
      <p class="drawer__sub">${lead.service} · ${lead.barber}</p>
      <button type="button" class="drawer__close" data-close aria-label="Close">&times;</button>
    </header>
    <dl class="drawer__facts">
      ${facts.map(([term, value]) => `<div><dt>${term}</dt><dd>${escape(value)}</dd></div>`).join('')}
    </dl>
    <p class="label drawer__label">What happened</p>
    <ol class="timeline">
      ${lead.timeline
        .map(
          (step, i) =>
            `<li class="${step.done === undefined ? 'is-later' : 'is-done'}" data-step="${i}">
              <strong>${escape(step.text)}</strong><em>${escape(step.note)}</em>
            </li>`,
        )
        .join('')}
    </ol>
    ${lead.sms ? `<p class="label drawer__label">The text they got</p><p class="bubble">${escape(lead.sms)}</p>` : ''}
    ${
      lead.transcript
        ? `<p class="label drawer__label">The call</p>
           <div class="transcript">${lead.transcript
             .map(([who, line]) => `<p class="${who === 'AI' ? 'is-ai' : ''}"><b>${who}</b>${escape(line)}</p>`)
             .join('')}</div>`
        : ''
    }`;
}

/**
 * The chairs on the day of the visitor's booking: one column per barber, the day in half-hours.
 * Every other booking comes from the same steady availability the website offered, so the visitor's
 * slot is free here exactly as it was when they booked it.
 */
function chairs(yours) {
  const day = yours.day;
  const [opens, closes] = SHOP.hours[day.getDay()];
  const rows = (closes - opens) * 2;
  const top = (minute) => (minute - opens * 60) / 30 + 2;

  const hours = Array.from({ length: closes - opens + 1 }, (_, i) => opens + i)
    .slice(0, -1)
    .map((hour) => `<div class="chairs__hour" style="grid-row:${top(hour * 60)} / span 2">${hhmm(hour * 60)}</div>`)
    .join('');

  const columns = BARBERS.map((barber, column) => {
    const col = column + 2;
    const head = `
      <div class="chairs__head" style="grid-column:${col}">
        <img src="${mediaUrl(`faces/${barber.id}.webp`)}" alt="" width="40" height="40" />
        <p><strong>${barber.name}</strong><em>Chair 0${barber.chair}</em></p>
      </div>`;
    if (!works(barber, day)) {
      return `${head}<div class="chairs__off" style="grid-column:${col};grid-row:2 / span ${rows}">Day off</div>`;
    }
    // Merge each run of booked half-hours into appointments of up to an hour.
    const blocks = [];
    for (let minute = opens * 60; minute < closes * 60; minute += 30) {
      const mine = barber.id === yours.barberId && minute >= yours.time && minute < yours.time + yours.minutes;
      if (mine) continue;
      if (!isBooked(barber.id, day, minute)) continue;
      const last = blocks.at(-1);
      if (last && last.end === minute && last.end - last.start < 60) last.end += 30;
      else blocks.push({ start: minute, end: minute + 30 });
    }
    const others = blocks
      .map(({ start, end }) => {
        const seed = `${dayKey(day)}|${barber.id}|${start}`;
        const name = NAMES[Math.floor(steady(seed) * NAMES.length)];
        const kind = serviceById(end - start > 30 ? 'cutbeard' : KINDS[Math.floor(steady(`${seed}k`) * KINDS.length)]);
        return `<div class="slot" style="grid-column:${col};grid-row:${top(start)} / ${top(end)}"><strong>${name}</strong><em>${kind.name}</em></div>`;
      })
      .join('');
    const mine =
      barber.id === yours.barberId
        ? `<button type="button" class="slot slot--yours" data-open="yours" style="grid-column:${col};grid-row:${top(yours.time)} / ${top(yours.time + Math.max(30, Math.ceil(yours.minutes / 30) * 30))}">
             <strong>${escape(yours.name)} <span class="you">You</span></strong><em>${yours.service} · ${hhmm(yours.time)}</em>
           </button>`
        : '';
    return head + others + mine;
  }).join('');

  const lines = Array.from({ length: rows }, (_, i) => `<i class="chairs__line" style="grid-row:${i + 2}"></i>`).join('');
  return {
    title: longDay(day),
    html: `<div class="chairs__grid" style="grid-template-rows:auto repeat(${rows}, var(--slot))">${lines}${hours}${columns}</div>`,
  };
}

/**
 * The owner's side: a one-click login, then every booking and enquiry this week with the visitor's
 * own at the top. It opens by itself, and its first steps tick off live: the text, the chair, the
 * owner's phone. Then the chairs, with the visitor in theirs.
 */
export function initDashboard() {
  const booking = loadBooking() ?? exampleBooking();
  const leads = buildLeads(booking);
  const [yours] = leads;
  const byId = Object.fromEntries(leads.map((lead) => [lead.id, lead]));

  // The owner's day runs on Manchester time, like the website's clock.
  const { hour } = shopNow();
  document.querySelector('[data-part-of-day]').textContent = hour < 12 ? 'morning' : hour < 17 ? 'afternoon' : 'evening';
  document.querySelector('[data-today]').textContent = new Date().toLocaleDateString('en-GB', {
    timeZone: SHOP.timeZone,
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  });
  for (const el of document.querySelectorAll('[data-owner]')) el.textContent = SHOP.owner;
  document.querySelector('[data-stat="week"]').textContent = WEEK.bookings + 1;
  document.querySelector('[data-stat="takings"]').textContent = money(WEEK.takings + booking.total);
  document.querySelector('[data-count]').textContent = leads.length;
  document.querySelector('[data-example]').hidden = !booking.example;

  const queue = loadQueue();
  const queueEl = document.querySelector('[data-queue]');
  if (queue) {
    queueEl.hidden = false;
    queueEl.querySelector('[data-queue-text]').textContent = `${queue.name} joined the walk-in queue from their phone · number ${queue.position} · ${ago(queue.at)}. They’ll get a text when a chair is ten minutes away.`;
  }

  document.querySelector('[data-leads]').innerHTML = leads.map(row).join('');
  const day = chairs(yours);
  document.querySelector('[data-day]').textContent = day.title;
  document.querySelector('[data-chairs]').innerHTML = day.html;

  // Switching between bookings and the chairs.
  const tabs = [...document.querySelectorAll('[data-view]')];
  const panels = [...document.querySelectorAll('[data-panel]')];
  function show(view) {
    for (const tab of tabs) tab.toggleAttribute('aria-current', tab.dataset.view === view);
    for (const panel of panels) panel.hidden = panel.dataset.panel !== view;
    if (!reducedMotion) {
      gsap.from(`[data-panel="${view}"] .view__body > *`, { y: 18, autoAlpha: 0, duration: 0.7, ease: 'expo.out', stagger: 0.04 });
      if (view === 'chairs') gsap.from('.slot', { scaleY: 0.4, autoAlpha: 0, duration: 0.6, ease: 'expo.out', stagger: 0.012, transformOrigin: 'top' });
    }
  }
  for (const tab of tabs) tab.addEventListener('click', () => show(tab.dataset.view));

  // The drawer with one booking's story.
  const drawer = document.querySelector('[data-drawer]');
  const scrim = document.querySelector('[data-scrim]');
  let opener = null;
  const ticks = [];

  function open(lead, { live = false } = {}) {
    opener = document.activeElement;
    ticks.splice(0).forEach(clearTimeout);
    drawer.innerHTML = details(lead);
    drawer.setAttribute('aria-hidden', 'false');
    drawer.classList.add('is-open');
    scrim.classList.add('is-open');
    drawer.querySelector('[data-close]').focus({ preventScroll: true });
    if (!live || reducedMotion) return;
    // The visitor's booking plays out: each automatic step ticks off at the moment it would.
    lead.timeline.forEach((step, i) => {
      if (!step.done) return;
      const item = drawer.querySelector(`[data-step="${i}"]`);
      item.className = 'is-waiting';
      ticks.push(
        setTimeout(() => {
          item.className = 'is-done is-new';
          gsap.from(item, { x: -10, duration: 0.6, ease: 'expo.out' });
        }, step.done * 1000),
      );
    });
  }

  function close() {
    ticks.splice(0).forEach(clearTimeout);
    drawer.classList.remove('is-open');
    drawer.setAttribute('aria-hidden', 'true');
    scrim.classList.remove('is-open');
    opener?.focus?.({ preventScroll: true });
  }

  document.addEventListener('click', (event) => {
    const trigger = event.target.closest('[data-open]');
    if (trigger) return open(byId[trigger.dataset.open]);
    const cell = event.target.closest('tr[data-lead]');
    if (cell) return open(byId[cell.dataset.lead]);
    if (event.target.closest('[data-close]') || event.target === scrim) close();
  });
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && drawer.classList.contains('is-open')) close();
  });

  // The one-click login, then the dashboard comes in and opens the visitor's booking.
  const login = document.querySelector('[data-login]');
  const app = document.querySelector('[data-app]');
  document.querySelector('[data-login-form]').addEventListener('submit', (event) => {
    event.preventDefault();
    app.hidden = false;
    if (reducedMotion) {
      login.hidden = true;
    } else {
      gsap.to(login, { autoAlpha: 0, scale: 1.03, duration: 0.7, ease: 'power2.inOut', onComplete: () => (login.hidden = true) });
      gsap
        .timeline({ delay: 0.25 })
        .from('.side', { x: -30, autoAlpha: 0, duration: 0.9, ease: 'expo.out' })
        .from('.top, .stat, .notice:not([hidden])', { y: 24, autoAlpha: 0, duration: 0.9, ease: 'expo.out', stagger: 0.06 }, 0.1)
        .from('.leads tbody tr', { y: 16, autoAlpha: 0, duration: 0.7, ease: 'expo.out', stagger: 0.05 }, 0.35);
    }
    setTimeout(() => open(yours, { live: true }), reducedMotion ? 0 : 1600);
  });
  document.querySelector('[data-login-form] button').focus();
}
