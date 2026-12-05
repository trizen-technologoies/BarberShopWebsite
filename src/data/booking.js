import { BARBERS, SHOP, barberById, money, serviceById } from './shop.js';
import { hhmm } from './time.js';

// The demo booking and queue place live only in the visitor's own browser, so the owner's side can
// show them back. Nothing is sent anywhere.
const BOOKING = 'strop:booking';
const QUEUE = 'strop:queue';

function save(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Private windows can refuse storage; the owner's side then shows an example instead.
  }
}

function load(key) {
  try {
    return JSON.parse(localStorage.getItem(key));
  } catch {
    return null;
  }
}

export const saveBooking = (booking) => save(BOOKING, booking);
export const loadBooking = () => {
  const saved = load(BOOKING);
  return saved && saved.name && saved.day && saved.service ? saved : null;
};
export const saveQueue = (place) => save(QUEUE, place);
export const loadQueue = () => {
  const saved = load(QUEUE);
  // A queue place only means anything on the day it was taken.
  return saved && saved.name && Date.now() - saved.at < 12 * 3600_000 ? saved : null;
};

/** A steady pseudo-random number from 0 to 1 for any text: the same text always gives the same number. */
export function steady(text) {
  let h = 2166136261;
  for (const char of text) {
    h ^= char.charCodeAt(0);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) / 4294967295;
}

export const dayKey = (day) =>
  `${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, '0')}-${String(day.getDate()).padStart(2, '0')}`;

export const fromKey = (key) => {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d, 12);
};

/** The next `count` days, starting tomorrow. The shop opens every day; barbers have days off. */
export function nextDays(count = 12, from = new Date()) {
  const days = [];
  const day = new Date(from.getFullYear(), from.getMonth(), from.getDate(), 12);
  for (let i = 0; i < count; i += 1) {
    day.setDate(day.getDate() + 1);
    days.push(new Date(day));
  }
  return days;
}

export const SLOT = 30; // minutes between start times

export const works = (barber, day) => !barber.off.includes(day.getDay());

/** Whether one half-hour of a barber's day is already booked: the same answer on every visit. */
export const isBooked = (barberId, day, minute) => steady(`${dayKey(day)}|${barberId}|${minute}`) < 0.44;

/** Whether a barber can take a service starting at `minute`: every half-hour it needs is free. */
function canTake(barber, day, minute, minutes) {
  const [, closes] = SHOP.hours[day.getDay()];
  if (!works(barber, day) || minute + minutes > closes * 60) return false;
  for (let m = minute; m < minute + minutes; m += SLOT) if (isBooked(barber.id, day, m)) return false;
  return true;
}

/**
 * Every start time on a day, for one barber or for "anyone": whether it is free, and (for anyone)
 * which barber would take it.
 */
export function times(barberId, day, minutes) {
  const [opens, closes] = SHOP.hours[day.getDay()];
  const list = [];
  const chairs = barberId === 'any' ? BARBERS : [barberById(barberId)];
  for (let minute = opens * 60; minute + Math.min(minutes, SLOT) <= closes * 60; minute += SLOT) {
    const taker = chairs.find((barber) => canTake(barber, day, minute, minutes));
    list.push({ minute, label: hhmm(minute), free: Boolean(taker), barber: taker?.id ?? null });
  }
  return list;
}

/** The first free start for a barber (or anyone) in the days ahead. */
export function nextFree(barberId, minutes, days = nextDays()) {
  for (const day of days) {
    const slot = times(barberId, day, minutes).find((time) => time.free);
    if (slot) return { day, ...slot };
  }
  return null;
}

const dayFormat = new Intl.DateTimeFormat('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
const longDayFormat = new Intl.DateTimeFormat('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });
export const shortDay = (day) => dayFormat.format(day);
export const longDay = (day) => longDayFormat.format(day);

/** "a skin fade", "the full works". */
export const withArticle = (service) =>
  service.name.startsWith('The ') ? service.name.toLowerCase() : `a ${service.name.toLowerCase()}`;

/** Everything the confirmation, the text and the owner's side say about a booking. */
export function describe(booking) {
  const service = serviceById(booking.service);
  const barber = barberById(booking.barber) ?? BARBERS[0];
  const day = fromKey(booking.day);
  const first = booking.name.trim().split(/\s+/)[0];
  const time = hhmm(booking.time);
  return {
    service,
    barber,
    day,
    first,
    time,
    when: `${shortDay(day)} · ${time}`,
    whenLong: `${longDay(day)} at ${time}`,
    total: money(service.price),
    text:
      `${SHOP.name}: Nice one, ${first}. You’re in ${barber.name}’s chair on ${longDay(day)} at ${time} ` +
      `for ${withArticle(service)} (${money(service.price)}). We’ll text you the day before. Reply C to change.`,
  };
}

/** A calendar file for the booking, so it can go straight into the visitor's own calendar. */
export function calendarFile(booking) {
  const said = describe(booking);
  const start = new Date(said.day);
  start.setHours(Math.floor(booking.time / 60), booking.time % 60, 0, 0);
  const end = new Date(start.getTime() + said.service.minutes * 60_000);
  const stamp = (date) =>
    `${date.getFullYear()}${String(date.getMonth() + 1).padStart(2, '0')}${String(date.getDate()).padStart(2, '0')}T` +
    `${String(date.getHours()).padStart(2, '0')}${String(date.getMinutes()).padStart(2, '0')}00`;
  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Strop//Demo by Trizen//EN',
    'BEGIN:VEVENT',
    `UID:${booking.at}@strop.example`,
    `DTSTAMP:${stamp(new Date())}`,
    `DTSTART;TZID=Europe/London:${stamp(start)}`,
    `DTEND;TZID=Europe/London:${stamp(end)}`,
    `SUMMARY:${said.service.name} with ${said.barber.name} at ${SHOP.name}`,
    `LOCATION:${SHOP.address.join(', ')}`,
    'DESCRIPTION:A demonstration booking. Nothing was booked.',
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n');
}
