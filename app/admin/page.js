'use client';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { DISCIPLINES, DAY_NAMES, STATUSES, PRIVATE } from '@/lib/config';
import { fmt12, manilaNow, addDays, prettyDate, privateSlots, toMin } from '@/lib/time';

const peso = (n) => '₱' + Number(n || 0).toLocaleString('en-PH');
const api = async (res, method = 'GET', body) => {
  const r = await fetch(`/api/admin/${res}`, { method, headers: { 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(j.error || 'Request failed'), { status: r.status });
  return j;
};

export default function Admin() {
  const [authed, setAuthed] = useState(null);
  const [tab, setTab] = useState('bookings');
  const [bookings, setBookings] = useState([]);
  const [schedule, setSchedule] = useState([]);
  const [rates, setRates] = useState([]);
  const [sheetUrl, setSheetUrl] = useState('');
  const [toast, setToast] = useState('');

  const say = (m) => { setToast(m); setTimeout(() => setToast(''), 2500); };
  const load = useCallback(async () => {
    try {
      const [b, s, r] = await Promise.all([api('bookings'), api('schedule'), api('rates')]);
      setBookings(b.rows); setSheetUrl(b.sheetUrl); setSchedule(s.rows); setRates(r.rows); setAuthed(true);
    } catch (e) {
      if (e.status === 401) setAuthed(false); else { setAuthed(true); say(e.message); }
    }
  }, []);
  useEffect(() => { load(); }, [load]);

  if (authed === null) return <div className="adm"><p className="muted">Loading…</p></div>;
  if (!authed) return <Login onDone={load} />;

  return (
    <div className="adm">
      <header className="adm-head">
        <h1>Front desk</h1>
        <nav className="tabs">
          {[['bookings', 'Bookings'], ['schedule', 'Class schedule'], ['rates', 'Rates']].map(([k, l]) => (
            <button key={k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>{l}</button>
          ))}
        </nav>
        <div className="adm-actions">
          <button className="btn small ghost" onClick={load}>Refresh</button>
          {sheetUrl && <a className="btn small ghost" href={sheetUrl} target="_blank" rel="noopener noreferrer">Open Google Sheet</a>}
          <a className="btn small ghost" href="/">View site</a>
          <button className="btn small ghost" onClick={async () => { await fetch('/api/admin/login', { method: 'DELETE' }); setAuthed(false); }}>Log out</button>
        </div>
      </header>
      {toast && <div className="toast" role="status">{toast}</div>}
      {tab === 'bookings' && <Bookings rows={bookings} schedule={schedule} reload={load} say={say} />}
      {tab === 'schedule' && <Schedule rows={schedule} reload={load} say={say} />}
      {tab === 'rates' && <Rates rows={rates} reload={load} say={say} />}
    </div>
  );
}

function Login({ onDone }) {
  const [pw, setPw] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  return (
    <div className="adm login">
      <form className="panel" onSubmit={async (e) => {
        e.preventDefault(); setBusy(true); setErr('');
        const r = await fetch('/api/admin/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ password: pw }) });
        setBusy(false);
        if (r.ok) onDone(); else setErr('Wrong password.');
      }}>
        <h1>Front desk</h1>
        <label>Password<input type="password" autoFocus value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="current-password" /></label>
        {err && <p className="error" role="alert">{err}</p>}
        <button className="btn" disabled={busy || !pw}>Log in</button>
      </form>
    </div>
  );
}

/* ---------------- Bookings ---------------- */
function Bookings({ rows, schedule, reload, say }) {
  const [today, setToday] = useState('');
  const [range, setRange] = useState('today'); // today | tomorrow | upcoming | all | pick
  const [pick, setPick] = useState('');
  const [status, setStatus] = useState('');
  const [q, setQ] = useState('');
  const [edit, setEdit] = useState(null);
  const [walk, setWalk] = useState(false);
  useEffect(() => setToday(manilaNow().date), []);

  const list = useMemo(() => {
    if (!today) return [];
    return rows
      .filter((b) => {
        if (range === 'today') return b.date === today;
        if (range === 'tomorrow') return b.date === addDays(today, 1);
        if (range === 'upcoming') return b.date >= today;
        if (range === 'pick') return b.date === pick;
        return true;
      })
      .filter((b) => !status || b.status === status)
      .filter((b) => !q || `${b.name} ${b.phone} ${b.id}`.toLowerCase().includes(q.toLowerCase()))
      .sort((a, b) => (a.date + a.startTime).localeCompare(b.date + b.startTime));
  }, [rows, range, pick, status, q, today]);

  const stats = useMemo(() => ({
    today: rows.filter((b) => b.date === today && b.status !== 'Cancelled').length,
    pending: rows.filter((b) => b.status === 'Pending' && b.date >= today).length,
    unpaid: rows.filter((b) => b.date === today && b.paid !== 'TRUE' && !['Cancelled', 'No-show'].includes(b.status)).length,
    revenue: rows.filter((b) => b.date === today && b.paid === 'TRUE').reduce((n, b) => n + Number(b.price || 0), 0),
  }), [rows, today]);

  const patch = async (id, p, msg) => {
    try { await api('bookings', 'PATCH', { id, patch: p }); await reload(); say(msg || 'Saved'); } catch (e) { say(e.message); }
  };

  return (
    <>
      <div className="stats">
        <div><b>{stats.today}</b><span>Today’s bookings</span></div>
        <div><b>{stats.pending}</b><span>Waiting to confirm</span></div>
        <div><b>{stats.unpaid}</b><span>Unpaid today</span></div>
        <div><b>{peso(stats.revenue)}</b><span>Collected today</span></div>
      </div>

      <div className="filters">
        {[['today', 'Today'], ['tomorrow', 'Tomorrow'], ['upcoming', 'Upcoming'], ['all', 'All']].map(([k, l]) => (
          <button key={k} className={'chip' + (range === k ? ' on' : '')} onClick={() => setRange(k)}>{l}</button>
        ))}
        <input type="date" aria-label="Pick a date" value={pick} onChange={(e) => { setPick(e.target.value); setRange('pick'); }} />
        <select aria-label="Status" value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="">Any status</option>{STATUSES.map((s) => <option key={s}>{s}</option>)}
        </select>
        <input type="search" placeholder="Search name, phone, ref" value={q} onChange={(e) => setQ(e.target.value)} />
        <button className="btn small" onClick={() => setWalk(true)}>Add walk-in</button>
      </div>

      {list.length === 0 ? <p className="muted empty">No bookings for this view.</p> : (
        <div className="scroll">
          <table className="grid">
            <thead><tr><th>When</th><th>Who</th><th>Session</th><th>Price</th><th>Paid</th><th>Status</th><th></th></tr></thead>
            <tbody>
              {list.map((b) => (
                <tr key={b.id} className={'st-' + b.status.toLowerCase().replace(/\W/g, '')}>
                  <td><b>{fmt12(b.startTime)}</b><small>{prettyDate(b.date)}{b.type === 'private' ? ` · ${b.durationMin}m` : ''}</small></td>
                  <td><b>{b.name}</b><small><a href={`tel:${b.phone}`}>{b.phone}</a>{b.email && ` · ${b.email}`}</small>{b.notes && <small className="note">“{b.notes}”</small>}</td>
                  <td>{b.classLabel}<small>{b.member} · {b.id}</small></td>
                  <td>{peso(b.price)}</td>
                  <td><input type="checkbox" aria-label="Paid" checked={b.paid === 'TRUE'} onChange={(e) => patch(b.id, { paid: e.target.checked ? 'TRUE' : 'FALSE' }, e.target.checked ? 'Marked paid' : 'Marked unpaid')} /></td>
                  <td>
                    <select aria-label="Status" value={b.status} onChange={(e) => patch(b.id, { status: e.target.value }, `Marked ${e.target.value.toLowerCase()}`)}>
                      {STATUSES.map((s) => <option key={s}>{s}</option>)}
                    </select>
                  </td>
                  <td className="act">
                    {b.status === 'Pending' && <button className="btn small" onClick={() => patch(b.id, { status: 'Confirmed' }, 'Confirmed')}>Confirm</button>}
                    <button className="btn small ghost" onClick={() => setEdit(b)}>Edit</button>
                    <button className="btn small ghost danger" onClick={async () => {
                      if (!confirm(`Delete ${b.name}’s booking? This removes the row from the sheet.`)) return;
                      try { await api('bookings', 'DELETE', { id: b.id }); await reload(); say('Deleted'); } catch (e) { say(e.message); }
                    }}>Delete</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {edit && <EditModal b={edit} onClose={() => setEdit(null)} onSave={async (p) => { await patch(edit.id, p); setEdit(null); }} />}
      {walk && <WalkIn rows={rows} schedule={schedule} onClose={() => setWalk(false)} onDone={async () => { setWalk(false); await reload(); say('Booking added'); }} />}
    </>
  );
}

function EditModal({ b, onClose, onSave }) {
  const [f, setF] = useState({ name: b.name, phone: b.phone, date: b.date, startTime: b.startTime, durationMin: b.durationMin, price: b.price, notes: b.notes });
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  return (
    <Modal title={`Edit ${b.id}`} onClose={onClose}>
      <label>Name<input value={f.name} onChange={set('name')} /></label>
      <label>Phone<input value={f.phone} onChange={set('phone')} /></label>
      <div className="two-in">
        <label>Date<input type="date" value={f.date} onChange={set('date')} /></label>
        <label>Start time<input type="time" value={f.startTime} onChange={set('startTime')} /></label>
      </div>
      <div className="two-in">
        <label>Length (minutes)<input type="number" value={f.durationMin} onChange={set('durationMin')} /></label>
        <label>Price (₱)<input type="number" value={f.price} onChange={set('price')} /></label>
      </div>
      <label>Notes<textarea rows={2} value={f.notes} onChange={set('notes')} /></label>
      <p className="muted small">Moving a group booking to another day won’t change its class. Delete it and add a new walk-in instead.</p>
      <div className="row"><button className="btn ghost" onClick={onClose}>Cancel</button><button className="btn" onClick={() => onSave(f)}>Save changes</button></div>
    </Modal>
  );
}

function WalkIn({ rows, schedule, onClose, onDone }) {
  const [f, setF] = useState({ type: 'private', discipline: 'muaythai', date: '', time: '10:00', duration: 60, classId: '', name: '', phone: '', member: true, status: 'Confirmed', notes: '' });
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => setF((x) => ({ ...x, date: manilaNow().date })), []);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value });
  const dow = f.date ? new Date(f.date + 'T00:00:00Z').getUTCDay() : -1;
  const classes = schedule.filter((c) => c.discipline === f.discipline && Number(c.day) === dow && c.active.toUpperCase() !== 'FALSE');
  const busyIv = rows.filter((b) => b.date === f.date && b.type === 'private' && b.status !== 'Cancelled').map((b) => ({ start: toMin(b.startTime), end: toMin(b.startTime) + Number(b.durationMin || 60) }));
  const clash = f.type === 'private' && f.date && privateSlots({ date: f.date, duration: Number(f.duration), busy: busyIv, ignoreLead: true }).find((s) => s.time === f.time)?.available === false;

  return (
    <Modal title="Add walk-in or phone booking" onClose={onClose}>
      <div className="two-in">
        <label>Type<select value={f.type} onChange={set('type')}><option value="private">1-on-1</option><option value="group">Group class</option></select></label>
        <label>Discipline<select value={f.discipline} onChange={set('discipline')}>{Object.entries(DISCIPLINES).filter(([, v]) => f.type === 'private' || v.group).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}</select></label>
      </div>
      <div className="two-in">
        <label>Date<input type="date" value={f.date} onChange={set('date')} /></label>
        {f.type === 'private'
          ? <label>Start time<input type="time" step={PRIVATE.step * 60} value={f.time} onChange={set('time')} /></label>
          : <label>Class<select value={f.classId} onChange={set('classId')}><option value="">Choose…</option>{classes.map((c) => <option key={c.id} value={c.id}>{fmt12(c.time)} {c.style}</option>)}</select></label>}
      </div>
      {f.type === 'private' && (
        <label>Length<select value={f.duration} onChange={set('duration')}>{PRIVATE.durations.map((d) => <option key={d} value={d}>{d} minutes</option>)}</select></label>
      )}
      {clash && <p className="error">That time overlaps another 1-on-1. Pick a different time.</p>}
      <div className="two-in">
        <label>Name<input value={f.name} onChange={set('name')} /></label>
        <label>Mobile<input value={f.phone} onChange={set('phone')} /></label>
      </div>
      <div className="two-in">
        <label>Status<select value={f.status} onChange={set('status')}>{STATUSES.map((s) => <option key={s}>{s}</option>)}</select></label>
        <label className="check"><input type="checkbox" checked={f.member} onChange={set('member')} /> Member rate</label>
      </div>
      <label>Notes<input value={f.notes} onChange={set('notes')} /></label>
      {err && <p className="error" role="alert">{err}</p>}
      <div className="row">
        <button className="btn ghost" onClick={onClose}>Cancel</button>
        <button className="btn" disabled={busy || clash} onClick={async () => {
          setBusy(true); setErr('');
          const r = await fetch('/api/bookings', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...f, walkIn: true, duration: Number(f.duration) }) });
          const j = await r.json(); setBusy(false);
          if (r.ok) onDone(); else setErr(j.error);
        }}>Add booking</button>
      </div>
    </Modal>
  );
}

/* ---------------- Schedule ---------------- */
function Schedule({ rows, reload, say }) {
  const [adding, setAdding] = useState(false);
  const sorted = [...rows].sort((a, b) => a.discipline.localeCompare(b.discipline) || ((Number(a.day) + 5) % 7) - ((Number(b.day) + 5) % 7));
  return (
    <>
      <p className="muted">Group classes shown on the booking page. Untick “Active” to pause a class without deleting it (holidays, no coach).</p>
      <div className="scroll">
        <table className="grid">
          <thead><tr><th>Discipline</th><th>Day</th><th>Time</th><th>Gi / No Gi</th><th>Capacity</th><th>Active</th><th></th></tr></thead>
          <tbody>
            {sorted.map((c) => <SchedRow key={c.id + c.discipline + c.day + c.time + c.style + c.capacity + c.active} c={c} reload={reload} say={say} />)}
            {adding && <SchedRow c={{ id: '', discipline: 'muaythai', day: '2', time: '17:00', style: '', capacity: '20', active: 'TRUE' }} isNew reload={async () => { setAdding(false); await reload(); }} say={say} />}
          </tbody>
        </table>
      </div>
      {!adding && <button className="btn" onClick={() => setAdding(true)}>Add class</button>}
    </>
  );
}

function SchedRow({ c, isNew, reload, say }) {
  const [f, setF] = useState(c);
  const dirty = isNew || JSON.stringify(f) !== JSON.stringify(c);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.type === 'checkbox' ? (e.target.checked ? 'TRUE' : 'FALSE') : e.target.value });
  const body = { discipline: f.discipline, day: f.day, time: f.time, style: f.style, capacity: f.capacity, active: f.active };
  return (
    <tr>
      <td><select value={f.discipline} onChange={set('discipline')}>{Object.entries(DISCIPLINES).filter(([, v]) => v.group).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}</select></td>
      <td><select value={f.day} onChange={set('day')}>{DAY_NAMES.map((d, i) => <option key={d} value={i}>{d}</option>)}</select></td>
      <td><input type="time" value={f.time} onChange={set('time')} /></td>
      <td><select value={f.style} onChange={set('style')}><option value="">n/a</option><option>Gi</option><option>No Gi</option></select></td>
      <td><input type="number" min="1" style={{ width: 70 }} value={f.capacity} onChange={set('capacity')} /></td>
      <td><input type="checkbox" checked={f.active.toUpperCase() !== 'FALSE'} onChange={set('active')} /></td>
      <td className="act">
        {dirty && <button className="btn small" onClick={async () => {
          try { if (isNew) await api('schedule', 'POST', body); else await api('schedule', 'PATCH', { id: c.id, patch: body }); await reload(); say('Saved'); } catch (e) { say(e.message); }
        }}>Save</button>}
        {!isNew && <button className="btn small ghost danger" onClick={async () => {
          if (!confirm('Delete this class? Existing bookings keep their record.')) return;
          try { await api('schedule', 'DELETE', { id: c.id }); await reload(); say('Deleted'); } catch (e) { say(e.message); }
        }}>Delete</button>}
      </td>
    </tr>
  );
}

/* ---------------- Rates ---------------- */
function Rates({ rows, reload, say }) {
  return (
    <>
      <p className="muted">Changes apply to new bookings straight away. The public page refreshes within a minute. Leave non-member blank if it’s members only.</p>
      <div className="scroll">
        <table className="grid">
          <thead><tr><th>Item</th><th>Member (₱)</th><th>Non-member (₱)</th><th></th></tr></thead>
          <tbody>{rows.map((r) => <RateRow key={r.id + r.member + r.nonMember + r.label} r={r} reload={reload} say={say} />)}</tbody>
        </table>
      </div>
    </>
  );
}
function RateRow({ r, reload, say }) {
  const [f, setF] = useState(r);
  const dirty = JSON.stringify(f) !== JSON.stringify(r);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  return (
    <tr>
      <td><input value={f.label} onChange={set('label')} /></td>
      <td><input type="number" style={{ width: 100 }} value={f.member} onChange={set('member')} /></td>
      <td><input type="number" style={{ width: 100 }} value={f.nonMember} onChange={set('nonMember')} /></td>
      <td className="act">{dirty && <button className="btn small" onClick={async () => {
        try { await api('rates', 'PATCH', { id: r.id, patch: { label: f.label, member: f.member, nonMember: f.nonMember } }); await reload(); say('Rate saved'); } catch (e) { say(e.message); }
      }}>Save</button>}</td>
    </tr>
  );
}

function Modal({ title, onClose, children }) {
  useEffect(() => { const h = (e) => e.key === 'Escape' && onClose(); window.addEventListener('keydown', h); return () => window.removeEventListener('keydown', h); }, [onClose]);
  return (
    <div className="modal-bg" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="panel modal" role="dialog" aria-modal="true" aria-label={title}><h2>{title}</h2>{children}</div>
    </div>
  );
}
