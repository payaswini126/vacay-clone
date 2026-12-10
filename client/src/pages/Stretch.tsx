import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { api, days, fmt, type State, type Win } from '../api';
import { YearCalendar } from '../components/YearCalendar';
import { Pop, Reveal, withViewTransition } from '../motion';

type Strategy = 'most' | 'long-weekends' | 'big-trip';
interface Res { year: number; windows: Win[]; totalOff: number; totalCost: number; budget: number; from: string }
const COLORS = ['sun', 'coral', 'sky', 'mint', 'pink', 'lilac'];

export function Stretch() {
  const [sp] = useSearchParams();
  const thisYear = new Date().getFullYear();
  const [year, setYear] = useState(Number(sp.get('year')) || thisYear + 1);
  const [budget, setBudget] = useState(Number(sp.get('budget')) || 10);
  const [strategy, setStrategy] = useState<Strategy>('most');
  const [res, setRes] = useState<Res | null>(null); const [st, setSt] = useState<State | null>(null);
  const [msg, setMsg] = useState(''); const [err, setErr] = useState('');
  const load = () => {
    api<State>(`/api/state?year=${year}`).then(setSt).catch(() => {});
    api<Res>(`/api/optimize?year=${year}&budget=${budget}&strategy=${strategy}`).then((r) => withViewTransition(() => setRes(r))).catch((e) => setErr(e.message));
  };
  useEffect(() => { document.title = 'Stretch my days · Hammock'; }, []);
  useEffect(() => { const t = setTimeout(load, 150); return () => clearTimeout(t); }, [year, budget, strategy]); // eslint-disable-line react-hooks/exhaustive-deps
  const bookAll = async () => {
    if (!res?.windows.length) return; setErr('');
    try {
      const r = await api<{ booked: number; failed: { error: string }[] }>('/api/optimize/book', { json: { windows: res.windows.map((w) => ({ start: w.start, end: w.end, label: w.label })) } });
      setMsg(`Booked ${r.booked} break${r.booked === 1 ? '' : 's'} 🌴${r.failed.length ? ` (${r.failed.length} skipped: ${r.failed[0].error})` : ''}`); load();
    } catch (e) { setErr((e as Error).message); }
  };
  return (
    <main id="main" className="app">
      <div className="app__head">
        <div><p className="hud">Bridge-day optimiser · {st?.holidays.length ?? 0} holidays in {year}</p><h1 className="app__title">Stretch my <span className="serif">days</span></h1></div>
        <div className="seg" role="group" aria-label="Year">{[thisYear, thisYear + 1].map((y) => <button key={y} aria-pressed={y === year} className={y === year ? 'is-on' : ''} onClick={() => setYear(y)}>{y}</button>)}</div>
      </div>
      <div className="controls card">
        <label className="slider"><span className="hud">PTO budget</span>
          <input type="range" min={1} max={30} value={budget} onChange={(e) => setBudget(Number(e.target.value))} aria-valuetext={days(budget)} />
          <strong>{days(budget)}</strong></label>
        {st && <p className="small muted">You'll have {st.ledger.endBalance} days left on 31 Dec {year} after current plans.</p>}
        <div className="seg" role="group" aria-label="Strategy">
          {([['most', 'Most days off'], ['long-weekends', 'Long weekends'], ['big-trip', 'One big trip']] as [Strategy, string][]).map(([k, l]) => <button key={k} aria-pressed={strategy === k} className={strategy === k ? 'is-on' : ''} onClick={() => setStrategy(k)}>{l}</button>)}
        </div>
      </div>
      {err && <p role="alert" className="error">{err}</p>}
      {msg && <p role="status" className="ok">{msg} <Link to={`/app?year=${year}`}>See the planner →</Link></p>}
      {res && (
        <>
          <div className="kpis kpis--app">
            <div className="kpi tile--sun"><span className="kpi__n"><Pop v={res.totalCost} /></span><span className="kpi__l">PTO days spent</span></div>
            <div className="kpi tile--coral"><span className="kpi__n"><Pop v={res.totalOff} /></span><span className="kpi__l">days off in a row, total</span></div>
            <div className="kpi tile--mint"><span className="kpi__n"><Pop v={res.totalCost ? res.totalOff / res.totalCost : 0} />×</span><span className="kpi__l">days off per day spent</span></div>
            <div className="kpi tile--sky"><span className="kpi__n"><Pop v={res.windows.length} /></span><span className="kpi__l">breaks from {fmt(res.from)}</span></div>
          </div>
          <div className="wins">
            {res.windows.map((w, i) => (
              <Reveal key={w.start} variant="pop" delay={i * 50} className={`win tile--${COLORS[i % COLORS.length]}`}>
                <p className="hud">{fmt(w.start, { weekday: 'short', day: 'numeric', month: 'short' })} → {fmt(w.end, { weekday: 'short', day: 'numeric', month: 'short' })}</p>
                <h2 className="win__h">{w.label}</h2>
                <p className="win__n"><strong>{w.cost}</strong> PTO → <strong>{w.length}</strong> days off</p>
                <span className="chip">{w.efficiency}× yield</span>
              </Reveal>
            ))}
            {!res.windows.length && <p className="muted">No breaks fit that budget for the rest of {year}.</p>}
          </div>
          <div className="row row--end"><button className="btn btn--ink" disabled={!res.windows.length} onClick={bookAll}>Book all {res.windows.length} breaks</button></div>
          {st && <section className="card" aria-labelledby="pv"><h2 id="pv" className="card__h">Preview on your year</h2><YearCalendar year={year} today={st.today} workdays={st.policy.workdays} holidays={st.holidays} entries={st.entries} sel={null} highlight={res.windows} onSelect={() => {}} /></section>}
        </>
      )}
    </main>
  );
}
