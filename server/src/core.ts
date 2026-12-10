import { getDb } from './db.js';
import { addDays, diffDays, dow, eachDay, nthWeekday, todayIso } from './dates.js';
import { CALENDARS, type CalendarId, type Holiday } from './holidays.js';

export type Accrual = 'monthly' | 'biweekly' | 'upfront';
export type EntryType = 'vacation' | 'personal' | 'sick';
export interface Policy { name: string; calendar: CalendarId; annual_days: number; accrual: Accrual; carryover_cap: number; start_year: number; start_balance: number; sick_days: number; max_negative: number; workdays: number[] }
export interface Entry { id: number; start: string; end: string; type: EntryType; half_day: number; note: string }
type Row = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
const round = (n: number) => Math.round(n * 100) / 100;

export class BookingError extends Error { status = 422; }

/** SYNTHETIC starter data so the planner isn't empty: a 15-day policy and a year of trips for a fictional employee. */
export function ensureWorkspace(ws: string) {
  const db = getDb();
  if (db.prepare('SELECT 1 FROM policies WHERE ws = ?').get(ws)) return;
  const y = Number(todayIso().slice(0, 4));
  db.prepare('INSERT INTO policies VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)').run(ws, 'Standard PTO', 'us-federal', 15, 'monthly', 5, y, 4, 6, 0, '[1,2,3,4,5]');
  const ins = db.prepare('INSERT INTO entries (ws, start, end, type, half_day, note, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)');
  const now = new Date().toISOString();
  const seed: [string, string, EntryType, number, string][] = [
    [`${y}-03-23`, `${y}-03-27`, 'vacation', 0, 'Spring trip to the coast'],
    [`${y}-07-02`, `${y}-07-02`, 'vacation', 0, 'Long Fourth of July weekend'],
    [`${y}-08-17`, `${y}-08-21`, 'vacation', 0, "Sister's wedding week"],
    [`${y}-09-09`, `${y}-09-09`, 'sick', 0, 'Flu'],
    [`${y}-10-30`, `${y}-10-30`, 'personal', 1, 'Moving apartments (half day)'],
    [`${y + 1}-04-12`, `${y + 1}-04-16`, 'vacation', 0, 'Road trip with college friends'],
  ];
  for (const [s, e, t, h, n] of seed) ins.run(ws, s, e, t, h, n, now);
}

export function getPolicy(ws: string): Policy {
  const r = getDb().prepare('SELECT * FROM policies WHERE ws = ?').get(ws) as Row;
  return { ...r, workdays: JSON.parse(String(r.workdays)) } as Policy;
}
export function savePolicy(ws: string, p: Policy) {
  getDb().prepare(`UPDATE policies SET name = ?, calendar = ?, annual_days = ?, accrual = ?, carryover_cap = ?, start_year = ?, start_balance = ?, sick_days = ?, max_negative = ?, workdays = ? WHERE ws = ?`)
    .run(p.name, p.calendar, p.annual_days, p.accrual, p.carryover_cap, p.start_year, p.start_balance, p.sick_days, p.max_negative, JSON.stringify(p.workdays), ws);
  return getPolicy(ws);
}

export function holidays(ws: string, year: number, policy = getPolicy(ws)): Holiday[] {
  const list = [...CALENDARS[policy.calendar].fn(year)];
  for (const c of getDb().prepare('SELECT date, name FROM custom_holidays WHERE ws = ? AND date LIKE ?').all(ws, `${year}-%`) as Row[]) list.push({ date: String(c.date), name: String(c.name), custom: true });
  return list.sort((a, b) => a.date.localeCompare(b.date));
}
export const addHoliday = (ws: string, date: string, name: string) => getDb().prepare('INSERT OR REPLACE INTO custom_holidays (ws, date, name) VALUES (?, ?, ?)').run(ws, date, name);
export const removeHoliday = (ws: string, date: string) => getDb().prepare('DELETE FROM custom_holidays WHERE ws = ? AND date = ?').run(ws, date);

export const entries = (ws: string) => (getDb().prepare('SELECT id, start, end, type, half_day, note FROM entries WHERE ws = ? ORDER BY start').all(ws) as unknown) as Entry[];

/** Is this a day you'd normally work? (a workday of the week and not a holiday) */
function workdayTest(policy: Policy, hol: Set<string>) { return (d: string) => policy.workdays.includes(dow(d)) && !hol.has(d); }

