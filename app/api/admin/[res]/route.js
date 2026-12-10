import { NextResponse } from 'next/server';
import { readTable, updateById, deleteById, appendRow, newId, sheetUrl } from '@/lib/sheets';
import { isAdmin } from '@/lib/auth';
import { STATUSES, DISCIPLINES } from '@/lib/config';

export const dynamic = 'force-dynamic';

const TABLE = { bookings: 'Bookings', schedule: 'Schedule', rates: 'Rates' };
const EDITABLE = {
  bookings: ['name', 'phone', 'email', 'date', 'startTime', 'durationMin', 'price', 'status', 'paid', 'notes', 'member'],
  schedule: ['discipline', 'day', 'time', 'style', 'capacity', 'active'],
  rates: ['label', 'member', 'nonMember'],
};
const strip = ({ _row, ...rest }) => rest;
const pick = (res, o) => Object.fromEntries(Object.entries(o || {}).filter(([k]) => EDITABLE[res].includes(k)).map(([k, v]) => [k, String(v ?? '')]));

async function guard(params) {
  const { res } = await params;
  if (!TABLE[res]) return { err: NextResponse.json({ error: 'Not found' }, { status: 404 }) };
  if (!(await isAdmin())) return { err: NextResponse.json({ error: 'Unauthorised' }, { status: 401 }) };
  return { res, tab: TABLE[res] };
}
const fail = (e) => { console.error(e); return NextResponse.json({ error: 'Google Sheets error. Check your env vars and that the sheet is shared with the service account.' }, { status: 500 }); };

export async function GET(_req, { params }) {
  const g = await guard(params); if (g.err) return g.err;
  try {
    const rows = (await readTable(g.tab)).map(strip);
    return NextResponse.json({ rows, ...(g.res === 'bookings' ? { sheetUrl: sheetUrl() } : {}) });
  } catch (e) { return fail(e); }
}

export async function POST(req, { params }) { // only schedule rows are created here (bookings use /api/bookings)
  const g = await guard(params); if (g.err) return g.err;
  if (g.res !== 'schedule') return NextResponse.json({ error: 'Not allowed' }, { status: 405 });
  try {
    const body = pick('schedule', await req.json());
    if (!DISCIPLINES[body.discipline]) return NextResponse.json({ error: 'Invalid discipline' }, { status: 400 });
    const row = { capacity: '20', active: 'TRUE', style: '', ...body, id: newId('cls-').toLowerCase() };
    await appendRow('Schedule', row);
    return NextResponse.json({ ok: true, row });
  } catch (e) { return fail(e); }
}

export async function PATCH(req, { params }) {
  const g = await guard(params); if (g.err) return g.err;
  try {
    const { id, patch } = await req.json();
    const p = pick(g.res, patch);
    if (g.res === 'bookings' && p.status && !STATUSES.includes(p.status)) return NextResponse.json({ error: 'Invalid status' }, { status: 400 });
    const row = await updateById(g.tab, id, p);
    if (!row) return NextResponse.json({ error: 'Not found' }, { status: 404 });
    return NextResponse.json({ ok: true, row: strip(row) });
  } catch (e) { return fail(e); }
}

export async function DELETE(req, { params }) {
  const g = await guard(params); if (g.err) return g.err;
  if (g.res === 'rates') return NextResponse.json({ error: 'Not allowed' }, { status: 405 });
  try {
    const { id } = await req.json();
    const ok = await deleteById(g.tab, id);
    return NextResponse.json({ ok }, { status: ok ? 200 : 404 });
  } catch (e) { return fail(e); }
}
