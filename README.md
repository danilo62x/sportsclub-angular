# Sports Club / Angular

[Leia em português](./README.pt-BR.md)

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](./LICENSE) ![Free](https://img.shields.io/badge/price-free-brightgreen)

An amateur football club with both of its sides, built with Angular 19, TypeScript and Tailwind CSS v4: the public site that is the face of the club and the back room where the coaching staff and the front office work. Supporters get the squad, the league table, the fixture list, the match sheet of every round and the membership form. The staff get a pitch where the lineup is picked by formation, a match sheet that feeds everything else, the championship, the pitch bookings and the monthly fee.

Five rules carry the template, and none of them is a stored field. Suspensions are derived from the match sheets in round order — three yellows means one match banned and the counter resets, a red is one match and a straight red is two — so recording a card changes who can be picked for the next round. The lineup refuses an unavailable player and says exactly why, while an out-of-position player goes in with a warning. The table breaks ties in order — points, wins, goal difference, goals for and finally the head-to-head — and shows which criterion separated each pair, including a pair that only the head-to-head could settle. A booking is refused when it clashes with another one (naming it) or when the member is over the weekly cap. And a member whose fee is overdue beyond the grace period loses the right to book, which also shows on their public membership card. A 26-player squad, twelve clubs, 22 rounds with 14 already played, complete match sheets, four pitches with about seventy bookings in the current week and 180 members with six months of fees ship as seed data, persisted to `localStorage`, so nothing needs a backend.

Live preview: https://template.dev.br/preview/sportsclub-angular/

## Pages included

20 screens, covering the public site and the authenticated area:

- Home: next match with a per-second countdown, last result, mini table, squad highlights and the membership call
- Squad: players by position with number, age, appearances, goals and cards of the season
- Player: profile, season stats, match history and the card ledger with the pending yellows
- Table and results: full standings with the tie-break explained pair by pair, plus every round and its results
- Match: both lineups, the pitch with the formation, goals, cards and the timeline of the match sheet
- Calendar: upcoming matches, training sessions and club events, filtered by kind
- Membership: plans, benefits compared, the joining form and the demo member card with the booking right
- Login and Register: standalone auth screens
- Dashboard: win rate, active members, arrears and next match, points per round, and who is out for the next round
- Squad admin: CRUD with name, position, number, foot, birth date, contract and fitness status
- Lineup: the pitch with the chosen formation, the bench and the unavailable list with the reason for each
- Matches: the calendar with opponent, home or away, ground and the way into the match sheet
- Match sheet: goals, assists, cards and substitutions; saving recalculates the suspensions
- Championship: derived table, top scorers and every round of the competition
- Pitches: weekly calendar per pitch, bookings, clashes and the weekly cap
- Members: CRUD with plan, status and the payment history in a drawer
- Finance: fees of the month, arrears, revenue and expenses with a monthly chart
- Settings: profile, club, competition rules (cards, booking cap, grace period), theme and language
- Not found: 404 page

## Tech stack

- Angular 19 with standalone components and signals
- Tailwind CSS v4 compiled by the Tailwind CLI into `src/styles.tw.css`
- `@angular/service-worker` for the installable PWA
- Angular Router with lazy `loadComponent` and a `CanActivateFn` guard
- Transloco 8 for translations (en, es, pt-BR)
- ApexCharts 5 via ng-apexcharts
- TanStack Angular Table 8 for the sortable squad, members and fee tables
- Reactive Forms for validation
- RxJS 7.8

## Requirements

- Node.js 18 or newer
- npm

## Getting started

```bash
npm install
npm start
```

The `start` script builds the Tailwind stylesheet and then runs `ng serve`. Authentication is simulated in a signal-based store, so no backend is needed. Demo credentials:

- `tecnico@arena.com.br` / `demo123`

Any non-empty email and password logs in; the pair above is the account suggested on the login screen and the one the seed data belongs to.

## Build for production

```bash
npm run build
```

Builds the stylesheet and then the Angular bundle into `dist/`.

## Project structure

```
src/app/
├── components/{app,layout,sc,ui}/
├── core/              data (types, mock, query), services, guards, page-title
├── pages/{public,app}/
└── app.routes.ts
src/assets/i18n/       en.json, es.json, pt-BR.json
```

Every number on screen comes out of `core/data/query.ts`: the card ledger, the unavailable list, the standings with their tie-break, the top scorers, the booking clash, the weekly hours and the arrears. The seed in `core/data/mock.ts` is deterministic (`mulberry32`), so the table, the suspensions and the bookings are the same on every reload. The club state lives in `ClubService`, a signal store persisted to `localStorage`.

## Theming and customization

Tailwind CSS v4 is configured in CSS, not in a JavaScript config file. The stylesheet imports Tailwind, declares the dark variant and defines the design tokens inside `@theme`: the Outfit font family, extra breakpoints and the brand color ramp (`--color-brand-25` through `--color-brand-950`). Semantic surface tokens use the `--tx-` prefix. Dark mode is a class on the root element, toggled at runtime and persisted. Formations are data — the slots of `4-3-3`, `4-4-2`, `3-5-2` and `4-2-3-1` and the positions each slot accepts live in the rules, so adding one is a data change rather than a template change.

Because the Angular build pipeline does not scan inline component templates for Tailwind classes, the stylesheet is precompiled by the Tailwind CLI: `src/styles.css` is the entry (it pins the source globs with `@source`) and `src/styles.tw.css` is the compiled file the build consumes. The `start`, `dev` and `build` scripts run that step for you; `npm run tailwind:watch` keeps it running while you work.

## Internationalization

Three locales ship with the template: English, Spanish and Brazilian Portuguese. The browser language is detected on first load and the header switcher persists the choice. Plurals use the CLDR rules of the active language, so counts read correctly in all three. Dates, currency, hours and percentages are formatted per locale.

## The same system in other stacks

The same system exists in five stacks, all sharing the screens and the visual identity:

- React 19: https://github.com/danilo62x/sportsclub-react
- Vue 3.5: https://github.com/danilo62x/sportsclub-vue3
- Laravel 11 + Blade: https://github.com/danilo62x/sportsclub-laravel
- Static HTML: https://github.com/danilo62x/sportsclub-html

The full catalog of free and paid templates is at https://template.dev.br

## Support this project

This template is free and MIT licensed. If it saves you time, you can support the work with a donation at https://template.dev.br/doar?template=sportsclub-angular

## License

[MIT](./LICENSE), copyright 2026 Danilo Quinelato.
