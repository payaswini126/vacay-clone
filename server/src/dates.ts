/** Date helpers on plain 'YYYY-MM-DD' strings (UTC, no time zones involved). */
export const iso = (d: Date) => d.toISOString().slice(0, 10);
export const parse = (s: string) => new Date(`${s}T00:00:00Z`);
export const addDays = (s: string, n: number) => { const d = parse(s); d.setUTCDate(d.getUTCDate() + n); return iso(d); };
export const dow = (s: string) => parse(s).getUTCDay();
export const diffDays = (a: string, b: string) => Math.round((parse(b).getTime() - parse(a).getTime()) / 86400000);
export const isDate = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(parse(s).getTime()) && iso(parse(s)) === s;
export function* eachDay(a: string, b: string) { for (let d = a; d <= b; d = addDays(d, 1)) yield d; }
export const todayIso = () => process.env.HAMMOCK_TODAY && isDate(process.env.HAMMOCK_TODAY) ? process.env.HAMMOCK_TODAY : iso(new Date());

/** nth weekday of a month (n = -1 for the last one). weekday: 0 = Sunday. */
export function nthWeekday(year: number, month: number, weekday: number, n: number) {
  if (n > 0) {
    const first = new Date(Date.UTC(year, month, 1)).getUTCDay();
    return iso(new Date(Date.UTC(year, month, 1 + ((weekday - first + 7) % 7) + (n - 1) * 7)));
  }
  const lastDate = new Date(Date.UTC(year, month + 1, 0)); const last = lastDate.getUTCDay();
  return iso(new Date(Date.UTC(year, month, lastDate.getUTCDate() - ((last - weekday + 7) % 7))));
}
