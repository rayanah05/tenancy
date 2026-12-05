# Tenancy

Rent tracking and maintenance requests for landlords and tenants in Bahrain.
COSC 484/484L Web Engineering, Fall 2026.

**Team:** Rayana Juman (A01372) · Shahd Alharbi (A00353)

## Status (final milestone, in progress)

| Part | Owner | State |
|---|---|---|
| API setup, accounts, login, email verification, password reset, profile (FR-01 to FR-06) | Rayana | Working, tested |
| Properties, leases, invites, home screens (FR-07 to FR-11) | Rayana | Working, tested |
| Lease contract signed by both sides (standard or uploaded PDF), no duplicate properties or invites | Rayana | Working, tested |
| Ending a lease early: request, talk (call / WhatsApp), agree or suggest a date, notice if no agreement | Rayana | Working, tested |
| WhatsApp buttons (send invite, message the other side) | Rayana | Working, tested |
| Rent months, proof upload and review, receipts (FR-12 to FR-16) | Shahd | Screens only (sample data) |
| Maintenance requests, notifications (FR-17 to FR-20) | Shahd | Screens only (sample data) |
| MongoDB Atlas, deployment | Rayana | Next |

## Run the live version (front end + API)

Needs Node.js 20 or newer. Use two terminals.

```bash
# Terminal 1: the API with sample accounts and in-memory data (no database needed)
cd server
npm install
npm run demo          # http://localhost:4000, prints emails (verify / invite / reset links) here

# Terminal 2: the website, connected to that API
npm install
npm run dev:live      # http://localhost:5173
```

Sample accounts (password `tenancy123`): `khalid@demo.bh` (landlord), `sara@demo.bh` (tenant), `mona@demo.bh` (has an invite).
In-memory data resets when the API stops. With MongoDB, copy `server/.env.example` to `server/.env`, fill it in and run `npm start` instead.

API tests: `cd server && npm test`. End-to-end test of the live version: `npm run test:live` (both servers running).

## What's here

The main pages from the Figma prototype, built in React. `npm run dev` runs them on sample data; `npm run dev:live` runs them against the API:

| Area | Pages |
|---|---|
| Public & account | Landing, Log in (with error state), Register, Verify email, Forgot password, Welcome |
| Landlord mode | Dashboard, Properties, Add property, Property details with tabs: Overview, Leases & invites, Rent (confirm / reject with reason), Receipts, Maintenance requests, Request details |
| Tenant mode | Dashboard, Accept invite, My lease with tabs: Overview, Pay rent, Proof submitted, History, Receipts, Requests, New request, Request status |
| Shared | Settings, Profile, Notifications, 404 |

One account can be both landlord and tenant; the Landlord | Tenant switch changes mode.
Every page works in English and Arabic (right to left).

## Stack

React 18 + Vite · React Router 6 · Tailwind CSS 3 (logical `ms-`/`me-`/`start-` utilities for RTL) · i18next + react-i18next

## Run it

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # production build in dist/
```

Demo log in: any email with the password `tenancy123` (any other password shows the error state).

## Tests

Automated checks used for the report (need a running preview and Playwright):

```bash
npm run build && npx vite preview --port 4173 &
npm i -D playwright && npx playwright install chromium
npm run test:a11y    # axe WCAG 2.1 AA on 30 routes × EN/AR × mobile/desktop
npm run test:flows   # 38 end-to-end checks of the main user flows
```

## Structure

```
src/
  components/   Layout (header, sidebar, bottom tabs, role switch), ui (buttons, fields, dialog, tabs…)
  pages/        public/, landlord/, tenant/, shared/
  locales/      en.json, ar.json
  data/mock.js  sample data (replaced by the API in the next milestone)
tests/          axe accessibility audit and end-to-end flow checks
```
