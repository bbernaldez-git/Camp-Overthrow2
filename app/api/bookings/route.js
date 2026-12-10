import { NextResponse } from 'next/server';
import { readTable, appendRow, newId, parseRates } from '@/lib/sheets';
import { isAdmin } from '@/lib/auth';
import { DISCIPLINES, PRIVATE, STATUSES, DAY_NAMES } from '@/lib/config';
import { dayOfWeek, isDate, isTime, toMin, manilaNow, privateSlots, addDays, fmt12 } from '@/lib/time';

export const dynamic = 'force-dynamic';
const bad = (error, status = 400) => NextResponse.json({ error }, { status });
const clean = (s, n = 200) => String(s ?? '').replace(/[\r\n\t]+/g, ' ').trim().slice(0, n);

export async function POST(req) {
  let b;
  try { b = await req.json(); } catch { return bad('Invalid request'); }
  if (b.website) return NextResponse.json({ ok: true }); // honeypot

  const admin = b.walkIn ? await isAdmin() : false;
  if (b.walkIn && !admin) return bad('Not authorised', 401);

  const name = clean(b.name, 80);
  const phone = clean(b.phone, 20).replace(/[^\d+\-\s()]/g, '');
  const email = clean(b.email, 120);
  const notes = clean(b.notes, 300);
  const type = b.type === 'group' ? 'group' : 'private';
  const disc = DISCIPLINES[b.discipline];
  if (name.length < 2) return bad('Please enter your name.');
  if (phone.replace(/\D/g, '').length < 7) return bad('Please enter a valid mobile number.');
  if (email && !/^\S+@\S+\.\S+$/.test(email)) return bad('That email address looks wrong.');
  if (!disc) return bad('Choose a discipline.');
  if (!isDate(b.date)) return bad('Choose a date.');

  const now = manilaNow();
  if (!admin) {
    if (b.date < now.date) return bad('That date has already passed.');
    if (b.date > addDays(now.date, PRIVATE.windowDays)) return bad('That date is too far ahead.');
  }

  try {
    const [bookings, schedule, rateRows] = await Promise.all([readTable('Bookings'), readTable('Schedule'), readTable('Rates')]);
    const rates = parseRates(rateRows);
    const member = !!b.member;
    const live = bookings.filter((x) => x.date === b.date && x.status !== 'Cancelled');
    let rec = { type, discipline: b.discipline, date: b.date, member: member ? 'Member' : 'Non-member' };
    let price;

    if (type === 'private') {
      const duration = Number(b.duration);
      if (!PRIVATE.durations.includes(duration)) return bad('Choose a session length.');
      if (!isTime(b.time)) return bad('Choose a start time.');
      const busy = live.filter((x) => x.type === 'private').map((x) => ({ start: toMin(x.startTime), end: toMin(x.startTime) + Number(x.durationMin || 60) }));
      const slot = privateSlots({ date: b.date, duration, busy, now, ignoreLead: admin }).find((s) => s.time === b.time);
      if (!slot) return bad('That time is outside our 1-on-1 hours.');
      if (!slot.available) return bad('Sorry, that time was just taken. Please pick another.', 409);
      const r = rates[`${b.discipline}_1on1`];
      if (!r) return bad('No rate set for this discipline.');
      price = Math.round(((member ? r.member : r.nonMember ?? r.member) * duration) / 60);
      rec = { ...rec, startTime: b.time, durationMin: duration, classId: '', classLabel: `1-on-1 ${disc.label}` };
    } else {
      if (!disc.group) return bad('That discipline has no group classes.');
      const cls = schedule.find((c) => c.id === b.classId && c.discipline === b.discipline && c.active.toUpperCase() !== 'FALSE');
      if (!cls || Number(cls.day) !== dayOfWeek(b.date)) return bad('That class doesn’t run on this date.');
      if (!admin && b.date === now.date && toMin(cls.time) <= now.minutes) return bad('That class has already started.');
      const taken = live.filter((x) => x.classId === cls.id);
      if (taken.length >= (Number(cls.capacity) || 20)) return bad('Sorry, this class is full.', 409);
      if (!admin && taken.some((x) => x.phone.replace(/\D/g, '') === phone.replace(/\D/g, ''))) return bad('You already booked this class with that number.', 409);
      const r = rates.group;
      price = member ? r.member : r.nonMember ?? r.member;
      rec = { ...rec, startTime: cls.time, durationMin: 60, classId: cls.id, classLabel: `${disc.label} group${cls.style ? ' (' + cls.style + ')' : ''}` };
    }

    const status = admin && STATUSES.includes(b.status) ? b.status : 'Pending';
    const booking = {
      id: newId('CO-'), createdAt: new Date().toISOString(), name, phone, email,
      ...rec, price, status, paid: 'FALSE', notes,
    };
    await appendRow('Bookings', booking);
    return NextResponse.json({ ok: true, booking: { ...booking, whenText: `${DAY_NAMES[dayOfWeek(b.date)]}, ${b.date} at ${fmt12(booking.startTime)}` } });
  } catch (e) {
    console.error(e);
    return bad('Something went wrong saving your booking. Please try again or message us on Facebook.', 500);
  }
}
