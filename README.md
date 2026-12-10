# Hammock: spend fewer days, rest for more of them

> **Educational clone.** Hammock is a portfolio project inspired by **[Vacay](https://vacay.live/)**, a US startup that lets people "store, book, and forecast time off based on your personal time off settings". I found it on **[BetaList](https://betalist.com/regions/united-states)** (listing: **https://betalist.com/startups/vacay-live**). It is not affiliated with or endorsed by Vacay. All code, copy, the name "Hammock", the logo and the artwork are my own. I did not copy any logos, images, trademarks or text from the original.

## What the original does

Vacay keeps your paid-time-off (PTO) settings in one place, lets you book time off against them and forecasts how much you'll have left, so you get a clear view of your availability. This clone rebuilds that loop end to end and adds a bridge-day optimiser.

## Why it matters

In a February 2023 survey of 4,408 workers, the Pew Research Center found that **46% of US workers whose employers offer paid time off take less than they are allowed** ([Pew Research Center, Aug 2023](https://www.pewresearch.org/short-reads/2023/08/10/more-than-4-in-10-u-s-workers-dont-take-all-their-paid-time-off/)). Part of the reason is arithmetic. People don't know their real balance, forget carryover caps, and book a full week when a single day next to a holiday would have bought a four-day weekend.

## Live demo

**https://vacay-clone.vercel.app** (the expected URL once the repo is imported on Vercel)

You don't need to sign up. Each browser gets its own workspace with a sample 15-day policy and a year of SYNTHETIC bookings.

## Features

- **Year calendar.** Twelve mini months of day circles. Drag across days, or press Enter on a start and an end day, to price a booking. Weekends, non-working days and holidays are free, and half days cost 0.5.
- **Live quote before booking.** You see the PTO cost, the days away and your balance on 31 Dec afterwards, including how much would go over the carryover cap. Overlaps are blocked.
- **Policy guard.** The ledger is simulated day by day. If a booking would push your balance below the allowed negative limit on *any* day (for example, before enough has accrued), it's refused and you're told which day.
- **Accrual models.** Monthly (1/12 on the 1st), every payday (every other Friday from the first Friday of the year) or all upfront on 1 Jan.
- **Carryover.** Each year opens with last year's balance, capped by the policy. The forecast warns you about days you'll lose on 31 Dec and links to the optimiser with that budget.
- **Separate sick bucket** with its own yearly allowance.
- **Holiday calendars.** The 11 US federal holidays are computed for any year, with the weekend "observed" rules (Saturday → Friday, Sunday → Monday). There's also India's national holidays, or none. You can add custom company or festival days.
- **Stretch my days (optimiser).** It lists every candidate break bounded by normal workdays, so neighbouring weekends and holidays are included, and prices each one. Then a budgeted weighted-interval-scheduling DP picks the non-overlapping set with the most days off. It has three strategies: *most days off*, *long weekends* (3 to 5 days) and *one big trip*. With the 2027 US calendar, 10 PTO days become 40 days off. Book all the suggested breaks in one click.
- **Calendar export.** Every booking is exported as an RFC 5545 `.ics` file of all-day events.
- **Balance forecast chart** with month-end pill bars and the carryover cap line, plus a bookings list and a holidays list.

### Design and motion

The look is sunny and playful (Refero families: *Playful & colorful*, *Everything rounded*, *Mobile app landing*). It uses a warm cream background, deep-teal ink, sunshine, coral, sky, mint, pink and lilac blocks with ink outlines and offset button shadows, Bricolage Grotesque headlines with a Fraunces italic word, and Space Mono HUD labels.

- An interactive canvas hero, **sun over the calendar**. A wall of day tiles with tinted weekend columns. The cursor is a smiling sun that warms the days it passes. Press and drag to paint vacation days, and the HUD prices your streak like the planner does (weekdays cost PTO, touching weekends are free). Scroll and the whole calendar sags into a hammock.
- Mono HUD labels, an edition tag, "Directions", a "Scroll to continue" cue, fade/rise/blur reveals, clip-path wipes, a tilted marquee, a frosted nav that shrinks on scroll, View Transitions on data changes, tilt cards, magnetic buttons, popping numbers and bars that grow in.
- WCAG AA contrast (Lighthouse accessibility 100), a skip link, labelled day buttons ("Mon January 19, Martin Luther King Jr. Day"), keyboard range selection, a responsive layout and full `prefers-reduced-motion` support.

The motion helpers are my own small implementations of patterns from the open-source [motion-primitives](https://motion-primitives.com/) library and components seen on [21st.dev](https://21st.dev/). I didn't copy any third-party component code. Smooth scroll is [Lenis](https://lenis.darkroom.engineering/) and animation uses [Motion](https://motion.dev/).

## Tech stack

| Layer | Tech |
| --- | --- |
| Client | React 18, TypeScript, Vite, React Router, Motion, Lenis, HTML Canvas, plain CSS |
| Server | Node 24, Express 4, Zod validation |
| Storage | SQLite via Node's built-in `node:sqlite`, at `/tmp/hammock.db`, seeded per workspace on first use |
| Logic | Day-by-day PTO ledger, holiday rules, budgeted interval-scheduling optimiser, iCalendar export (`server/src/core.ts`, `holidays.ts`) |
| Tests | Vitest + Supertest (holiday dates, ledger and carryover, pricing, policy guard, optimiser, .ics) |
| Hosting | Vercel: static client plus one Express serverless function at `/api` |

## Run locally

```bash
npm install
npm run dev        # API on :4312, web on :4392 (proxies /api)
npm test           # server tests
npm run lint       # type-check client + server
npm run build      # builds the client to client/dist
```

You don't need any environment variables. `.env.example` lists the optional `PORT` and `SQLITE_FILE`, and `HAMMOCK_TODAY` (YYYY-MM-DD) pins "today" for tests.

### API

`GET /api/health` · `GET /api/calendars` · `GET /api/state?year=` · `PUT /api/policy` · `POST /api/quote` · `POST /api/entries` · `DELETE /api/entries/:id` · `POST /api/holidays` · `DELETE /api/holidays/:date` · `GET /api/optimize?year=&budget=&strategy=` · `POST /api/optimize/book` · `GET /api/export.ics` (workspace via the `x-workspace` header, or `?ws=` for the calendar file)

## Deploy on Vercel

Import the repo with **Framework Preset: Other**, **Root Directory** left empty (`./`) and no build, output or install overrides. `vercel.json` sets everything (`npm run build` → `client/dist`, `/api/*` → the Express function). No env vars are needed. SQLite lives in the function's `/tmp`, so a fresh instance starts again from the seed data.

## Screenshots

| Landing (desktop) | Landing (mobile) |
| --- | --- |
| ![Landing desktop](docs/screenshots/landing-desktop.png) | ![Landing mobile](docs/screenshots/landing-mobile.png) |

| Planner | Pricing a booking |
| --- | --- |
| ![Planner](docs/screenshots/planner.png) | ![Booking](docs/screenshots/booking.png) |

| Stretch my days | Next year after booking the breaks | Policy |
| --- | --- | --- |
| ![Stretch](docs/screenshots/stretch.png) | ![Planner 2027](docs/screenshots/planner-2027.png) | ![Policy](docs/screenshots/policy.png) |

## Data

The policy and bookings are SYNTHETIC demo data for a fictional employee. Holiday dates are computed from the official rules (US federal holidays under 5 U.S.C. 6103, with OPM's weekend observance; India's three national holidays plus Christmas). The 46% statistic comes from Pew Research Center as cited above.

---

Built by **Payaswini N** ([GitHub](https://github.com/payaswini126) · [Portfolio](https://payaswini-portfolio-seven.vercel.app/)) as an educational clone. Credit for the original product goes to [Vacay](https://vacay.live/).
