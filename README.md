# solana-holder-lottery

Token-holder lottery on Solana with automated on-chain payouts.

## Overview

`solana-holder-lottery` is a self-hostable, real-time lottery for any SPL / PumpFun
token. Every holder of the token is automatically entered based on how many tokens
they hold — every 1,000,000 tokens equals one lottery ticket. On a fixed timer
(default: every 10 minutes) the server draws one weighted-random ticket and sends
the winner their prize directly on-chain, with a configurable team cut. The jackpot
is funded by the token's PumpFun creator fees, which the server auto-claims.

It's built for creators who want a simple, transparent, "hold-to-play" mechanic
around their token. You bring your own token, wallet, RPC key, and infrastructure —
nothing in this repo points at anyone else's servers.

## Features

- **Holder-weighted draws** — tickets are derived from live on-chain token balances
  (1 ticket per 1M tokens); more tokens = better odds.
- **Cryptographically fair winner selection** — draws use Node's CSPRNG
  (`crypto.randomInt`), not `Math.random()`.
- **Automated on-chain payouts** — the winner is paid in SOL automatically, with a
  configurable split between winner and team treasury (default 89.5% / 10%, with a
  small reserve kept for transaction fees).
- **Auto-claiming of PumpFun/PumpSwap creator fees** to fund the jackpot.
- **Real-time dashboard** — Next.js frontend with a live countdown timer, jackpot,
  ticket/holder counters, an animated draw, and a winners "Hall of Fame".
- **Live updates over WebSocket** — round state is pushed to every connected client.
- **Helius webhook ingestion** — detects buys/sells and fee deposits, with HMAC
  signature verification and basic rate limiting.
- **Optional announcements** — Telegram bot commands + broadcasts and Twitter/X
  winner tweets, all toggled purely by whether their credentials are configured.
- **Persistent history** — rounds, buys, winners, and fee accumulation stored in
  PostgreSQL via Prisma.
- **Production-ready packaging** — Dockerfiles, docker-compose, GitHub Actions CI,
  and optional Sentry error monitoring.

## Tech stack

- **Monorepo:** Turborepo + npm workspaces
- **Frontend (`apps/web`):** Next.js 14 (App Router), React 18, Tailwind CSS,
  WebSocket client
- **Backend (`apps/server`):** Node.js + TypeScript, Express, `ws` WebSocket server
- **Shared (`packages/shared`):** TypeScript types, constants, and utilities
- **Blockchain:** `@solana/web3.js`, Helius RPC + Enhanced Transaction webhooks,
  PumpPortal for creator-fee claiming
- **Database:** PostgreSQL via Prisma
- **Integrations:** Telegram (`telegraf`), Twitter/X (`twitter-api-v2`), Sentry
- **Tooling:** Vitest (server unit tests), Playwright (web E2E), Docker, GitHub Actions

## Screenshots / demo

> The frontend is a dark, arcade-style dashboard with a live timer, jackpot counter,
> animated ticket draw, and a winners table. Drop screenshots or a GIF here after
> running it locally — save images under `apps/web/public/` and reference them, e.g.
> `![Dashboard](apps/web/public/screenshot-dashboard.png)`.

## Prerequisites

You must supply all of the following yourself:

- **Node.js 18+** and **npm 10+**
- **PostgreSQL** — either the bundled Docker container or a managed instance
  (Neon, Supabase, Railway, etc.)
- **A Solana wallet** dedicated to payouts (never your main wallet) — you'll need its
  base58 private key.
- **An SPL / PumpFun token** you control, with its creator fee wallet set to your
  fee wallet.
- **A Helius API key** (free tier works) — <https://dev.helius.xyz> — for fast holder
  queries and webhooks.
- **Optional:** a Telegram bot token + chat ID, Twitter/X API credentials, and a
  Sentry DSN.

## Setup & installation

```bash
# 1. Clone
git clone https://github.com/DoradoDevs/solana-holder-lottery.git
cd solana-holder-lottery

# 2. Install dependencies (npm workspaces)
npm install

# 3. Configure environment
cp .env.example .env
#   Edit .env and fill in YOUR values (see the Configuration table below).
#   The frontend can also read apps/web/.env.local — see apps/web/.env.example.

# 4. Start PostgreSQL (bundled local container) — or point DATABASE_URL at your own
docker-compose up -d postgres

# 5. Generate the Prisma client and push the schema
npm run db:generate
npm run db:push

# 6. Run everything in dev mode (server + web)
npm run dev
```

