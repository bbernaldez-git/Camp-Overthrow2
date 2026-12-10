'use client';
import { useEffect, useMemo, useState } from 'react';
import { DISCIPLINES, PRIVATE, DAY_NAMES, CAMP, PAYMENT } from '@/lib/config';
import { addDays, dayOfWeek, fmt12, manilaNow, privateSlots } from '@/lib/time';

const peso = (n) => '₱' + Number(n).toLocaleString('en-PH');
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export default function BookingWizard({ schedule, rates }) {
  const [step, setStep] = useState(1);
  const [type, setType] = useState('private');
  const [discipline, setDiscipline] = useState('muaythai');
  const [date, setDate] = useState('');
  const [duration, setDuration] = useState(60);
  const [time, setTime] = useState('');
  const [classId, setClassId] = useState('');
  const [avail, setAvail] = useState(null);
  const [loading, setLoading] = useState(false);
  const [member, setMember] = useState(true);
  const [form, setForm] = useState({ name: '', phone: '', email: '', notes: '', website: '' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState(null);
  const [now, setNow] = useState(null);
  const [payMethod, setPayMethod] = useState('cash');
  const [proof, setProof] = useState({ url: '', preview: '' });
  const [uploading, setUploading] = useState(false);
  const [gcashRef, setGcashRef] = useState('');

  // Shrink phone screenshots before upload (keeps them well under size limits)
  async function compress(file) {
    const bmp = await createImageBitmap(file);
    const scale = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
    const c = document.createElement('canvas');
    c.width = Math.round(bmp.width * scale); c.height = Math.round(bmp.height * scale);
    c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
    return new Promise((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error('compress'))), 'image/jpeg', 0.82));
  }

  async function onPickProof(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(''); setUploading(true);
    try {
      const blob = await compress(file);
      const fd = new FormData();
      fd.append('file', new File([blob], 'proof.jpg', { type: 'image/jpeg' }));
      const r = await fetch('/api/upload', { method: 'POST', body: fd });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error || 'Upload failed');
      setProof({ url: j.url, preview: URL.createObjectURL(blob) });
    } catch (err) {
      setError(err.message === 'compress' || err.name === 'InvalidStateError' ? 'Could not read that image. Try a screenshot (JPG or PNG).' : err.message);
    }
    setUploading(false);
    e.target.value = '';
  }

  useEffect(() => setNow(manilaNow()), []);

  const days = useMemo(() => {
    if (!now) return [];
    const out = [];
    for (let i = 0; i <= PRIVATE.windowDays; i++) {
      const d = addDays(now.date, i);
      const dow = dayOfWeek(d);
      if (PRIVATE.closedDays.includes(dow)) continue;
      if (type === 'group' && !schedule.some((c) => c.discipline === discipline && Number(c.day) === dow)) continue;
      out.push({ d, dow, day: Number(d.slice(8)), mon: MONTHS[Number(d.slice(5, 7)) - 1] });
    }
    return out;
  }, [now, type, discipline, schedule]);

  // Fetch live availability whenever the date changes
  useEffect(() => {
    if (!date) return;
    let cancel = false;
    setLoading(true); setAvail(null);
    fetch(`/api/availability?date=${date}`)
      .then((r) => r.json())
      .then((j) => { if (!cancel) { if (j.error) setError(j.error); else setAvail(j); } })
      .catch(() => !cancel && setError('Could not check availability. Please try again.'))
      .finally(() => !cancel && setLoading(false));
    return () => { cancel = true; };
  }, [date]);

  const slots = useMemo(() => (date && avail && now ? privateSlots({ date, duration, busy: avail.busy, now }) : []), [date, duration, avail, now]);
  const classes = useMemo(() => (avail ? avail.classes.filter((c) => c.discipline === discipline) : []), [avail, discipline]);

  const rate = type === 'private' ? rates[`${discipline}_1on1`] : rates.group;
  const priceFor = (isMember) => {
    if (!rate) return 0;
    const base = isMember ? rate.member : rate.nonMember ?? rate.member;
    return type === 'private' ? Math.round((base * duration) / 60) : base;
  };

  const reset = () => { setDate(''); setTime(''); setClassId(''); setAvail(null); setError(''); };
  const ready = type === 'private' ? !!(date && time) : !!(date && classId);
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  async function submit(e) {
    e.preventDefault();
    setBusy(true); setError('');
    try {
      const r = await fetch('/api/bookings', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...form, type, discipline, date, time, duration, classId, member, paymentMethod: payMethod, gcashRef, proofUrl: payMethod === 'gcash' ? proof.url : '' }),
      });
      const j = await r.json();
      if (!r.ok) { setError(j.error || 'Something went wrong.'); if (r.status === 409) { setStep(2); setTime(''); setClassId(''); } }
      else { setDone(j.booking); setStep(4); }
    } catch { setError('Network problem. Please try again.'); }
    setBusy(false);
  }

  if (step === 4 && done) {
    return (
      <div className="panel done" role="status">
        <h3>Request received</h3>
        <p className="ref">{done.id}</p>
        <p>{done.classLabel}<br />{done.whenText.replace(/ at .*/, '')} at <b>{fmt12(done.startTime)}</b></p>
        <p>Amount: <b>{peso(done.price)}</b> ({done.member}){done.proofUrl ? '. GCash screenshot received, we’ll verify it.' : ', payable at the camp.'}</p>
        <p className="muted">We’ll confirm by text or call on {done.phone}. Keep your reference number handy. Need to change something? Message us on <a href={CAMP.facebook} target="_blank" rel="noopener noreferrer">Facebook</a>.</p>
        <button className="btn" onClick={() => { setDone(null); setStep(1); reset(); setForm({ name: '', phone: '', email: '', notes: '', website: '' }); setProof({ url: '', preview: '' }); setGcashRef(''); setPayMethod('cash'); }}>Book another</button>
      </div>
    );
  }

  return (
    <div className="panel wizard">
      <ol className="steps" aria-label="Progress">
        {['What', 'When', 'Details'].map((s, i) => (
          <li key={s} className={step === i + 1 ? 'on' : step > i + 1 ? 'past' : ''}>{s}</li>
        ))}
      </ol>

      {step === 1 && (
        <div>
          <fieldset>
            <legend>Type of training</legend>
            <div className="choices">
              <Choice on={type === 'private'} onClick={() => { setType('private'); reset(); }} title="1-on-1" sub="Private coaching, you pick the time" />
              <Choice on={type === 'group'} onClick={() => { setType('group'); if (!DISCIPLINES[discipline].group) setDiscipline('muaythai'); reset(); }} title="Group class" sub="Join a scheduled class" />
            </div>
          </fieldset>
          <fieldset>
            <legend>Discipline</legend>
            <div className="choices">
              {Object.entries(DISCIPLINES).filter(([, v]) => type === 'private' || v.group).map(([k, v]) => (
                <Choice key={k} on={discipline === k} onClick={() => { setDiscipline(k); reset(); }} title={v.label}
                  sub={type === 'private' ? `from ${peso(rates[`${k}_1on1`]?.member ?? 0)}/hr` : `from ${peso(rates.group?.member ?? 0)}`} />
              ))}
            </div>
          </fieldset>
          <button className="btn" onClick={() => setStep(2)}>Choose date and time</button>
        </div>
      )}

      {step === 2 && (
        <div>
          <fieldset>
            <legend>Date</legend>
            <div className="dates" role="listbox">
              {days.map((x) => (
                <button key={x.d} role="option" aria-selected={date === x.d} className={'date' + (date === x.d ? ' on' : '')} onClick={() => { setDate(x.d); setTime(''); setClassId(''); setError(''); }}>
                  <small>{DAY_NAMES[x.dow].slice(0, 3)}</small><b>{x.day}</b><small>{x.mon}</small>
                </button>
              ))}
            </div>
            <p className="muted small">Closed on Mondays.</p>
          </fieldset>

          {type === 'private' && date && (
            <>
              <fieldset>
                <legend>Session length</legend>
                <div className="chips">
                  {PRIVATE.durations.map((d) => (
                    <button key={d} className={'chip' + (duration === d ? ' on' : '')} onClick={() => { setDuration(d); setTime(''); }}>{d === 60 ? '1 hour' : '1 hr 30 min'}</button>
                  ))}
                </div>
              </fieldset>
              <fieldset>
                <legend>Start time</legend>
                {loading && <p className="muted">Checking availability…</p>}
                {!loading && avail && slots.every((s) => !s.available) && <p className="muted">No open times on this day. Try another date.</p>}
                <div className="chips">
                  {slots.map((s) => (
                    <button key={s.time} disabled={!s.available} className={'chip' + (time === s.time ? ' on' : '')} onClick={() => setTime(s.time)}>{fmt12(s.time)}</button>
                  ))}
                </div>
              </fieldset>
            </>
          )}

          {type === 'group' && date && (
            <fieldset>
              <legend>Class</legend>
              {loading && <p className="muted">Checking availability…</p>}
              {!loading && avail && classes.length === 0 && <p className="muted">No {DISCIPLINES[discipline].label} class on this day.</p>}
              <div className="choices">
                {classes.map((c) => (
                  <button key={c.id} disabled={c.past || c.left === 0} className={'choice' + (classId === c.id ? ' on' : '')} onClick={() => setClassId(c.id)}>
                    <b>{fmt12(c.time)}{c.style ? ` · ${c.style}` : ''}</b>
                    <small>{c.past ? 'Already started' : c.left === 0 ? 'Full' : `${c.left} spots left`}</small>
                  </button>
                ))}
              </div>
            </fieldset>
          )}

          {error && <p className="error" role="alert">{error}</p>}
          <div className="row">
            <button className="btn ghost" onClick={() => setStep(1)}>Back</button>
            <button className="btn" disabled={!ready} onClick={() => { setError(''); setStep(3); }}>Continue</button>
          </div>
        </div>
      )}

      {step === 3 && (
        <form onSubmit={submit}>
          <p className="summary">
            <b>{type === 'private' ? `1-on-1 ${DISCIPLINES[discipline].label}` : `${DISCIPLINES[discipline].label} group class`}</b><br />
            {DAY_NAMES[dayOfWeek(date)]}, {MONTHS[Number(date.slice(5, 7)) - 1]} {Number(date.slice(8))} at {fmt12(type === 'private' ? time : classes.find((c) => c.id === classId)?.time || '00:00')}
            {type === 'private' && ` · ${duration === 60 ? '1 hour' : '1.5 hours'}`}
          </p>
          <fieldset>
            <legend>Membership</legend>
            <div className="choices">
              <Choice on={member} onClick={() => setMember(true)} title="I’m a member" sub={peso(priceFor(true))} />
              <Choice on={!member} onClick={() => setMember(false)} title="Not a member" sub={peso(priceFor(false))} />
            </div>
            <p className="muted small">Membership is {peso(CAMP.membershipFee)} a year. We’ll check at the front desk.</p>
          </fieldset>
          <label>Full name<input required value={form.name} onChange={set('name')} autoComplete="name" /></label>
          <label>Mobile number<input required type="tel" inputMode="tel" value={form.phone} onChange={set('phone')} autoComplete="tel" placeholder="09xx xxx xxxx" /></label>
          <label>Email (optional)<input type="email" value={form.email} onChange={set('email')} autoComplete="email" /></label>
          <label>Anything we should know? (optional)<textarea rows={2} value={form.notes} onChange={set('notes')} placeholder="Experience level, injuries, gear needed…" /></label>
 <fieldset>
            <legend>Payment</legend>
            <div className="choices">
              <Choice on={payMethod === 'cash'} onClick={() => setPayMethod('cash')} title="Pay at the camp" sub="Cash on the day" />
              <Choice on={payMethod === 'gcash'} onClick={() => setPayMethod('gcash')} title="Pay by GCash" sub="Upload your screenshot" />
            </div>
            {payMethod === 'gcash' && (
              <div className="pay">
                <p>Send <b>{peso(priceFor(member))}</b> to</p>
                <p className="gcash-no">{PAYMENT.gcashNumber}</p>
                <p className="muted small">Account name: {PAYMENT.gcashName}</p>
                <label className="upload">
                  <input type="file" accept="image/*" onChange={onPickProof} disabled={uploading} />
                  {uploading ? 'Uploading…' : proof.url ? 'Replace screenshot' : 'Tap to upload GCash screenshot'}
                </label>
                {proof.preview && <img className="proof-prev" src={proof.preview} alt="Your GCash screenshot" />}
                <label>GCash reference no. (optional)<input value={gcashRef} onChange={(e) => setGcashRef(e.target.value)} inputMode="numeric" /></label>
              </div>
            )}
          </fieldset>
          <input className="hp" tabIndex={-1} autoComplete="off" aria-hidden="true" value={form.website} onChange={set('website')} />
          {error && <p className="error" role="alert">{error}</p>}
          <div className="row">
            <button type="button" className="btn ghost" onClick={() => setStep(2)}>Back</button>
            <button className="btn" disabled={busy || uploading || (payMethod === 'gcash' && !proof.url)}>{busy ? 'Sending…' : `Request booking · ${peso(priceFor(member))}`}</button>
          </div>
        </form>
      )}
    </div>
  );
}

function Choice({ on, onClick, title, sub }) {
  return (
    <button type="button" className={'choice' + (on ? ' on' : '')} onClick={onClick} aria-pressed={on}>
      <b>{title}</b><small>{sub}</small>
    </button>
  );
}
