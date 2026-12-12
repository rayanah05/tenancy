# Tenancy

Tenancy is a bilingual (English and Arabic) web app that gives landlords and tenants in Bahrain one shared record of a lease: the signed contract, every rent payment and receipt, and every repair request.

- Live app: https://tenancy-ochre.vercel.app
- Repository: https://github.com/rayanah05/tenancy
- Course: COSC 484/484L Web Engineering, Fall 2026, American University of Bahrain
- Team: Rayana Juman (A01372) and Shahd Alharbi (A00353)

## What is in this folder

```
src/            React website (pages, components, English and Arabic text in locales/)
server/         Express API
  src/models/   Mongoose models: the database schema (users, properties, leases, rent months,
                receipts, repair requests, notifications, files, receipt counter)
  src/routes/   API routes
  src/demo.js   API with sample data in memory, no database needed
  tests/        Jest and supertest tests for the API (126 tests)
tests/          Browser checks with Playwright (prototype flows, live flows, axe accessibility audit)
public/         Favicon and robots.txt
```

## 1. Install

You need Node.js 20 or newer. On Windows PowerShell, type `npm.cmd` instead of `npm` if `npm` gives an error.

```bash
npm install            # in the main folder (website)
cd server
npm install            # the API
```

## 2. Run it quickly with sample data (no database)

Use two terminals.

```bash
# Terminal 1: the API with sample accounts, data kept in memory
cd server
npm run demo           # http://localhost:4000

# Terminal 2: the website, connected to that API
npm run dev:live       # http://localhost:5173
```

Log in as `khalid@demo.bh` (landlord), `sara@demo.bh` (tenant) or `mona@demo.bh` (has an invite). The password for all three is `tenancy123`.

The demo prints every email (verification, invites, password reset) in its terminal instead of sending it, so you can open the links from there. The data resets when the API stops.

`npm run dev` on its own starts the website on sample data only, without the API (this is how the prototype ran).

## 3. Configure and set up the database

1. Create a free cluster on MongoDB Atlas, add a database user, and allow your IP address under Network Access.
2. In the `server` folder, copy `.env.example` to `.env`.
3. Fill in `.env`:

| Setting | What to put |
| --- | --- |
| `MONGODB_URI` | The Atlas connection string (Atlas, Connect, Drivers), ending in `/tenancy` |
| `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET` | Two long random strings, different from each other (for example from `openssl rand -hex 32`) |
| `CLIENT_ORIGIN`, `APP_URL` | `http://localhost:5173` locally |
| `BREVO_API_KEY` | Optional. A Brevo API key to send real emails. Leave it empty and emails are printed in the server log |
| `SMTP_*` | Optional, instead of Brevo. Leave empty locally |
| `MAIL_FROM` | The sender shown on emails |

You don't need to run any database script. Mongoose creates the collections and indexes the first time the API uses them, and the schema lives in `server/src/models`.

Then start the API with the real database and the website:

```bash
cd server
npm start              # API on http://localhost:4000, using MongoDB
# second terminal, main folder:
npm run dev:live       # website on http://localhost:5173
```

Register a new account; the verification link appears in the API terminal (or in your inbox if Brevo is set).

Never commit `.env`. It is listed in `.gitignore`, and only `.env.example` (with empty values) is in the repository.

## 4. Run the tests

**API tests (126 tests in 10 files, no database or internet needed):**

```bash
cd server
npm test
npm test -- --coverage --coverageReporters=text-summary   # with the coverage summary
```

**Browser checks.** Install Playwright once from the main folder:

```bash
npm install --no-save playwright
npx playwright install chromium
```

- Prototype flows (44 checks) and the accessibility audit (axe, 36 pages in both languages at phone and desktop width) run against a production build on port 4173:

  ```bash
  npm run build
  npx vite preview --port 4173      # leave running, then in another terminal:
  npm run test:flows
  npm run test:a11y
  ```

- Live flows (35 checks against the real API). The test reads the demo's printed emails, so save the demo output to `demo.log` in the main folder:

  ```bash
  # Terminal 1 (server folder), macOS or Linux:
  npm run demo > ../demo.log 2>&1
  # Terminal 1 (server folder), Windows PowerShell:
  C:\Windows\System32\cmd.exe /c "npm run demo > ..\demo.log 2>&1"

  # Terminal 2 (main folder):
  npm run dev:live

  # Terminal 3 (main folder):
  npm run test:live
  ```

## 5. Deployment

Every push to `main` redeploys both parts:

- The website on Vercel. `vercel.json` forwards every `/api` request to the API, so the browser sees one address and the login cookie works.
- The API on Render, with the same settings as `.env` added as environment variables on Render.
- The database on MongoDB Atlas.

## 6. Maintenance notes

- All interface text is in `src/locales/en.json` and `src/locales/ar.json`. Add a word to both files.
- Run `npm test` in `server` before every push.
- After a deploy, open the live app and check that logging in still works; if Render shows old code, use Manual deploy with "Clear build cache".