/** Working days an entry costs. Weekends, non-working weekdays and holidays are free; a half day costs 0.5. */
export function costOf(policy: Policy, hol: Set<string>, e: Pick<Entry, 'start' | 'end' | 'half_day'>) {
  const isWork = workdayTest(policy, hol); let n = 0;
  for (const d of eachDay(e.start, e.end)) if (isWork(d)) n += 1;
  return e.half_day ? Math.min(n, 0.5) : n;
}

/** Accrual dates and amounts for a year. */
function accruals(policy: Policy, year: number): { date: string; amount: number }[] {
  if (policy.accrual === 'upfront') return [{ date: `${year}-01-01`, amount: policy.annual_days }];
  if (policy.accrual === 'monthly') return Array.from({ length: 12 }, (_, m) => ({ date: `${year}-${String(m + 1).padStart(2, '0')}-01`, amount: policy.annual_days / 12 }));
  const out: { date: string; amount: number }[] = []; // biweekly payday accrual: every other Friday from the first Friday
  for (let d = nthWeekday(year, 0, 5, 1); d.startsWith(String(year)); d = addDays(d, 14)) out.push({ date: d, amount: 0 });
  for (const a of out) a.amount = policy.annual_days / out.length;
  return out;
}

export interface Ledger {
  year: number; startBalance: number; accrued: number; used: number; usedToDate: number; planned: number; endBalance: number;
  carryover: number; forfeit: number; minBalance: number; minDate: string; balanceToday: number;
  sick: { allowance: number; used: number; left: number };
  months: { month: number; accrued: number; used: number; balance: number }[];
  daily: Record<string, number>;
}

/** Day-by-day PTO ledger for a year: opening balance (capped carryover from last year), accruals, bookings and what will be forfeited. */
export function ledger(ws: string, year: number, extra: Entry[] = [], policy = getPolicy(ws), depth = 0): Ledger {
  const all = [...entries(ws), ...extra];
  const startBalance = year <= policy.start_year || depth > 5 ? policy.start_balance : Math.min(policy.carryover_cap, Math.max(0, ledger(ws, year - 1, extra, policy, depth + 1).endBalance));
  const hol = new Set(holidays(ws, year, policy).map((h) => h.date)); const isWork = workdayTest(policy, hol);
  const use = new Map<string, number>(); let sickUsed = 0;
  for (const e of all) {
    if (e.end < `${year}-01-01` || e.start > `${year}-12-31`) continue;
    for (const d of eachDay(e.start, e.end)) {
      if (!d.startsWith(String(year)) || !isWork(d)) continue;
      const amt = e.half_day ? 0.5 : 1;
      if (e.type === 'sick') sickUsed += amt; else use.set(d, (use.get(d) ?? 0) + amt);
    }
  }
  const acc = new Map(accruals(policy, year).map((a) => [a.date, a.amount]));
  const today = todayIso(); let bal = startBalance; let accrued = 0; let used = 0; let usedToDate = 0;
  let minBalance = Infinity; let minDate = `${year}-01-01`; let balanceToday = startBalance;
  const months = Array.from({ length: 12 }, (_, m) => ({ month: m + 1, accrued: 0, used: 0, balance: 0 }));
  const daily: Record<string, number> = {};
  for (const d of eachDay(`${year}-01-01`, `${year}-12-31`)) {
    const m = Number(d.slice(5, 7)) - 1;
    const a = acc.get(d) ?? 0; bal += a; accrued += a; months[m].accrued += a;
    const u = use.get(d) ?? 0; bal -= u; used += u; months[m].used += u; if (d < today) usedToDate += u;
    months[m].balance = bal; daily[d] = round(bal);
    if (bal < minBalance - 1e-9) { minBalance = bal; minDate = d; }
    if (d <= today) balanceToday = bal;
  }
  if (today < `${year}-01-01`) balanceToday = startBalance;
  const endBalance = bal;
  return {
    year, startBalance: round(startBalance), accrued: round(accrued), used: round(used), usedToDate: round(usedToDate), planned: round(used - usedToDate),
    endBalance: round(endBalance), carryover: round(Math.min(policy.carryover_cap, Math.max(0, endBalance))), forfeit: round(Math.max(0, endBalance - policy.carryover_cap)),
    minBalance: round(minBalance), minDate, balanceToday: round(balanceToday),
    sick: { allowance: policy.sick_days, used: sickUsed, left: round(policy.sick_days - sickUsed) },
    months: months.map((x) => ({ ...x, accrued: round(x.accrued), used: round(x.used), balance: round(x.balance) })), daily,
  };
}

