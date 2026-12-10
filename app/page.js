import { CAMP, PROMOS, GALLERY, DAY_NAMES, DISCIPLINES } from '@/lib/config';
import { readTable, parseRates, sheetsConfigured } from '@/lib/sheets';
import { SCHEDULE_SEED, RATES_SEED } from '@/lib/seeds';
import { fmt12 } from '@/lib/time';
import BookingWizard from '@/components/BookingWizard';

export const revalidate = 60;

async function load() {
  if (!sheetsConfigured()) return { schedule: SCHEDULE_SEED, rates: parseRates(RATES_SEED), demo: true };
  try {
    const [s, r] = await Promise.all([readTable('Schedule'), readTable('Rates')]);
    return { schedule: s.filter((c) => c.active.toUpperCase() !== 'FALSE'), rates: parseRates(r), demo: false };
  } catch (e) {
    console.error('Sheet load failed', e.message);
    return { schedule: SCHEDULE_SEED, rates: parseRates(RATES_SEED), demo: true };
  }
}

const peso = (n) => '₱' + Number(n).toLocaleString('en-PH');
const ORDER = [2, 3, 4, 5, 6, 0];

export default async function Home() {
  const { schedule, rates, demo } = await load();
  const mapSrc = `https://www.google.com/maps?q=${encodeURIComponent('Sacred Heart Parish Francisco Homes 1, San Jose del Monte, Bulacan')}&output=embed`;

  return (
    <>
      <header className="hero">
        <img className="hero-emblem" src="/images/emblem.jpg" alt="" />
        <div className="wrap hero-in">
          <p className="hero-sub">Francisco Homes · San Jose del Monte</p>
          <h1><span className="red">Camp</span><br /><span className="red">Overthrow</span></h1>
          <p className="hero-tag">{CAMP.tagline}</p>
          <div className="hero-cta">
            <a className="btn" href="#book">Book a session</a>
            <a className="btn ghost" href="#schedule">See the schedule</a>
          </div>
        </div>
        <div className="stripes" aria-hidden="true" />
      </header>

      <main>
        <section id="book" className="wrap sect">
          <h2>Book a session</h2>
          <p className="lead">Pick 1-on-1 or a group class. We’ll confirm by text or call.</p>
          {demo && <p className="notice">Preview mode: Google Sheets isn’t connected yet, so bookings can’t be saved.</p>}
          <BookingWizard schedule={schedule} rates={rates} />
        </section>

        <section id="schedule" className="wrap sect">
          <h2>Group training</h2>
          <div className="two">
            {['muaythai', 'jiujitsu'].map((d) => (
              <div className="panel" key={d}>
                <h3>{DISCIPLINES[d].label}</h3>
                <ul className="rows">
                  {ORDER.map((day) =>
                    schedule.filter((c) => c.discipline === d && Number(c.day) === day).sort((a, b) => a.time.localeCompare(b.time)).map((c) => (
                      <li key={c.id}><span>{DAY_NAMES[day]}</span><b>{fmt12(c.time)}</b><em>{c.style}</em></li>
                    ))
                  )}
                </ul>
              </div>
            ))}
          </div>
          <div className="panel" style={{ marginTop: 16 }}>
            <h3>1-on-1 training</h3>
            <p className="muted">Tuesday to Sunday, 10:00 AM to 4:00 PM. Sessions run 1 hour to 1 hour 30 minutes. Muay Thai, Jiu-jitsu and Kali.</p>
          </div>
        </section>

        <section id="rates" className="wrap sect">
          <h2>Rates</h2>
          <div className="two">
            <div className="panel">
              <h3>Per session</h3>
              <table className="rate-table">
                <thead><tr><th></th><th>Member</th><th>Non-member</th></tr></thead>
                <tbody>
                  {Object.values(rates).map((r) => (
                    <tr key={r.id}><td>{r.label}</td><td>{peso(r.member)}</td><td>{r.nonMember ? peso(r.nonMember) : '—'}</td></tr>
                  ))}
                </tbody>
              </table>
              <p className="muted small">{CAMP.membershipLabel}: <b>{peso(CAMP.membershipFee)}</b></p>
            </div>
            <div className="panel">
              <h3>Member promos</h3>
              <ul className="rows promo">
                {PROMOS.map((p) => (
                  <li key={p.name}><span><b>{p.name}</b><small>{p.note}</small></span><b className="red">{typeof p.price === 'number' ? peso(p.price) : p.price}</b></li>
                ))}
              </ul>
            </div>
          </div>
        </section>

        <section id="find" className="wrap sect">
          <h2>Find us</h2>
          <div className="two">
            <div className="panel">
              <p className="addr">{CAMP.address}</p>
              <ul className="landmarks">{CAMP.landmarks.map((l) => <li key={l}>{l}</li>)}</ul>
              <a className="btn ghost" href={CAMP.facebook} target="_blank" rel="noopener noreferrer">Message us on Facebook</a>
            </div>
            <iframe className="map" title="Map near Camp Overthrow" src={mapSrc} loading="lazy" referrerPolicy="no-referrer-when-downgrade" />
          </div>
        </section>

        <section className="wrap sect">
          <h2>From the camp</h2>
          <div className="gallery">
            {GALLERY.map((g) => (
              <a key={g.src} href={g.src} target="_blank" rel="noopener noreferrer"><img src={g.src} alt={g.alt} loading="lazy" /></a>
            ))}
          </div>
        </section>
      </main>

      <footer className="foot">
        <div className="wrap">
          <p>{CAMP.name}. {CAMP.tagline}</p>
          <p><a href={CAMP.facebook} target="_blank" rel="noopener noreferrer">Facebook</a> · <a href="/admin">Front desk</a></p>
        </div>
      </footer>
    </>
  );
}
