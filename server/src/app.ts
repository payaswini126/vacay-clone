import express, { type NextFunction, type Request, type Response } from 'express';
import { z } from 'zod';
import { getDb } from './db.js';
import { isDate, todayIso } from './dates.js';
import { CALENDARS } from './holidays.js';
import { BookingError, addHoliday, book, ensureWorkspace, entries, getPolicy, holidays, ics, ledger, optimize, quote, removeEntry, removeHoliday, savePolicy } from './core.js';

const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '50kb' }));

/** Each browser gets its own seeded workspace (x-workspace header or ?ws= for the calendar feed). */
const ws = (req: Request) => { const h = String(req.header('x-workspace') ?? req.query.ws ?? ''); return /^[a-z0-9-]{6,48}$/i.test(h) ? h.toLowerCase() : 'public'; };
const wrap = (fn: (req: Request, res: Response) => unknown) => (req: Request, res: Response, next: NextFunction) => { try { getDb(); ensureWorkspace(ws(req)); fn(req, res); } catch (e) { next(e); } };
const bad = (res: Response, err: z.ZodError) => res.status(400).json({ error: err.issues.map((i) => `${i.path.join('.') || 'body'}: ${i.message}`).join('; ') });
const day = z.string().refine(isDate, 'must be a YYYY-MM-DD date');
const yearQ = (req: Request) => { const y = Number(req.query.year); return Number.isInteger(y) && y >= 2000 && y <= 2100 ? y : Number(todayIso().slice(0, 4)); };

app.get('/api/health', wrap((_req, res) => res.json({ ok: true, service: 'hammock-api', storage: 'sqlite', today: todayIso(), time: new Date().toISOString() })));
app.get('/api/calendars', (_req, res) => res.json({ calendars: Object.entries(CALENDARS).map(([id, c]) => ({ id, label: c.label })) }));

app.get('/api/state', wrap((req, res) => {
  const year = yearQ(req); const w = ws(req); const policy = getPolicy(w);
  res.json({ year, today: todayIso(), policy, holidays: holidays(w, year, policy), entries: entries(w), ledger: ledger(w, year, [], policy) });
}));

const PolicyIn = z.object({
  name: z.string().min(1).max(60), calendar: z.enum(['us-federal', 'in-national', 'none']), annual_days: z.number().min(0).max(60),
  accrual: z.enum(['monthly', 'biweekly', 'upfront']), carryover_cap: z.number().min(0).max(60), start_year: z.number().int().min(2000).max(2100),
  start_balance: z.number().min(-30).max(90), sick_days: z.number().min(0).max(60), max_negative: z.number().min(0).max(30),
  workdays: z.array(z.number().int().min(0).max(6)).min(1).max(7),
});
app.put('/api/policy', wrap((req, res) => {
  const p = PolicyIn.safeParse(req.body); if (!p.success) return bad(res, p.error);
  res.json({ policy: savePolicy(ws(req), { ...p.data, workdays: [...new Set(p.data.workdays)].sort() }) });
}));

const EntryIn = z.object({ start: day, end: day, type: z.enum(['vacation', 'personal', 'sick']).default('vacation'), half_day: z.boolean().default(false), note: z.string().max(120).default('') });
app.post('/api/quote', wrap((req, res) => {
  const p = EntryIn.safeParse(req.body); if (!p.success) return bad(res, p.error);
  res.json(quote(ws(req), { ...p.data, half_day: p.data.half_day ? 1 : 0 }));
}));
app.post('/api/entries', wrap((req, res) => {
  const p = EntryIn.safeParse(req.body); if (!p.success) return bad(res, p.error);
  res.status(201).json(book(ws(req), { ...p.data, half_day: p.data.half_day ? 1 : 0 }));
}));
app.delete('/api/entries/:id', wrap((req, res) => {
  if (!removeEntry(ws(req), Number(req.params.id))) return res.status(404).json({ error: 'Booking not found' });
  res.json({ ok: true });
}));

app.post('/api/holidays', wrap((req, res) => {
  const p = z.object({ date: day, name: z.string().min(1).max(60) }).safeParse(req.body); if (!p.success) return bad(res, p.error);
  addHoliday(ws(req), p.data.date, p.data.name); res.status(201).json({ ok: true });
}));
app.delete('/api/holidays/:date', wrap((req, res) => { removeHoliday(ws(req), req.params.date); res.json({ ok: true }); }));

app.get('/api/optimize', wrap((req, res) => {
  const q = z.object({ budget: z.coerce.number().min(1).max(40), strategy: z.enum(['most', 'long-weekends', 'big-trip']).default('most') }).safeParse(req.query);
  if (!q.success) return bad(res, q.error);
  const year = yearQ(req);
  res.json({ year, strategy: q.data.strategy, ...optimize(ws(req), year, q.data.budget, q.data.strategy) });
}));
app.post('/api/optimize/book', wrap((req, res) => {
  const p = z.object({ windows: z.array(z.object({ start: day, end: day, label: z.string().max(80).default('Stretched break') })).min(1).max(20) }).safeParse(req.body);
  if (!p.success) return bad(res, p.error);
  const done = []; const failed = [];
  for (const w of p.data.windows) {
    try { done.push(book(ws(req), { start: w.start, end: w.end, type: 'vacation', half_day: 0, note: w.label })); }
    catch (e) { failed.push({ ...w, error: (e as Error).message }); }
  }
  res.status(done.length ? 201 : 422).json({ booked: done.length, failed });
}));

app.get('/api/export.ics', wrap((req, res) => {
  res.set({ 'Content-Type': 'text/calendar; charset=utf-8', 'Content-Disposition': 'attachment; filename="hammock-time-off.ics"' }).send(ics(ws(req)));
}));

app.use('/api', (_req, res) => res.status(404).json({ error: 'Not found' }));
// eslint-disable-next-line @typescript-eslint/no-unused-vars
app.use((err: Error & { status?: number; type?: string }, _req: Request, res: Response, _next: NextFunction) => {
  if (err instanceof BookingError) return res.status(422).json({ error: err.message });
  if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'Invalid JSON' });
  console.error(err); res.status(500).json({ error: 'Something went wrong' });
});

export default app;
