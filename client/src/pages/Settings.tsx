import { useEffect, useState } from 'react';
import { api, DOW, fmt, type Holiday, type Policy, type State } from '../api';

export function Settings() {
  const year = new Date().getFullYear();
  const [p, setP] = useState<Policy | null>(null); const [cals, setCals] = useState<{ id: string; label: string }[]>([]);
  const [hol, setHol] = useState<Holiday[]>([]); const [hy, setHy] = useState(year + 1);
  const [nd, setNd] = useState(''); const [nn, setNn] = useState(''); const [msg, setMsg] = useState(''); const [err, setErr] = useState('');
  const loadHol = (y = hy) => api<State>(`/api/state?year=${y}`).then((s) => { setHol(s.holidays); setP((old) => old ?? s.policy); });
  useEffect(() => { document.title = 'Policy · Hammock'; api<{ calendars: { id: string; label: string }[] }>('/api/calendars').then((r) => setCals(r.calendars)); loadHol(); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const save = async (e: React.FormEvent) => {
    e.preventDefault(); if (!p) return; setErr('');
    try { const r = await api<{ policy: Policy }>('/api/policy', { method: 'PUT', json: p }); setP(r.policy); setMsg('Policy saved. Your forecast now uses it.'); loadHol(); } catch (x) { setErr((x as Error).message); }
  };
  const addH = async (e: React.FormEvent) => {
    e.preventDefault(); setErr('');
    try { await api('/api/holidays', { json: { date: nd, name: nn } }); setNd(''); setNn(''); const y = Number(nd.slice(0, 4)); setHy(y); loadHol(y); } catch (x) { setErr((x as Error).message); }
  };
  const delH = async (d: string) => { await api(`/api/holidays/${d}`, { method: 'DELETE' }); loadHol(); };
  const num = (k: keyof Policy) => ({ value: String(p?.[k] ?? ''), onChange: (e: React.ChangeEvent<HTMLInputElement>) => setP({ ...p!, [k]: Number(e.target.value) }) });
  return (
    <main id="main" className="app">
      <div className="app__head"><div><p className="hud">Rules the planner and optimiser follow</p><h1 className="app__title">Your PTO <span className="serif">policy</span></h1></div></div>
      {err && <p role="alert" className="error">{err}</p>}
      {msg && <p role="status" className="ok">{msg}</p>}
      {p && (
        <form className="card form" onSubmit={save}>
          <label className="field"><span className="hud">Policy name</span><input value={p.name} maxLength={60} onChange={(e) => setP({ ...p, name: e.target.value })} /></label>
          <label className="field"><span className="hud">Holiday calendar</span><select value={p.calendar} onChange={(e) => setP({ ...p, calendar: e.target.value })}>{cals.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}</select></label>
          <label className="field"><span className="hud">PTO days per year</span><input type="number" min={0} max={60} step={0.5} {...num('annual_days')} /></label>
          <fieldset className="field"><legend className="hud">Accrual</legend>
            <div className="seg seg--small">{([['monthly', 'Monthly'], ['biweekly', 'Every payday'], ['upfront', 'All on 1 Jan']] as const).map(([k, l]) => <button type="button" key={k} aria-pressed={p.accrual === k} className={p.accrual === k ? 'is-on' : ''} onClick={() => setP({ ...p, accrual: k })}>{l}</button>)}</div>
          </fieldset>
          <label className="field"><span className="hud">Carryover cap (days)</span><input type="number" min={0} max={60} step={0.5} {...num('carryover_cap')} /></label>
          <label className="field"><span className="hud">Opening balance in {p.start_year}</span><input type="number" min={-30} max={90} step={0.5} {...num('start_balance')} /></label>
          <label className="field"><span className="hud">Sick days per year</span><input type="number" min={0} max={60} step={0.5} {...num('sick_days')} /></label>
          <label className="field"><span className="hud">Allowed negative balance</span><input type="number" min={0} max={30} step={0.5} {...num('max_negative')} /></label>
          <fieldset className="field field--wide"><legend className="hud">Working days</legend>
            <div className="days">{[1, 2, 3, 4, 5, 6, 0].map((d) => (
              <label key={d} className={`daychip ${p.workdays.includes(d) ? 'is-on' : ''}`}><input type="checkbox" className="sr-only" checked={p.workdays.includes(d)} onChange={(e) => setP({ ...p, workdays: e.target.checked ? [...p.workdays, d] : p.workdays.filter((x) => x !== d) })} />{DOW[d]}</label>
            ))}</div>
          </fieldset>
          <div className="row field--wide"><button className="btn btn--ink">Save policy</button></div>
        </form>
      )}
      <section className="card" aria-labelledby="ch">
        <div className="card__row"><h2 id="ch" className="card__h">Holidays in {hy}</h2>
          <div className="seg seg--small" role="group" aria-label="Holiday year">{[year, year + 1].map((y) => <button key={y} aria-pressed={y === hy} className={y === hy ? 'is-on' : ''} onClick={() => { setHy(y); loadHol(y); }}>{y}</button>)}</div></div>
        <form className="addh" onSubmit={addH}>
          <label className="field"><span className="hud">Date</span><input type="date" required value={nd} onChange={(e) => setNd(e.target.value)} /></label>
          <label className="field"><span className="hud">Name</span><input required maxLength={60} value={nn} onChange={(e) => setNn(e.target.value)} placeholder="Company offsite, Diwali, Onam…" /></label>
          <button className="btn btn--sun">Add holiday</button>
        </form>
        <ul className="list">{hol.map((h) => (
          <li key={h.date} className="entry entry--hol"><span className="entry__d">{fmt(h.date, { weekday: 'short', day: 'numeric', month: 'short' })}</span><span className="entry__n">{h.name}</span>
            {h.custom ? <button className="x" aria-label={`Remove ${h.name}`} onClick={() => delH(h.date)}>×</button> : <span className="chip">{h.observed ? 'observed' : 'official'}</span>}</li>
        ))}</ul>
      </section>
    </main>
  );
}
