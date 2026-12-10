import { addDays, dow, iso, nthWeekday } from './dates.js';

export interface Holiday { date: string; name: string; observed?: boolean; custom?: boolean }

/** A fixed-date holiday that falls on a weekend is observed on Friday (Saturday) or Monday (Sunday), per US OPM rules. */
function observed(date: string, name: string): Holiday {
  const d = dow(date);
  if (d === 6) return { date: addDays(date, -1), name: `${name} (observed)`, observed: true };
  if (d === 0) return { date: addDays(date, 1), name: `${name} (observed)`, observed: true };
  return { date, name };
}

/** The 11 US federal holidays (5 U.S.C. 6103), computed for any year. */
export function usFederal(year: number): Holiday[] {
  const f = (m: number, d: number) => iso(new Date(Date.UTC(year, m, d)));
  return [
    observed(f(0, 1), "New Year's Day"),
    { date: nthWeekday(year, 0, 1, 3), name: 'Martin Luther King Jr. Day' },
    { date: nthWeekday(year, 1, 1, 3), name: "Washington's Birthday" },
    { date: nthWeekday(year, 4, 1, -1), name: 'Memorial Day' },
    observed(f(5, 19), 'Juneteenth'),
    observed(f(6, 4), 'Independence Day'),
    { date: nthWeekday(year, 8, 1, 1), name: 'Labor Day' },
    { date: nthWeekday(year, 9, 1, 2), name: 'Columbus Day' },
    observed(f(10, 11), 'Veterans Day'),
    { date: nthWeekday(year, 10, 4, 4), name: 'Thanksgiving Day' },
    observed(f(11, 25), 'Christmas Day'),
  ];
}

/** India's three national holidays (fixed dates) plus Christmas; lunar festivals vary by state and year, so add them as custom days. */
export function inNational(year: number): Holiday[] {
  const f = (m: number, d: number) => iso(new Date(Date.UTC(year, m, d)));
  return [{ date: f(0, 26), name: 'Republic Day' }, { date: f(7, 15), name: 'Independence Day' }, { date: f(9, 2), name: 'Gandhi Jayanti' }, { date: f(11, 25), name: 'Christmas' }];
}

export const CALENDARS = {
  'us-federal': { label: 'United States (federal)', fn: usFederal },
  'in-national': { label: 'India (national)', fn: inNational },
  none: { label: 'No public holidays', fn: (_y: number): Holiday[] => [] },
} as const;
export type CalendarId = keyof typeof CALENDARS;