By default the web app runs on <http://localhost:3000>, the API on `:3001`, and the
dev WebSocket on `:3002`.

## Configuration

All configuration is via environment variables. Copy `.env.example` to `.env` and
fill in your own values. Frontend (`NEXT_PUBLIC_*`) vars may also live in
`apps/web/.env.local`. **Never commit a real `.env`** — it is gitignored.

### Server / backend

| Name | Required? | What it does | Where to get it |
|------|-----------|--------------|-----------------|
| `DATABASE_URL` | Yes | PostgreSQL connection string used by Prisma. | Local docker-compose or a managed Postgres (Neon/Supabase/Railway). |
| `SOLANA_RPC_URL` | Recommended | RPC endpoint for reading holders and sending payouts. Falls back to the public mainnet RPC (rate limited) if unset. | Helius, QuickNode, or any Solana RPC. |
| `LOTTO_TOKEN_CA` | Yes | Mint (contract) address of your lottery token. | Your token launch (e.g. PumpFun). |
| `FEE_WALLET` | Yes | Public address that receives creator fees and pays out winners (the jackpot wallet). | Wallet you create. |
| `FEE_WALLET_PRIVATE_KEY` | Yes | Base58 private key for `FEE_WALLET`; needed to send payouts. Use a dedicated wallet. | Wallet you create. |
| `TREASURY_WALLET` | No | Public address that receives the team/treasury cut. If unset, the team cut stays in the fee wallet. | Your wallet. |
| `HELIUS_API_KEY` | Recommended | Enables fast holder queries via the Helius DAS API and webhook verification. | <https://dev.helius.xyz> |
| `HELIUS_RPC_URL` | No | Full Helius RPC URL; overrides the derived one if set. | Helius dashboard. |
| `HELIUS_WEBHOOK_SECRET` | Recommended (required in prod) | Shared secret for verifying Helius webhook signatures. Without it, webhooks are unauthenticated in dev and rejected in prod. | Set when creating the Helius webhook. |
| `TG_BOT_TOKEN` | No | Telegram bot token; enables Telegram commands/announcements. | @BotFather on Telegram. |
| `TG_CHAT_ID` | No | Target Telegram chat/channel ID for broadcasts. | Your channel (e.g. `-100...`). |
| `TWITTER_API_KEY` | No | Twitter/X API key (all four Twitter vars required to enable tweets). | <https://developer.twitter.com> |
| `TWITTER_API_SECRET` | No | Twitter/X API secret. | Twitter developer portal. |
| `TWITTER_ACCESS_TOKEN` | No | Twitter/X access token. | Twitter developer portal. |
| `TWITTER_ACCESS_SECRET` | No | Twitter/X access token secret. | Twitter developer portal. |
| `PORT` | No | HTTP API port (default `3001`). | — |
| `WS_PORT` | No | WebSocket port in dev (default `3002`; in prod WS shares the HTTP port). | — |
| `FRONTEND_URL` | No | Public URL of your frontend, shown in announcements. Defaults to `http://localhost:3000`. | Your deployment. |
| `NODE_ENV` | No | `development` or `production`. | — |
| `POSTGRES_PASSWORD` | No | Password for the bundled local Postgres container. Local dev only. Defaults to `localdev`. | — |
| `SENTRY_DSN` | No | Server-side Sentry DSN for error monitoring. | <https://sentry.io> |
| `SENTRY_ORG` / `SENTRY_PROJECT` | No | Sentry org/project slugs (source-map upload at build). | Sentry dashboard. |

### Frontend (`apps/web`, exposed to the browser — no secrets)

