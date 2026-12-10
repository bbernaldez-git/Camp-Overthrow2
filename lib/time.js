import { PRIVATE, TZ } from './config';

export const toMin = (t) => { const [h, m] = String(t).split(':').map(Number); return h * 60 + (m || 0); };
export const fromMin = (m) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;

export function fmt12(t) {
  const [h, m] = String(t).split(':').map(Number);
  return `${((h + 11) % 12) + 1}:${String(m || 0).padStart(2, '0')} ${h >= 12 ? 'PM' : 'AM'}`;
}

export function manilaNow() {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }).formatToParts(new Date());
  const g = (t) => parts.find((p) => p.type === t).value;
  return { date: `${g('year')}-${g('month')}-${g('day')}`, minutes: Number(g('hour')) * 60 + Number(g('minute')) };
}

export const dayOfWeek = (d) => new Date(d + 'T00:00:00Z').getUTCDay();
export function addDays(d, n) {
  const x = new Date(d + 'T00:00:00Z');
  x.setUTCDate(x.getUTCDate() + n);
  return x.toISOString().slice(0, 10);
}
export const isDate = (s) => /^\d{4}-\d{2}-\d{2}$/.test(s || '') && !isNaN(new Date(s + 'T00:00:00Z'));
export const isTime = (s) => /^([01]\d|2[0-3]):[0-5]\d$/.test(s || '');

export function prettyDate(d) {
  return new Date(d + 'T00:00:00Z').toLocaleDateString('en-PH', { weekday: 'short', month: 'short', day: 'numeric', timeZone: 'UTC' });
}

/** Start times for a 1-on-1 session. busy = [{start,end}] in minutes. */
export function privateSlots({ date, duration, busy = [], now = manilaNow(), ignoreLead = false }) {
  const out = [];
  if (PRIVATE.closedDays.includes(dayOfWeek(date)) || date < now.date) return out;
  const open = toMin(PRIVATE.open), close = toMin(PRIVATE.close);
  for (let s = open; s + duration <= close; s += PRIVATE.step) {
    const e = s + duration;
    const overlapping = busy.filter((b) => s < b.end && e > b.start).length;
    let available = overlapping < PRIVATE.capacity;
    if (!ignoreLead && date === now.date && s < now.minutes + PRIVATE.minLeadMinutes) available = false;
    out.push({ time: fromMin(s), available });
  }
  return out;
}
