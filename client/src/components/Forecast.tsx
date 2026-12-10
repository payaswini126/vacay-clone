import type { Ledger } from '../api';

/** Pill bars of the month-end PTO balance, with the carryover cap drawn as a dashed line. */
export function Forecast({ ledger, cap }: { ledger: Ledger; cap: number }) {
  const max = Math.max(cap + 1, ...ledger.months.map((m) => Math.abs(m.balance)), 1);
  const capPct = (cap / max) * 100;
  return (
    <div className="fc">
      <div className="fc__plot" role="img" aria-label={`Month-end balance: ${ledger.months.map((m) => m.balance).join(', ')} days; carryover cap ${cap} days`}>
        <span className="fc__cap" style={{ bottom: `${capPct}%` }}><span className="hud">cap {cap}</span></span>
        {ledger.months.map((m) => (
          <div key={m.month} className="fc__col">
            <span className={`fc__bar ${m.balance < 0 ? 'is-neg' : m.month === 12 && m.balance > cap ? 'is-warn' : ''}`} style={{ height: `${Math.max(3, (Math.abs(m.balance) / max) * 100)}%` }}>
              <span className="fc__v">{m.balance}</span>
            </span>
          </div>
        ))}
      </div>
      <div className="fc__x" aria-hidden="true">{'JFMAMJJASOND'.split('').map((c, i) => <span key={i}>{c}</span>)}</div>
    </div>
  );
}
