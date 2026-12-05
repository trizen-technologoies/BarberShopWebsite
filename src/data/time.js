import { SHOP } from './shop.js';

// Everything about "now" is in Manchester time, wherever the visitor is.
const PARTS = new Intl.DateTimeFormat('en-GB', {
  timeZone: SHOP.timeZone,
  weekday: 'short',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hourCycle: 'h23',
});
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

/** The date and time in the shop's time zone, as plain numbers. */
export function shopNow(date = new Date()) {
  const p = Object.fromEntries(PARTS.formatToParts(date).map((part) => [part.type, part.value]));
  const hour = Number(p.hour) % 24;
  return {
    year: Number(p.year),
    month: Number(p.month),
    day: Number(p.day),
    weekday: WEEKDAYS.indexOf(p.weekday),
    hour,
    minute: Number(p.minute),
    second: Number(p.second),
    minutes: hour * 60 + Number(p.minute),
    key: `${p.year}-${p.month}-${p.day}`,
  };
}

/** 20 → "8pm", 9.5 → "9.30am". */
export function clock(hours) {
  const whole = Math.floor(hours);
  const minutes = Math.round((hours - whole) * 60);
  return `${whole % 12 || 12}${minutes ? `.${String(minutes).padStart(2, '0')}` : ''}${whole < 12 ? 'am' : 'pm'}`;
}

/** Minutes since midnight → "14:30". */
export const hhmm = (minutes) => `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;

/** Whether the shop is open now, and a line saying so. */
export function openState(now = shopNow()) {
  const [opens, closes] = SHOP.hours[now.weekday];
  const hours = now.minutes / 60;
  if (hours >= opens && hours < closes) {
    const left = closes * 60 - now.minutes;
    return { open: true, text: left <= 45 ? `Open · last chairs before ${clock(closes)}` : `Open now · until ${clock(closes)}` };
  }
  if (hours < opens) return { open: false, text: `Closed · opens ${clock(opens)} today` };
  return { open: false, text: `Closed · opens ${clock(SHOP.hours[(now.weekday + 1) % 7][0])} tomorrow` };
}

/** The opening hours, grouped into lines like "Mon–Fri 9am–8pm", Monday first. */
export function hourLines() {
  const names = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const order = [1, 2, 3, 4, 5, 6, 0];
  const lines = [];
  for (const day of order) {
    const [opens, closes] = SHOP.hours[day];
    const last = lines.at(-1);
    if (last && last.opens === opens && last.closes === closes) {
      last.days.push(day);
    } else {
      lines.push({ days: [day], opens, closes });
    }
  }
  return lines.map(({ days, opens, closes }) => ({
    days,
    label: days.length > 1 ? `${names[days[0]].slice(0, 3)} – ${names[days.at(-1)].slice(0, 3)}` : names[days[0]],
    hours: `${clock(opens)} – ${clock(closes)}`,
  }));
}
