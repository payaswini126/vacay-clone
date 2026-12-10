const KEY = 'hammock-workspace';

export function workspaceId(): string {
  let id = '';
  try { id = localStorage.getItem(KEY) ?? ''; } catch { /* private mode */ }
  if (!/^[a-z0-9-]{6,48}$/.test(id)) { id = `ws-${Math.random().toString(36).slice(2, 10)}${Date.now().toString(36)}`; try { localStorage.setItem(KEY, id); } catch { /* ignore */ } }
  return id;
}

export async function api<T>(path: string, init: RequestInit & { json?: unknown } = {}): Promise<T> {
  const { json, headers, ...rest } = init;
  const res = await fetch(path, {
    ...rest, method: init.method ?? (json !== undefined ? 'POST' : 'GET'),
    headers: { 'x-workspace': workspaceId(), ...(json !== undefined ? { 'content-type': 'application/json' } : {}), ...headers },
    body: json !== undefined ? JSON.stringify(json) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error((data as { error?: string }).error ?? `Request failed (${res.status})`);
  return data as T;
}

export type EntryType = 'vacation' | 'personal' | 'sick';
export interface Policy { name: string; calendar: string; annual_days: number; accrual: 'monthly' | 'biweekly' | 'upfront'; carryover_cap: number; start_year: number; start_balance: number; sick_days: number; max_negative: number; workdays: number[] }
export interface Entry { id: number; start: string; end: string; type: EntryType; half_day: number; note: string }
export interface Holiday { date: string; name: string; observed?: boolean; custom?: boolean }
export interface Ledger {
  year: number; startBalance: number; accrued: number; used: number; usedToDate: number; planned: number; endBalance: number; carryover: number; forfeit: number;
  minBalance: number; minDate: string; balanceToday: number; sick: { allowance: number; used: number; left: number };
  months: { month: number; accrued: number; used: number; balance: number }[]; daily: Record<string, number>;
}
export interface State { year: number; today: string; policy: Policy; holidays: Holiday[]; entries: Entry[]; ledger: Ledger }
export interface Quote { cost: number; daysOff: number; bucket: string; ok: boolean; problem: string | null; balanceAfter: { year: number; endBalance: number; minBalance: number; forfeit: number; sickLeft: number }[] }
export interface Win { start: string; end: string; length: number; cost: number; efficiency: number; holidays: string[]; label: string }

export const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export const DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
export const parse = (s: string) => new Date(`${s}T00:00:00Z`);
export const iso = (d: Date) => d.toISOString().slice(0, 10);
export const addDays = (s: string, n: number) => { const d = parse(s); d.setUTCDate(d.getUTCDate() + n); return iso(d); };
export const fmt = (s: string, opts: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short' }) => parse(s).toLocaleDateString('en-US', { timeZone: 'UTC', ...opts });
export const range = (a: string, b: string) => (a <= b ? [a, b] : [b, a]) as [string, string];
export const TYPE_LABEL: Record<EntryType, string> = { vacation: 'Vacation', personal: 'Personal', sick: 'Sick' };
export const days = (n: number) => `${n} day${n === 1 ? '' : 's'}`;