/** Price a request without saving it: cost, balance afterwards, and whether the policy allows it. */
export function quote(ws: string, e: Omit<Entry, 'id'>) {
  const policy = getPolicy(ws);
  if (e.end < e.start) throw new BookingError('The end date is before the start date.');
  if (diffDays(e.start, e.end) > 60) throw new BookingError('Book at most 60 days at a time.');
  if (e.half_day && e.start !== e.end) throw new BookingError('A half day must be a single date.');
  const overlap = entries(ws).find((x) => x.start <= e.end && x.end >= e.start);
  const years = [...new Set([Number(e.start.slice(0, 4)), Number(e.end.slice(0, 4))])];
  let cost = 0;
  for (const y of years) {
    const hol = new Set(holidays(ws, y, policy).map((h) => h.date));
    const s = e.start > `${y}-01-01` ? e.start : `${y}-01-01`; const en = e.end < `${y}-12-31` ? e.end : `${y}-12-31`;
    cost += costOf(policy, hol, { start: s, end: en, half_day: e.half_day });
  }
  const daysOff = diffDays(e.start, e.end) + 1;
  const probe: Entry = { ...e, id: -1 };
  const after = years.map((y) => ledger(ws, y, [probe], policy));
  const lowest = after.reduce((a, b) => (b.minBalance < a.minBalance ? b : a));
  const bucket = e.type === 'sick' ? 'sick' : 'pto';
  let problem: string | null = null;
  if (overlap) problem = `Overlaps "${overlap.note || overlap.type}" (${overlap.start} to ${overlap.end}).`;
  else if (cost === 0) problem = 'Those dates are all weekends or holidays already, so there is nothing to book.';
  else if (bucket === 'pto' && lowest.minBalance < -policy.max_negative - 1e-9) problem = `Your balance would drop to ${lowest.minBalance} days on ${lowest.minDate}. Your policy allows ${policy.max_negative ? `down to -${policy.max_negative}` : 'no negative balance'}.`;
  else if (bucket === 'sick' && after.some((l) => l.sick.left < 0)) problem = `That uses more than your ${policy.sick_days} sick days this year.`;
  return { cost, daysOff, bucket, ok: !problem, problem, balanceAfter: after.map((l) => ({ year: l.year, endBalance: l.endBalance, minBalance: l.minBalance, forfeit: l.forfeit, sickLeft: l.sick.left })) };
}

export function book(ws: string, e: Omit<Entry, 'id'>) {
  const q = quote(ws, e);
  if (!q.ok) throw new BookingError(q.problem ?? 'Not allowed');
  const r = getDb().prepare('INSERT INTO entries (ws, start, end, type, half_day, note, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)').run(ws, e.start, e.end, e.type, e.half_day, e.note, new Date().toISOString());
  return { id: Number(r.lastInsertRowid), ...q };
}
export const removeEntry = (ws: string, id: number) => getDb().prepare('DELETE FROM entries WHERE ws = ? AND id = ?').run(ws, id).changes;

export interface Window { start: string; end: string; length: number; cost: number; efficiency: number; holidays: string[]; label: string }

/**
 * "Stretch my days": find the breaks that turn a PTO budget into the most consecutive days off.
 * Candidates are maximal runs (bounded by normal workdays on both sides, so weekends and holidays next to them are included);
 * a budgeted weighted-interval-scheduling DP then picks non-overlapping breaks that maximise total days off.
 */