| Name | Required? | What it does | Where to get it |
|------|-----------|--------------|-----------------|
| `NEXT_PUBLIC_API_URL` | No | Game server API URL. Defaults to `http://localhost:3001`. | Your server deployment. |
| `NEXT_PUBLIC_WS_URL` | No | WebSocket endpoint. Defaults to `ws://localhost:3002`. | Your server deployment. |
| `NEXT_PUBLIC_TOKEN_CA` | No | Token mint shown in the UI. | Your token. |
| `NEXT_PUBLIC_PUMPFUN_URL` | No | Buy link for your token. Defaults to `https://pump.fun`. | Your token page. |
| `NEXT_PUBLIC_SITE_URL` | No | Canonical site URL for SEO/OpenGraph. Defaults to `http://localhost:3000`. | Your domain. |
| `NEXT_PUBLIC_TWITTER_URL` | No | Link for the Twitter/X icon. Blank by default. | Your account. |
| `NEXT_PUBLIC_TELEGRAM_URL` | No | Link for the Telegram icon. Blank by default. | Your channel. |
| `NEXT_PUBLIC_TWITTER_HANDLE` | No | Handle for Twitter Card metadata (e.g. `@yourproject`). | Your account. |
| `NEXT_PUBLIC_SENTRY_DSN` | No | Browser Sentry DSN. | Sentry dashboard. |

## Usage

### Development

```bash
npm run dev            # run server + web together (turbo)
npm run dev:server     # server only
npm run dev:web        # web only
```

### Tests

```bash
npm test               # all workspaces
npm run test:server    # server unit tests (Vitest)
npm run test:web       # web E2E (Playwright)
```

### Production build

```bash
npm run build          # build shared, server, and web
npm run start          # start the built apps
```

### With Docker

```bash
# Fill in .env first, then:
docker-compose up --build
```

This brings up PostgreSQL, the game server (HTTP + WebSocket), and the web frontend.

### Connecting on-chain activity

1. Launch your token and set its creator fee wallet to your `FEE_WALLET`.
2. Create a Helius **Enhanced Transactions** webhook pointing at
   `https://YOUR_SERVER/webhook/helius`, watching your `LOTTO_TOKEN_CA`, for `SWAP`
   and `TRANSFER` types, and set the webhook secret as `HELIUS_WEBHOOK_SECRET`.
3. Fund `FEE_WALLET` with a little SOL for the initial jackpot seed and payout fees.

The server manages rounds automatically: it claims creator fees, refreshes holders,
runs the countdown, draws a weighted-random winner, pays out on-chain, records the
result, and starts the next round.

## Project structure

```
solana-holder-lottery/
├── apps/
│   ├── server/        # Express + WebSocket game server
│   │   └── src/
│   │       ├── game/      # timer, round state, holders, payout, winner draw
│   │       ├── webhook/    # Helius webhook handler
│   │       ├── announce/   # Telegram + Twitter + event bus
│   │       ├── db/         # Prisma client + queries
│   │       └── lib/        # env validation, Sentry
│   └── web/           # Next.js dashboard (timer, jackpot, winners, animation)
├── packages/
│   └── shared/        # shared TypeScript types, constants, utils
├── prisma/            # Prisma schema (Round, Buy, Winner, FeeAccumulator)
├── docker-compose.yml # local Postgres + server + web
└── docs/
    └── ARCHITECTURE.md
```

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for components and data flow.

## Security notes

- **Bring your own keys.** No credentials ship with this repo. Configure everything
  via `.env` (gitignored); only `.env.example` with placeholder values is committed.
- **The fee wallet private key controls the jackpot.** Use a wallet dedicated to this
  purpose, never your main wallet. Keep `FEE_WALLET_PRIVATE_KEY` out of source control
  and out of the browser bundle (it is a server-only variable).
- **Set `HELIUS_WEBHOOK_SECRET` in production.** The webhook handler verifies an HMAC
  signature and will reject unsigned requests when running with `NODE_ENV=production`.
- **Winner selection uses a CSPRNG** (`crypto.randomInt`) so draws are unbiased and
  not predictable from client-visible state.
- **`NEXT_PUBLIC_*` variables are shipped to browsers** — never put secrets there.
- Rotate any key you suspect has been exposed. The default local Postgres password is
  for local development only; change it for any real deployment.

## Disclaimer

This software involves wagering. Check your local laws. Provided as-is with no
warranty.

Running a token-based lottery may be regulated or prohibited in your jurisdiction.
You are solely responsible for legal compliance, for the funds handled by the fee
wallet, and for how you operate any deployment. This project is provided for
educational and self-hosted use.

## License

Released under the [MIT License](LICENSE).
