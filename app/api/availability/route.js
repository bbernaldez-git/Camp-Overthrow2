import { NextResponse } from 'next/server';
import { readTable } from '@/lib/sheets';
import { dayOfWeek, isDate, toMin, manilaNow } from '@/lib/time';

export const dynamic = 'force-dynamic';

export async function GET(req) {
  const date = new URL(req.url).searchParams.get('date');
  if (!isDate(date)) return NextResponse.json({ error: 'Invalid date' }, { status: 400 });
  try {
    const [bookings, schedule] = await Promise.all([readTable('Bookings'), readTable('Schedule')]);
    const live = bookings.filter((b) => b.date === date && b.status !== 'Cancelled');
    const now = manilaNow();
    const day = dayOfWeek(date);
    const classes = schedule
      .filter((c) => c.active.toUpperCase() !== 'FALSE' && Number(c.day) === day)
      .sort((a, b) => a.time.localeCompare(b.time))
      .map((c) => {
        const booked = live.filter((b) => b.classId === c.id).length;
        const capacity = Number(c.capacity) || 20;
        const past = date < now.date || (date === now.date && toMin(c.time) <= now.minutes);
        return { id: c.id, discipline: c.discipline, time: c.time, style: c.style, capacity, booked, left: Math.max(0, capacity - booked), past };
      });
    const busy = live
      .filter((b) => b.type === 'private')
      .map((b) => ({ start: toMin(b.startTime), end: toMin(b.startTime) + Number(b.durationMin || 60) }));
    return NextResponse.json({ classes, busy });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: 'Could not load availability' }, { status: 500 });
  }
}
