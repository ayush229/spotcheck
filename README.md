# Spotcheck

Spotcheck reads a document someone sent you, compares it with your sources and shows you which sentences to check in the time you have.

## Run it

Needs Node 24.

```bash
npm install
npm run dev
```

Open http://localhost:3000 and create an account. With no `DATABASE_URL`, data lives in an embedded Postgres under `.data/`, so there is nothing else to install. Every new account gets a finished example review.

To review your own documents, connect Claude in one of two ways:

- each person adds a Claude API key under Settings, or
- set `ANTHROPIC_API_KEY` in `.env.local` to cover everyone on the installation.

## Deploy it

```bash
cp .env.example .env   # set APP_URL, APP_SECRET and POSTGRES_PASSWORD
docker compose up --build -d
```

Put it behind HTTPS. Migrations run on start, and several instances can share one database. `/api/health` reports whether the app can reach it. `.env.example` lists the optional settings: Google and GitHub sign-in, SMTP, daily limits and model names.

Without `SMTP_URL`, email addresses aren't confirmed and people can't reset a forgotten password. Set it before opening sign-up to the public.

## How a review works

| Step | What happens | Where |
| --- | --- | --- |
| Read | Claude Opus splits the document into claims, scores the stakes and links claims that depend on each other. Claims appear as they arrive. | `src/lib/ai/tasks.ts` |
| Compare | Claude Sonnet checks each claim against the sources with citations on. A verdict with no citation is recorded as "not verified". Public facts can be looked up on the web. | `src/lib/ai/tasks.ts` |
| Panel | A fact checker, an executive and a skeptic read it separately. | `src/lib/ai/tasks.ts` |
| Plan | Ordinary code ranks claims by stakes × uncertainty ÷ time. The same input always gives the same plan. | `src/lib/review/budget.ts` |

Progress is saved after every step. If the server stops, another run picks the review up within about two minutes and carries on from the last finished step (`src/lib/server/runner.ts`).

## Work on it

| Command | Does |
| --- | --- |
| `npm test` | Unit tests |
| `npm run build && npm run test:e2e` | Runs the production build in Chrome against a stand-in for Claude |
| `npm run typecheck`, `npm run lint` | Static checks |
| `npm run db:generate` | Creates a migration after you change `src/lib/db/schema.ts` |
| `npm run brand` | Redraws the logo files in `public/brand` |
