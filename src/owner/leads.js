import { describe, longDay } from '../data/booking.js';
import { SHOP, money, serviceById } from '../data/shop.js';

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

export function ago(at, now = Date.now()) {
  const gap = now - at;
  if (gap < MINUTE) return 'just now';
  if (gap < HOUR) return `${Math.round(gap / MINUTE)} min ago`;
  if (gap < DAY) return `${Math.round(gap / HOUR)} h ago`;
  if (gap < 2 * DAY) return 'yesterday';
  return `${Math.round(gap / DAY)} days ago`;
}

const dayBefore = (day) => {
  const before = new Date(day);
  before.setDate(before.getDate() - 1);
  return before.toLocaleDateString('en-GB', { weekday: 'long' });
};

/** The visitor's own booking, as the owner sees it. Its first steps tick off live, a moment apart. */
function yours(booking) {
  const said = describe(booking);
  return {
    id: 'yours',
    yours: true,
    example: booking.example,
    name: booking.name,
    at: booking.at,
    phone: booking.phone,
    service: said.service.name,
    barber: said.barber.name,
    barberId: said.barber.id,
    day: said.day,
    time: booking.time,
    minutes: said.service.minutes,
    when: said.when,
    total: said.total,
    source: 'Website',
    status: 'Booked',
    tone: 'good',
    next: `Reminder · ${dayBefore(said.day)} 6pm`,
    sms: said.text,
    timeline: [
      { text: 'Booked on the website', note: booking.anyBarber ? 'chose “anyone free”' : `chose ${said.barber.name}`, done: 0 },
      { text: 'Confirmation text sent', note: '2 seconds later · automatic', done: 2 },
      { text: `Added to ${said.barber.name}’s chair`, note: `${longDay(said.day)}, ${said.time}`, done: 3.4 },
      { text: `Sent to ${SHOP.owner}’s phone`, note: 'one notification, nothing to do', done: 4.6 },
      { text: 'Reminder text', note: `scheduled · ${dayBefore(said.day)} at 6pm` },
      { text: 'Review request', note: 'scheduled · two hours after the cut' },
      { text: '“Due a trim?” text', note: booking.rebook === false ? 'turned off by the customer' : 'scheduled · three weeks after the cut' },
    ],
  };
}

