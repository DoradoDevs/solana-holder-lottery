# Architecture

`solana-holder-lottery` is a Turborepo monorepo with three workspaces: a Next.js
frontend (`apps/web`), an Express + WebSocket game server (`apps/server`), and a
shared TypeScript package (`packages/shared`). PostgreSQL (via Prisma) is the system
of record; Solana + Helius provide the on-chain layer.

## Components

### `packages/shared`
Pure TypeScript with no runtime dependencies. Exports:
- **types** — game state, events, holders, API/WebSocket message shapes.
- **constants** — round duration (default 600s), payout split (89.5% winner / 10%
  team / 0.5% fee reserve), `MIN_TOKENS_FOR_TICKET` (1,000,000), token decimals,
  announcement times, and the WebSocket channel name.
- **utils** — formatting/helpers (wallet truncation, time/number/SOL formatting,
  ticket calculation, Solscan URL builders).

Both the server and the web app import from `@lotto/shared`, so the ticket math and
event contracts stay identical on both sides.

### `apps/server` (game engine)
Node.js + TypeScript. Responsibilities:

- **`index.ts`** — Express bootstrap. Validates the environment, exposes REST
  endpoints (`/health`, `/api/state`, `/api/winners`, `/api/buys`), mounts the
  Helius webhook router, and starts the WebSocket server (a separate port in dev; the
  same HTTP server in production).
- **`game/timer.ts`** — the heartbeat. A 1-second tick drives the round: periodic
  holder refresh, countdown announcements, per-second state broadcasts, creator-fee
  auto-claim, and round completion. Concurrency locks prevent overlapping ticks or
  double round-endings.
- **`game/state.ts`** — in-memory round state (round number, jackpot, status,
  ticket/holder totals) plus a cached holder list. Backed by the database on restart.
- **`game/holders.ts`** — fetches all token holders (Helius DAS API, with a standard
  RPC fallback), aggregates balances per wallet, computes tickets, and performs the
  **weighted-random winner selection using `crypto.randomInt` (CSPRNG)**.
- **`game/payout.ts`** — loads the fee wallet from its private key, builds and sends
  the payout transaction (winner + optional treasury transfer, scaled to the wallet's
  available balance while reserving rent/fees), and claims PumpFun/PumpSwap creator
  fees via PumpPortal.
- **`game/processor.ts`** — turns detected buys/sells into ticket/holder updates and
  broadcast events.
- **`webhook/helius.ts`** — receives Helius Enhanced Transaction webhooks, verifies
  the HMAC signature, rate-limits by IP, and classifies each event as a buy, sell, or
  fee deposit to the jackpot.
- **`announce/`** — an event bus (`events.ts`) that fans every game event out to
  WebSocket clients and, conditionally, to Telegram (`telegram.ts`) and Twitter/X
  (`twitter.ts`). Integrations self-disable when their credentials are absent.
- **`db/`** — Prisma client and typed queries for rounds, buys, winners, and fee
  accumulation.
- **`lib/`** — startup environment validation and optional Sentry wiring.

### `apps/web` (dashboard)
Next.js 14 (App Router) + Tailwind. Server components fetch initial state from the
API; a client-side WebSocket connection (`lib/websocket.ts`) streams live updates.
Key pieces: the hero timer/jackpot, the animated draw (`LotteryAnimation`), the buy
CTA, the "How to Play" panel, and the `winners/` Hall of Fame. All branding, links,
API/WS URLs, and the buy link are environment-configurable with safe localhost
defaults.

### Data store
PostgreSQL via Prisma. Models: `Round`, `Buy`, `Winner`, `FeeAccumulator`
(see `prisma/schema.prisma`).

### External services
- **Solana RPC** (Helius recommended) — holder reads and payout transactions.
- **Helius webhooks** — real-time buy/sell/fee-deposit detection.
- **PumpPortal** — creator-fee claiming.
- **Telegram / Twitter** — optional announcements.
- **Sentry** — optional error monitoring.

## Data flow

### On-chain activity → jackpot
```
Trader buys/sells token on PumpFun
        │  (1% creator fee → FEE_WALLET)
        ▼
Helius Enhanced Transaction webhook  ──▶  POST /webhook/helius
        │  verify HMAC signature, rate-limit
        ▼
classify: SWAP (buy/sell) or TRANSFER (fee deposit)
        │
        ├─ buy/sell → processor → update tickets/holders → broadcast NEW_BUY / TICKETS_UPDATE
        └─ fee deposit → addToJackpot() + persist FeeAccumulator
```

### Round lifecycle (server-driven)
```
timer tick (1s)
   ├─ every 30s: refresh holders (Helius) + auto-claim creator fees → update jackpot
   ├─ each second: broadcast TIME_UPDATE; emit COUNTDOWN near the end
   └─ at 0:00:
         fetch final holders → compute total tickets
         selectRandomWinner()  ← crypto.randomInt over weighted tickets
         processWinnerPayout()  ← on-chain SOL transfer(s) to winner (+ treasury)
         persist Round + Winner, emit WINNER (or NO_WINNER → jackpot rolls over)
         wait ROUND_DELAY_MS, then startNewRound()
```

### Client updates
```
apps/web (server component)  ──GET /api/state, /api/winners──▶  apps/server
apps/web (client)            ◀──── WebSocket: TIME_UPDATE / TICKETS_UPDATE / ───
                                    DRAWING / WINNER / NO_WINNER / COUNTDOWN
```

### Announcements
```
game event ──▶ announce/events.emit()
                  ├─ broadcast to all WebSocket clients (always)
                  ├─ Telegram message (if TG_BOT_TOKEN set; skips high-frequency events)
                  └─ Twitter tweet (WINNER only, if Twitter creds set)
```

## Deployment shape

- **Frontend:** any Next.js host (e.g. Vercel) or the provided Docker image.
- **Server + WebSocket:** a single Node process (Docker image provided); in
  production the WebSocket shares the HTTP port.
- **Database:** managed PostgreSQL (Neon/Supabase/Railway) or the docker-compose
  container for local use.
- **CI:** GitHub Actions runs lint, type-check, server unit tests, and web E2E on
  every push/PR; `deploy.yml` builds and pushes Docker images to the fork's own
  container registry.

Configuration is entirely environment-driven — see the Configuration section of the
[README](../README.md) and `.env.example`.
