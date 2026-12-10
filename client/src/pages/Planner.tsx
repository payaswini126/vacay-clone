import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { api, days, fmt, TYPE_LABEL, workspaceId, type EntryType, type Quote, type State } from '../api';
import { YearCalendar } from '../components/YearCalendar';
import { Forecast } from '../components/Forecast';
import { Pop, withViewTransition } from '../motion';

export function Planner() {
  const [sp, setSp] = useSearchParams();
  const thisYear = new Date().getFullYear();
  const year = Number(sp.get('year')) || thisYear;
  const [st, setSt] = useState<State | null>(null);
  const [sel, setSel] = useState<[string, string] | null>(null);
  const [type, setType] = useState<EntryType>('vacation');
  const [half, setHalf] = useState(false); const [note, setNote] = useState('');
  const [q, setQ] = useState<Quote | null>(null); const [msg, setMsg] = useState(''); const [err, setErr] = useState('');
  const load = () => api<State>(`/api/state?year=${year}`).then((s) => withViewTransition(() => setSt(s))).catch((e) => setErr(e.message));
  useEffect(() => { document.title = `Planner ${year} · Hammock`; load(); }, [year]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!sel) { setQ(null); return; }
    const h = half && sel[0] === sel[1];
    const t = setTimeout(() => api<Quote>('/api/quote', { json: { start: sel[0], end: sel[1], type, half_day: h } }).then(setQ).catch((e) => setErr(e.message)), 120);
    return () => clearTimeout(t);
  }, [sel, type, half]);
  const bookIt = async () => {
    if (!sel) return; setErr('');
    try {
      await api('/api/entries', { json: { start: sel[0], end: sel[1], type, half_day: half && sel[0] === sel[1], note } });
      setMsg(`Booked ${fmt(sel[0])}${sel[1] !== sel[0] ? ` to ${fmt(sel[1])}` : ''} 🌴`); setSel(null); setNote(''); setHalf(false); await load();
    } catch (e) { setErr((e as Error).message); }
  };
  const remove = async (id: number) => { await api(`/api/entries/${id}`, { method: 'DELETE' }); setMsg('Booking removed'); await load(); };
  const l = st?.ledger;
  const yearEntries = st?.entries.filter((e) => e.end >= `${year}-01-01` && e.start <= `${year}-12-31`) ?? [];
  return (
    <main id="main" className="app">
      <div className="app__head">
        <div><p className="hud">{st?.policy.name ?? 'Your policy'} · {st?.policy.annual_days ?? '…'} days a year · {st?.policy.accrual ?? ''} accrual</p><h1 className="app__title">Your {year}, <span className="serif">planned</span></h1></div>
        <div className="seg" role="group" aria-label="Year">
          {[thisYear, thisYear + 1].map((y) => <button key={y} aria-pressed={y === year} className={y === year ? 'is-on' : ''} onClick={() => { setSel(null); setSp({ year: String(y) }); }}>{y}</button>)}
        </div>
      </div>
      {err && <p role="alert" className="error" onClick={() => setErr('')}>{err}</p>}
      {msg && <p role="status" className="ok">{msg}</p>}
      {l && (
        <div className="kpis kpis--app">
          <div className="kpi tile--sun"><span className="kpi__n"><Pop v={l.balanceToday} /></span><span className="kpi__l">days available {year === thisYear ? 'today' : `on 1 Jan`}</span></div>
          <div className="kpi tile--sky"><span className="kpi__n"><Pop v={l.endBalance} /></span><span className="kpi__l">left on 31 Dec after plans</span></div>
          <div className="kpi tile--mint"><span className="kpi__n"><Pop v={l.used} /></span><span className="kpi__l">PTO used + planned ({l.usedToDate} taken)</span></div>
          <div className={`kpi ${l.forfeit > 0 ? 'tile--coral' : 'tile--pink'}`}><span className="kpi__n"><Pop v={l.forfeit} /></span><span className="kpi__l">{l.forfeit > 0 ? 'days you will lose 31 Dec' : 'days at risk. Nice!'}</span></div>
        </div>
      )}
      {l && l.forfeit > 0 && <p className="nudge">☀️ Your cap carries {st!.policy.carryover_cap} days into {year + 1}. Book {days(l.forfeit)} before 31 Dec or <Link to={`/app/stretch?year=${year}&budget=${Math.ceil(l.forfeit)}`}>let Hammock find the best dates</Link>.</p>}
      <div className="planner">
        <section className="card card--cal" aria-labelledby="cal-h">
          <div className="card__row"><h2 id="cal-h" className="card__h">Year calendar</h2>
            <ul className="legend" aria-label="Legend"><li><i className="lg lg--hol" />Holiday</li><li><i className="lg lg--vacation" />Vacation</li><li><i className="lg lg--personal" />Personal</li><li><i className="lg lg--sick" />Sick</li><li><i className="lg lg--off" />Day off</li></ul></div>
          <p className="small muted">Drag across days (or press Enter on a start and an end day) to price a booking.</p>
          {st ? <YearCalendar year={year} today={st.today} workdays={st.policy.workdays} holidays={st.holidays} entries={st.entries} sel={sel} onSelect={setSel} /> : <p aria-busy="true">Loading…</p>}
        </section>
        <aside className="side">
          <section className="card card--book" aria-labelledby="bk-h">
            <h2 id="bk-h" className="card__h">Book time off</h2>
            {sel ? <>
              <p className="sel">{fmt(sel[0], { weekday: 'short', day: 'numeric', month: 'short' })}{sel[1] !== sel[0] && <> → {fmt(sel[1], { weekday: 'short', day: 'numeric', month: 'short' })}</>}</p>
              <div className="seg seg--small" role="group" aria-label="Type">
                {(['vacation', 'personal', 'sick'] as EntryType[]).map((t) => <button key={t} aria-pressed={type === t} className={type === t ? 'is-on' : ''} onClick={() => setType(t)}>{TYPE_LABEL[t]}</button>)}
              </div>
              {sel[0] === sel[1] && <label className="check"><input type="checkbox" checked={half} onChange={(e) => setHalf(e.target.checked)} /> Half day</label>}
              <label className="field"><span className="hud">Note</span><input value={note} maxLength={120} onChange={(e) => setNote(e.target.value)} placeholder="Beach, dentist, nothing at all…" /></label>
              {q && (
                <div className={`quote ${q.ok ? '' : 'quote--bad'}`} aria-live="polite">
                  <p><strong>{days(q.cost)}</strong> of {q.bucket === 'sick' ? 'sick leave' : 'PTO'} for <strong>{days(q.daysOff)}</strong> away</p>
                  {q.balanceAfter.map((b) => <p key={b.year} className="small">{b.year}: {q.bucket === 'sick' ? `${b.sickLeft} sick days left` : `${b.endBalance} left on 31 Dec${b.forfeit ? ` (${b.forfeit} over the cap)` : ''}`}</p>)}
                  {q.problem && <p className="small"><strong>Can't book:</strong> {q.problem}</p>}
                </div>
              )}
              <div className="row"><button className="btn btn--ink" disabled={!q?.ok} onClick={bookIt}>Book it</button><button className="btn btn--ghost" onClick={() => setSel(null)}>Clear</button></div>
            </> : <p className="muted">Pick days on the calendar to see what they cost.</p>}
          </section>
          {l && st && (
            <section className="card" aria-labelledby="fc-h">
              <h2 id="fc-h" className="card__h">Balance forecast</h2>
              <Forecast ledger={l} cap={st.policy.carryover_cap} />
              <p className="small muted">Opened {year} with {l.startBalance}, accrues {l.accrued}. Lowest point {l.minBalance} on {fmt(l.minDate)}. Sick: {l.sick.left} of {l.sick.allowance} left.</p>
            </section>
          )}
        </aside>
      </div>
      <div className="two">
        <section className="card" aria-labelledby="bl-h">
          <div className="card__row"><h2 id="bl-h" className="card__h">Bookings in {year}</h2><a className="btn btn--small" href={`/api/export.ics?ws=${workspaceId()}`} download>Export .ics</a></div>
          <ul className="list">
            {yearEntries.map((e) => (
              <li key={e.id} className={`entry entry--${e.type}`}>
                <span className="entry__d">{fmt(e.start)}{e.end !== e.start ? ` – ${fmt(e.end)}` : ''}{e.half_day ? ' (½)' : ''}</span>
                <span className="entry__n">{e.note || TYPE_LABEL[e.type]}</span>
                <span className="chip">{TYPE_LABEL[e.type]}</span>
                <button className="x" aria-label={`Remove booking ${e.note || e.type} on ${e.start}`} onClick={() => remove(e.id)}>×</button>
              </li>
            ))}
            {!yearEntries.length && <li className="muted">Nothing booked yet.</li>}
          </ul>
        </section>
        <section className="card" aria-labelledby="hl-h">
          <div className="card__row"><h2 id="hl-h" className="card__h">Holidays</h2><Link className="btn btn--small" to="/app/settings">Edit</Link></div>
          <ul className="list">{st?.holidays.map((h) => <li key={h.date} className="entry entry--hol"><span className="entry__d">{fmt(h.date, { weekday: 'short', day: 'numeric', month: 'short' })}</span><span className="entry__n">{h.name}</span>{h.custom && <span className="chip">custom</span>}</li>)}</ul>
        </section>
      </div>
    </main>
  );
}
