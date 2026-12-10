import { useCallback, useState } from 'react';
import { Link } from 'react-router-dom';
import { useEffect } from 'react';
import { HeroCanvas } from '../components/HeroCanvas';
import { Footer } from '../components/Footer';
import { CountUp, Marquee, Reveal, TextEffect, Tilt, useMagnetic } from '../motion';

const ITEMS = ['Bridge days', 'Long weekends', 'Carryover caps', 'Use it or lose it', 'Half days', 'Monthly accrual', 'Payday accrual', 'Sick bucket', 'Holiday calendars', '.ics export'];

export function Landing() {
  const [hud, setHud] = useState({ pto: 0, off: 0, x: 0, y: 0 });
  const onStats = useCallback((s: typeof hud) => setHud(s), []);
  const cta = useMagnetic<HTMLAnchorElement>(0.25);
  useEffect(() => { document.title = 'Hammock: PTO Planner & Time-Off Forecast (Vacay Clone)'; }, []);
  return (
    <main id="main">
      <section className="hero" aria-labelledby="hero-title">
        <HeroCanvas onStats={onStats} />
        <div className="hero__hud hud" aria-hidden="true">
          <span>SUN AT {hud.x}, {hud.y}</span><span>2026 EDITION · CLONE NO.20</span><span>STREAK: {hud.pto} PTO → {hud.off} DAYS OFF</span>
        </div>
        <div className="hero__copy">
          <div className="hero__card">
            <p className="hud">Time off, planned like a pro</p>
            <h1 id="hero-title" className="hero__title"><TextEffect text="Spend fewer days." /> <span className="serif">Rest</span> <TextEffect text="for more of them." delay={0.3} /></h1>
            <p className="hero__sub">Hammock stores your PTO policy, books time off at its real cost, forecasts your balance to the end of the year and finds the bridge days that turn 1 day off into 4.</p>
            <div className="hero__ctas">
              <Link ref={cta} to="/app" className="btn btn--ink">Plan my year <span aria-hidden="true">↗</span></Link>
              <Link to="/app/stretch" className="btn btn--sun">Stretch my days</Link>
            </div>
            <ol className="hero__dirs hud" aria-label="How to play with the hero"><li>1. Move the sun</li><li>2. Drag to paint days off</li><li>3. Scroll to relax</li></ol>
          </div>
        </div>
        <span className="sticker sticker--a" aria-hidden="true">1 day → 4 off ☀️</span>
        <span className="sticker sticker--b" aria-hidden="true">don't lose 2.5 days!</span>
        <a href="#book" className="scrollcue hud">Scroll to continue <span aria-hidden="true">↓</span></a>
      </section>
      <Marquee items={ITEMS} className="marquee--sun" />

      <section className="section story" id="book">
        <Reveal><p className="hud">01 · Why</p></Reveal>
        <Reveal delay={80}><h2 className="h2"><span className="big">46%</span> of US workers with paid time off take <span className="serif">less</span> than they're given.</h2></Reveal>
        <Reveal delay={160}><p className="lede">That's from a 2023 Pew Research Center survey. Part of the reason is plain arithmetic. People don't know their real balance, they forget the carryover cap, and they book Monday to Friday when a Thursday next to a holiday would have bought a four-day weekend. Hammock does the arithmetic for you.</p></Reveal>
        <div className="bento">
          <Reveal variant="pop" className="tile tile--sun tile--wide">
            <span className="tile__e" aria-hidden="true">🧮</span><h3>Real cost, before you book</h3>
            <p>Select days on the year calendar. Weekends, non-working days and holidays are free, half days cost 0.5, and you can see your balance afterwards.</p>
          </Reveal>
          <Reveal variant="pop" delay={90} className="tile tile--sky"><span className="tile__e" aria-hidden="true">🛡️</span><h3>Policy guard</h3><p>It refuses bookings that would push you below your allowed balance on any day, and tells you which day.</p></Reveal>
          <Reveal variant="pop" delay={180} className="tile tile--pink"><span className="tile__e" aria-hidden="true">🤒</span><h3>Separate sick bucket</h3><p>Sick days come out of their own allowance, never your vacation.</p></Reveal>
        </div>
      </section>

      <section className="section forecast" id="forecast">
        <div className="forecast__copy">
          <Reveal><p className="hud">02 · Forecast</p></Reveal>
          <Reveal delay={80}><h2 className="h2">Know your balance <span className="serif">every</span> day of the year.</h2></Reveal>
          <Reveal delay={140}><p className="lede">Monthly, payday (every other Friday) or upfront accrual. Opening balance carried over from last year, capped by your policy. A day-by-day ledger, and a nudge before December takes your extra days away.</p></Reveal>
        </div>
        <Reveal variant="wipe" className="mini">
          <div className="mini__bars" role="img" aria-label="Example balance forecast rising through the year with dips for trips">
            {[5.3, 6.5, 2.8, 4, 5.3, 6.5, 6.8, 3.1, 4.3, 5, 6.3, 7.5].map((v, i) => <span key={i} style={{ height: `${v * 11}%` }} className={i === 11 ? 'is-warn' : ''} />)}
          </div>
          <div className="mini__legend"><span className="hud">Jan</span><span className="hud">Cap 5 days</span><span className="hud">Dec: 2.5 at risk</span></div>
        </Reveal>
      </section>

      <section className="section stretch" id="stretch">
        <Reveal><p className="hud">03 · Stretch my days</p></Reveal>
        <Reveal delay={80}><h2 className="h2">Ten PTO days. <span className="serif">Forty</span> days off.</h2></Reveal>
        <Reveal delay={140}><p className="lede">The optimiser looks at every break bounded by normal workdays, prices it, then runs a budgeted interval-scheduling search to pick the set of non-overlapping breaks with the most days off. With the 2027 US federal calendar and 10 days, it finds ten four-day weekends.</p></Reveal>
        <div className="kpis">
          {[{ n: 10, l: 'PTO days spent', c: 'sun' }, { n: 40, l: 'days off in a row, total', c: 'coral' }, { n: 4, l: 'days off per day spent', c: 'mint' }].map((k, i) => (
            <Reveal key={k.l} delay={i * 90} variant="pop" className={`kpi tile--${k.c}`}><span className="kpi__n"><CountUp to={k.n} /></span><span className="kpi__l">{k.l}</span></Reveal>
          ))}
        </div>
        <div className="cards3">
          {[{ h: 'Most days off', p: 'Every day of budget goes to the highest-yield bridges.', e: '🏖️' }, { h: 'Long weekends', p: 'Only breaks of 3 to 5 days, spread across the year.', e: '🧺' }, { h: 'One big trip', p: 'The single longest run your budget can buy.', e: '✈️' }].map((c) => (
            <Reveal key={c.h} variant="rise"><Tilt className="card3"><span aria-hidden="true" className="card3__e">{c.e}</span><h3>{c.h}</h3><p>{c.p}</p></Tilt></Reveal>
          ))}
        </div>
      </section>

      <section className="cta">
        <Reveal variant="wipe" className="cta__band">
          <h2 className="h2">Your hammock is <span className="serif">waiting.</span></h2>
          <p>A sample policy and a year of trips are already loaded. No sign-up.</p>
          <Link to="/app" className="btn btn--ink">Open the planner <span aria-hidden="true">↗</span></Link>
        </Reveal>
      </section>
      <Footer />
    </main>
  );
}
