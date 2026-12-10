import request from 'supertest';
import { describe, expect, it } from 'vitest';
import app from '../src/app.js';
import { usFederal } from '../src/holidays.js';

const W = (id: string) => ({ 'x-workspace': `test-ws-${id}` });

describe('holidays', () => {
  it('computes US federal holidays with observed dates', () => {
    const h = Object.fromEntries(usFederal(2026).map((x) => [x.name, x.date]));
    expect(h['Martin Luther King Jr. Day']).toBe('2026-01-19');
    expect(h['Memorial Day']).toBe('2026-05-25');
    expect(h['Independence Day (observed)']).toBe('2026-07-03');
    expect(h['Labor Day']).toBe('2026-09-07');
    expect(h['Thanksgiving Day']).toBe('2026-11-26');
    const h27 = Object.fromEntries(usFederal(2027).map((x) => [x.name, x.date]));
    expect(h27['Christmas Day (observed)']).toBe('2027-12-24');
    expect(h27['Juneteenth (observed)']).toBe('2027-06-18');
  });
});

describe('ledger', () => {
  it('tracks accrual, usage, carryover and forfeit', async () => {
    const r = await request(app).get('/api/state?year=2026').set(W('ledger'));
    const l = r.body.ledger;
    expect(l.startBalance).toBe(4);
    expect(l.accrued).toBe(15);
    // 5 (Mar) + 1 (Jul 2, Jul 3 is the observed holiday) + 5 (Aug) + 0.5 (half day) = 11.5; the sick day uses its own bucket
    expect(l.used).toBe(11.5);
    expect(l.endBalance).toBe(7.5);
    expect(l.carryover).toBe(5);
    expect(l.forfeit).toBe(2.5);
    expect(l.sick.left).toBe(5);
    const n = await request(app).get('/api/state?year=2027').set(W('ledger'));
    expect(n.body.ledger.startBalance).toBe(5);
  });
});

describe('booking', () => {
  it('prices a request, skipping weekends and holidays', async () => {
    const q = await request(app).post('/api/quote').set(W('book')).send({ start: '2026-11-25', end: '2026-11-30' });
    expect(q.body.cost).toBe(3); // Wed, Fri, Mon (Thanksgiving + weekend are free)
    expect(q.body.daysOff).toBe(6);
  });
  it('books, blocks overlaps and refuses a negative balance', async () => {
    const ok = await request(app).post('/api/entries').set(W('book')).send({ start: '2026-12-14', end: '2026-12-15', note: 'Winter errands' });
    expect(ok.status).toBe(201);
    const dup = await request(app).post('/api/entries').set(W('book')).send({ start: '2026-12-15', end: '2026-12-16' });
    expect(dup.status).toBe(422);
    const big = await request(app).post('/api/entries').set(W('book')).send({ start: '2026-12-16', end: '2026-12-31' });
    expect(big.status).toBe(422);
    expect(big.body.error).toMatch(/balance would drop/);
    const del = await request(app).delete(`/api/entries/${ok.body.id}`).set(W('book'));
    expect(del.body.ok).toBe(true);
  });
});

describe('optimizer', () => {
  it('turns one PTO day into a four-day break', async () => {
    const r = await request(app).get('/api/optimize?year=2027&budget=1').set(W('opt'));
    expect(r.body.windows).toHaveLength(1);
    expect(r.body.windows[0].length).toBe(4);
    expect(r.body.windows[0].cost).toBe(1);
  });
  it('spends a full budget on non-overlapping breaks worth far more days off', async () => {
    const r = await request(app).get('/api/optimize?year=2027&budget=10').set(W('opt'));
    expect(r.body.totalCost).toBeLessThanOrEqual(10);
    expect(r.body.totalOff).toBeGreaterThanOrEqual(26);
    const ws = r.body.windows as { start: string; end: string }[];
    for (let i = 1; i < ws.length; i++) expect(ws[i].start > ws[i - 1].end).toBe(true);
    const book = await request(app).post('/api/optimize/book').set(W('opt')).send({ windows: ws });
    expect(book.body.booked).toBe(ws.length);
  });
  it('exports an iCalendar feed', async () => {
    const r = await request(app).get('/api/export.ics').set(W('opt'));
    expect(r.headers['content-type']).toMatch(/text\/calendar/);
    expect(r.text).toContain('BEGIN:VEVENT');
  });
});
