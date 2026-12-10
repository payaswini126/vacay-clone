import { useMemo, useRef } from 'react';
import { DOW, MONTHS, fmt, iso, range, type Entry, type Holiday } from '../api';

interface Props {
  year: number; today: string; workdays: number[]; holidays: Holiday[]; entries: Entry[];
  sel: [string, string] | null; highlight?: { start: string; end: string }[];
  onSelect: (r: [string, string]) => void;
}

/** Twelve mini months of day circles. Drag (or click a start, then an end) to select a range. */
export function YearCalendar({ year, today, workdays, holidays, entries, sel, highlight = [], onSelect }: Props) {
  const anchor = useRef<string | null>(null); const dragging = useRef(false);
  const hol = useMemo(() => new Map(holidays.map((h) => [h.date, h.name])), [holidays]);
  const booked = useMemo(() => {
    const m = new Map<string, Entry>();
    for (const e of entries) for (let d = e.start; d <= e.end; d = iso(new Date(Date.parse(`${d}T00:00:00Z`) + 86400000))) m.set(d, e);
    return m;
  }, [entries]);
  const [a, b] = sel ?? ['', ''];
  const hl = (d: string) => highlight.some((w) => d >= w.start && d <= w.end);
  const pick = (d: string, phase: 'down' | 'enter' | 'key') => {
    if (phase === 'down') { anchor.current = d; dragging.current = true; onSelect([d, d]); }
    else if (phase === 'enter' && dragging.current && anchor.current) onSelect(range(anchor.current, d));
    else if (phase === 'key') {
      if (!anchor.current || (sel && sel[0] !== sel[1])) { anchor.current = d; onSelect([d, d]); }
      else { onSelect(range(anchor.current, d)); anchor.current = null; }
    }
  };
  return (
    <div className="year" onPointerUp={() => { dragging.current = false; }} onPointerLeave={() => { dragging.current = false; }}>
      {MONTHS.map((name, m) => {
        const first = new Date(Date.UTC(year, m, 1)); const n = new Date(Date.UTC(year, m + 1, 0)).getUTCDate();
        const lead = (first.getUTCDay() + 6) % 7; // weeks start on Monday
        return (
          <section key={name} className="month" aria-label={`${name} ${year}`}>
            <h3 className="month__h">{name}</h3>
            <div className="month__dow" aria-hidden="true">{['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((x, i) => <span key={i}>{x}</span>)}</div>
            <div className="month__grid">
              {Array.from({ length: lead }, (_, i) => <span key={`x${i}`} aria-hidden="true" />)}
              {Array.from({ length: n }, (_, i) => {
                const d = `${year}-${String(m + 1).padStart(2, '0')}-${String(i + 1).padStart(2, '0')}`;
                const wd = new Date(Date.UTC(year, m, i + 1)).getUTCDay();
                const e = booked.get(d); const h = hol.get(d); const off = !workdays.includes(wd);
                const inSel = !!sel && d >= a && d <= b;
                const cls = ['day', off && 'day--off', h && 'day--hol', e && `day--${e.type}`, e?.half_day ? 'day--half' : '', d === today && 'day--today', d < today && 'day--past', inSel && 'day--sel', hl(d) && 'day--hl'].filter(Boolean).join(' ');
                const label = `${DOW[wd]} ${fmt(d, { day: 'numeric', month: 'long' })}${h ? `, ${h}` : ''}${e ? `, ${e.type}${e.note ? ` (${e.note})` : ''}` : ''}${off ? ', day off' : ''}`;
                return (
                  <button key={d} type="button" className={cls} aria-label={label} aria-pressed={inSel} title={h ?? e?.note ?? undefined}
                    onPointerDown={(ev) => { ev.preventDefault(); pick(d, 'down'); }} onPointerEnter={() => pick(d, 'enter')}
                    onKeyDown={(ev) => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); pick(d, 'key'); } }}>
                    {i + 1}
                  </button>
                );
              })}
            </div>
          </section>
        );
      })}
    </div>
  );
}
