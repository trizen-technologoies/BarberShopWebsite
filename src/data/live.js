import { steady } from './booking.js';
import { BARBERS, SHOP } from './shop.js';
import { clock, hhmm, shopNow } from './time.js';

/**
 * What each chair is doing right now, in Manchester time. Made up, but steady: the same minute
 * always gives the same answer, so a reload doesn't reshuffle the shop. Each barber's day runs in
 * 20-minute blocks, busy about two times in three.
 */
export function chairsNow(now = shopNow()) {
  const [opens, closes] = SHOP.hours[now.weekday];
  const open = now.minutes >= opens * 60 && now.minutes < closes * 60;
  const block = Math.floor(now.minutes / 20);
  return BARBERS.map((barber) => {
    const seed = `${now.key}|${barber.id}|${block}`;
    if (barber.off.includes(now.weekday)) return { barber, state: 'off', text: 'Day off' };
    if (!open) {
      return { barber, state: 'closed', text: now.minutes < opens * 60 ? `In at ${clock(opens)}` : 'Home for the night' };
    }
    if (steady(seed) >= 0.68) return { barber, state: 'free', text: 'Free now' };
    // The cut in the chair started a little before this block and takes 30 to 45 minutes.
    const start = block * 20 - Math.floor(steady(`${seed}|start`) * 20);
    const length = 30 + Math.floor(steady(`${seed}|length`) * 4) * 5;
    const freeAt = Math.max(start + length, now.minutes + 3);
    return {
      barber,
      state: 'busy',
      text: `In the chair · free ${hhmm(freeAt)}`,
      freeAt,
      progress: Math.min(0.97, Math.max(0.04, (now.minutes - start) / (freeAt - start))),
    };
  });
}

/** How long a walk-in would wait now, and how many are ahead. Null when nobody is cutting. */
export function waitNow(chairs, now = shopNow()) {
  const working = chairs.filter((chair) => chair.state === 'busy' || chair.state === 'free');
  if (!working.length) return null;
  const ahead = Math.floor(steady(`${now.key}|queue|${Math.floor(now.minutes / 15)}`) * 3);
  if (working.some((chair) => chair.state === 'free') && ahead === 0) return { minutes: 0, ahead: 0 };
  const soonest = Math.min(...working.map((chair) => (chair.state === 'free' ? now.minutes : chair.freeAt))) - now.minutes;
  const minutes = Math.round((soonest + (ahead * 35) / working.length) / 5) * 5;
  return { minutes: Math.max(5, minutes), ahead };
}