/** Everyone else this week: made-up leads that show where they come from and what happens to each. */
function others(now) {
  const at = (minutes) => now - minutes * MINUTE;
  const callumService = serviceById('cutbeard');
  return [
    {
      id: 'ellis',
      name: 'Ellis M.',
      at: at(9),
      service: 'Skin fade',
      barber: 'Dev',
      when: 'Sat · 10:30',
      source: 'Instagram',
      status: 'Booked',
      tone: 'good',
      next: 'Reminder · Friday 6pm',
      timeline: [
        { text: 'Messaged on Instagram: “got anything Saturday?”', note: '11.14pm, after closing', done: 0 },
        { text: 'Answered with Dev’s free times and a booking link', note: 'within a minute, at night', done: 0 },
        { text: 'Booked a skin fade with Dev, Saturday 10:30', note: '9 min ago', done: 0 },
        { text: 'Confirmation text sent', note: 'automatic', done: 0 },
        { text: 'Reminder text', note: 'scheduled · Friday at 6pm' },
      ],
    },
    {
      id: 'callum',
      name: 'Callum R.',
      at: at(34),
      phone: '07700 900 233',
      service: callumService.name,
      barber: 'Sully',
      when: 'Fri · 17:30',
      source: 'Missed call',
      status: 'Booked by AI',
      tone: 'ai',
      next: 'Reminder · Thursday 6pm',
      timeline: [
        { text: `Called while ${SHOP.owner} had a razor in his hand`, note: '34 min ago', done: 0 },
        { text: 'Answered by the AI receptionist', note: 'first ring', done: 0 },
        { text: 'Booked: cut & beard with Sully, Friday 5.30pm', note: 'on the call', done: 0 },
        { text: 'Confirmation text sent', note: 'as the call ended', done: 0 },
        { text: 'Reminder text', note: 'scheduled · Thursday at 6pm' },
      ],
      transcript: [
        ['AI', `${SHOP.name}, you’re through to the booking line. ${SHOP.owner}’s mid-shave, so I can help. What can I do for you?`],
        ['Caller', 'Can I get a cut and my beard done Friday after work?'],
        ['AI', `Of course. That’s a cut and beard, ${money(callumService.price)}, about an hour. Sully has 5.30 on Friday. Shall I put you in?`],
        ['Caller', 'Sully’s perfect, yeah.'],
        ['AI', 'Done. You’ll get a text now with the details, and a reminder on Thursday evening.'],
      ],
    },
    {
      id: 'priya',
      name: 'Priya N.',
      at: at(80),
      service: 'Kids’ cut',
      barber: 'Jade',
      when: 'Sat · 09:00',
      source: 'Google',
      status: 'Booked',
      tone: 'good',
      next: 'Reminder · Friday 6pm',
      timeline: [
        { text: 'Found you on Google Maps', note: '4.9 stars, 386 reviews', done: 0 },
        { text: 'Booked her son’s first haircut with Jade', note: 'added a note: “he’s nervous”', done: 0 },
        { text: 'Confirmation text sent', note: 'automatic', done: 0 },
        { text: 'Reminder text', note: 'scheduled · Friday at 6pm' },
      ],
    },
    {
      id: 'marcus',
      name: 'Marcus O.',
      at: at(60 * 5),
      service: 'Skin fade',
      barber: 'Dev',
      when: 'Today · walk-in',
      source: 'Walk-in queue',
      status: 'Cut done',
      tone: 'good',
      next: 'Review request sent',
      timeline: [
        { text: 'Joined the queue from his phone', note: 'from the tram stop · about 25 min wait', done: 0 },
        { text: '“Nearly your turn” text', note: 'automatic, ten minutes before', done: 0 },
        { text: 'In Dev’s chair', note: 'no waiting about in the shop', done: 0 },
        { text: 'Paid £32 on card', note: 'in the shop', done: 0 },
        { text: 'Review request sent', note: 'two hours after the cut', done: 0 },
      ],
    },
    {
      id: 'joe',
      name: 'Joe W.',
      at: at(60 * 20),
      service: 'Classic cut',
      barber: 'Jade',
      when: 'Thu · 18:00',
      source: 'Rebook text',
      status: 'Rebooked',
      tone: 'good',
      next: 'Reminder · Wednesday 6pm',
      timeline: [
        { text: 'Last cut with Jade', note: 'three weeks ago', done: 0 },
        { text: '“Due a trim?” text, with Jade’s free times', note: 'automatic', done: 0 },
        { text: 'Tapped Thursday 6pm in the text', note: 'yesterday', done: 0 },
        { text: 'Booked and confirmed', note: 'no calls, no back and forth', done: 0 },
      ],
    },
    {
      id: 'sam',
      name: 'Sam K.',
      at: at(60 * 27),
      service: 'Skin fade',
      barber: 'Dev',
      when: 'Asked a question',
      source: 'TikTok',
      status: 'Answered',
      tone: 'neutral',
      next: 'Follow-up · tomorrow',
      timeline: [
        { text: 'Saw Dev’s fade video on TikTok', note: '41k views', done: 0 },
        { text: 'Asked: “how much for a fade with a design?”', note: 'yesterday, 10.02pm', done: 0 },
        { text: 'Answered with the price and Dev’s free times', note: 'within a minute', done: 0 },
        { text: 'Follow-up message', note: 'scheduled · tomorrow' },
      ],
    },
    {
      id: 'tom',
      name: 'Tom H.',
      at: at(60 * 50),
      service: 'Hot towel shave',
      barber: 'Sully',
      when: 'Cut done',
      source: 'Google',
      status: 'Left 5 stars',
      tone: 'good',
      next: '“Due a trim?” · in 3 weeks',
      timeline: [
        { text: 'Hot towel shave with Sully', note: '2 days ago', done: 0 },
        { text: 'Review request sent', note: 'automatic', done: 0 },
        { text: 'Left five stars on Google', note: '“best forty minutes of my month”', done: 0 },
        { text: '“Due a trim?” text', note: 'scheduled · in three weeks' },
      ],
    },
  ];
}

export function buildLeads(booking, now = Date.now()) {
  return [yours(booking), ...others(now)];
}