export function optimize(ws: string, year: number, budget: number, strategy: 'most' | 'long-weekends' | 'big-trip', from?: string) {
  const policy = getPolicy(ws);
  const hol = holidays(ws, year, policy); const holSet = new Set(hol.map((h) => h.date)); const holName = new Map(hol.map((h) => [h.date, h.name]));
  const isWork = workdayTest(policy, holSet);
  const booked = new Set<string>();
  for (const e of entries(ws)) for (const d of eachDay(e.start, e.end)) booked.add(d);
  const off = (d: string) => !isWork(d) || booked.has(d);
  const t = todayIso(); const start = from && from > `${year}-01-01` ? from : t > `${year}-01-01` ? addDays(t, 1) : `${year}-01-01`; const end = `${year}-12-31`;
  if (start > end) return { windows: [], totalOff: 0, totalCost: 0, budget };
  const B = Math.floor(budget);
  const maxLen = strategy === 'long-weekends' ? 5 : strategy === 'big-trip' ? 31 : 16;
  const cands: Window[] = [];
  for (let s = start; s <= end; s = addDays(s, 1)) {
    if (s !== start && off(addDays(s, -1))) continue; // must begin right after a normal workday
    if (booked.has(s)) continue;
    let cost = 0;
    for (let len = 1; len <= maxLen; len++) {
      const e = addDays(s, len - 1); if (e > end) break;
      if (booked.has(e)) break;
      if (!off(e)) cost++;
      if (cost > B) break;
      if (cost < 1 || len < 3 || (e !== end && off(addDays(e, 1)))) continue; // must end right before a normal workday
      const hs = [...eachDay(s, e)].filter((d) => holSet.has(d));
      cands.push({ start: s, end: e, length: len, cost, efficiency: round(len / cost), holidays: hs.map((d) => holName.get(d)!), label: '' });
    }
  }
  let chosen: Window[] = [];
  if (strategy === 'big-trip') {
    chosen = cands.sort((a, b) => b.length - a.length || b.efficiency - a.efficiency || a.start.localeCompare(b.start)).slice(0, 1);
  } else {
    const w = cands.sort((a, b) => a.end.localeCompare(b.end) || a.start.localeCompare(b.start));
    const n = w.length;
    const p = w.map((x) => { let lo = 0, hi = n - 1, ans = -1; const lim = addDays(x.start, -1); while (lo <= hi) { const mid = (lo + hi) >> 1; if (w[mid].end < lim) { ans = mid; lo = mid + 1; } else hi = mid - 1; } return ans; });
    // dp[i+1][c]: best value using the first i windows with c days; value = days off * 1000 - cost (ties prefer cheaper plans)
    const dp: Float64Array[] = Array.from({ length: n + 1 }, () => new Float64Array(B + 1));
    for (let i = 0; i < n; i++) for (let c = 0; c <= B; c++) {
      let best = dp[i][c];
      if (w[i].cost <= c) { const v = dp[p[i] + 1][c - w[i].cost] + w[i].length * 1000 - w[i].cost; if (v > best) best = v; }
      dp[i + 1][c] = best;
    }
    for (let i = n - 1, c = B; i >= 0; ) {
      if (dp[i + 1][c] === dp[i][c]) { i--; continue; }
      chosen.push(w[i]); c -= w[i].cost; i = p[i];
    }
    chosen.reverse();
  }
  for (const x of chosen) x.label = x.holidays.length ? `${x.holidays[0].replace(' (observed)', '')} break` : x.length <= 4 ? 'Long weekend' : x.length <= 9 ? 'Week away' : 'Big trip';
  return { windows: chosen, totalOff: chosen.reduce((a, x) => a + x.length, 0), totalCost: chosen.reduce((a, x) => a + x.cost, 0), budget: B, from: start };
}

/** iCalendar export (RFC 5545) of every booking, as all-day events. */
export function ics(ws: string) {
  const esc = (s: string) => s.replace(/[\\;,]/g, (m) => `\\${m}`).replace(/\n/g, '\\n');
  const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Hammock//PTO planner//EN', 'CALSCALE:GREGORIAN', 'X-WR-CALNAME:Hammock time off'];
  for (const e of entries(ws)) {
    lines.push('BEGIN:VEVENT', `UID:hammock-${ws}-${e.id}@hammock.local`, `DTSTAMP:${stamp}`, `DTSTART;VALUE=DATE:${e.start.replace(/-/g, '')}`,
      `DTEND;VALUE=DATE:${addDays(e.end, 1).replace(/-/g, '')}`, `SUMMARY:${esc(`${e.type === 'sick' ? 'Sick day' : e.type === 'personal' ? 'Personal day' : 'Vacation'}${e.note ? `: ${e.note}` : ''}`)}`, 'TRANSP:TRANSPARENT', 'END:VEVENT');
  }
  lines.push('END:VCALENDAR');
  return lines.join('\r\n') + '\r\n';
}
