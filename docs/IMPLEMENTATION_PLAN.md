# ROBOFIESTA Tech Auction · Implementation Plan & System Architecture

**Project:** Live Technology Auction Platform for ROBOFIESTA  
**Host Organization:** E-Cell, RV Institute of Technology and Management (RVITM), Bengaluru  
**Author / Lead:** Shamith Prasad  
**Repository:** [github.com/Shamith25ontop/robofiesta-tech-auction](https://github.com/Shamith25ontop/robofiesta-tech-auction)  
**Target Quality Bar:** Resume-grade, production-hardened, real-time distributed auction system  

---

## 1. System Architecture Overview

```mermaid
flowchart TD
    subgraph Clients["Surfaces & Clients"]
        Display["Projector Display (/display)<br/>1920x1080 · Read-only · No Controls"]
        Team["Team Mobile App (/team)<br/>390x844 · Code + PIN Auth"]
        Admin["Admin Console (/admin)<br/>1440x900 · Supabase Auth · Overrides"]
        Stacks["Public Stacks (/stacks)<br/>Live Tech Inventory for Rd 3 & 4"]
    end

    subgraph Edge["Next.js App Router (Vercel Mumbai bom1)"]
        Routes["Server Actions / Route Handlers<br/>Zod Validation · Session Cookie Verification"]
        TimeSync["/api/time (Server Clock Skew Sync)"]
        RateLimit["Per-Team In-Memory Rate Limiter (5 req/s)"]
    end

    subgraph Database["Supabase Postgres (AWS Mumbai ap-south-1)"]
        RPC["Postgres RPC (plpgsql)<br/>SELECT ... FOR UPDATE Row Locking<br/>place_bid() & finalize_lot()"]
        Tables["Tables: auction_state, lots, teams, bids, ledger, audit_log"]
        RealtimeEngine["Supabase Realtime (CDC / WAL)<br/>WebSockets -> Broadcast to all surfaces"]
    end

    Clients <-->|REST / Server Actions| Routes
    Routes --> RateLimit
    RateLimit --> RPC
    RPC --> Tables
    Tables --> RealtimeEngine
    RealtimeEngine -.->|WebSockets + 2s Polling Fallback| Clients
```

---

## 2. Race-Free Concurrency & Financial Integrity Engine

The hallmark of a high-tier distributed systems project is **zero tolerance for phantom bids, negative balances, and double-spent lots**.

### 2.1 The `place_bid` Transactional Invariant
Every bid is executed inside a single PostgreSQL function (`plpgsql`) with strict isolation:
1. **Row-Level Lock:** `SELECT * FROM lots WHERE id = p_lot_id FOR UPDATE;`
   - Blocks any concurrent bid for the exact same lot until the current transaction commits or rolls back.
2. **State Validations:**
   - Auction state is `live` and not `frozen` or `paused`.
   - Lot status is `open`.
   - Server timestamp check: `now() <= lot.ends_at`.
   - Team is not banned (`banned = false`).
   - Team is not already the leading bidder (`lot.leading_team_id <> p_team_id`).
   - Bid amount $\ge$ `lot.start_price` and $\ge$ `lot.current_price + settings.increment` (unless opening bid).
   - Bid amount $\le$ `team.balance`.
3. **Soft-Close Timer Extension:**
   - If `lot.ends_at - now() < settings.reset_to_s` (default 10s), extend `ends_at = now() + interval '10 seconds'`.
4. **State Transition:**
   - Record in `bids` table with `idempotency_key`.
   - Update `lots.current_price`, `lots.leading_team_id`, increment `lots.version`.
   - Return structured response: `{ ok: true, current_price, leading_team_id, ends_at }`.

### 2.2 Financial Ledger (Double-Entry Append-Only)
- Funds are **never** directly deducted on bid placement (to prevent blocking team liquidity during active bidding wars).
- Funds are only deducted when the lot transitions to **`sold`** inside `finalize_lot()`.
- **Hard DB Invariant:**
  $$\text{teams.balance} = \sum_{\text{entry} \in \text{ledger}} \text{entry.delta}$$
- Every refund, bonus, penalty, or admin override appends a row to `ledger` with actor and timestamp.

---

## 3. Data Model Schema

```sql
-- 1. Singleton Auction State
CREATE TABLE auction_state (
  id INT PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  status TEXT NOT NULL CHECK (status IN ('not_started', 'live', 'paused', 'ended')),
  frozen BOOLEAN NOT NULL DEFAULT false,
  current_lot_id UUID NULL REFERENCES lots(id),
  phase TEXT NOT NULL CHECK (phase IN ('idle', 'open', 'going_once', 'going_twice', 'sold', 'unsold')),
  session_started_at TIMESTAMPTZ NULL,
  session_duration_s INT NOT NULL DEFAULT 5400, -- 90 mins
  paused_at TIMESTAMPTZ NULL,
  paused_total_s INT NOT NULL DEFAULT 0,
  settings JSONB NOT NULL DEFAULT '{
    "start_cash": 10000,
    "min_increment": 100,
    "bid_window_s": 30,
    "reset_to_s": 10,
    "envelope_reveal": "public",
    "phases_enabled": true
  }'::jsonb
);

-- 2. Teams & Secrets
CREATE TABLE teams (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL UNIQUE,
  code TEXT NOT NULL UNIQUE,
  members TEXT[] NOT NULL DEFAULT '{}',
  balance INT NOT NULL CHECK (balance >= 0),
  banned BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE team_secrets (
  team_id UUID PRIMARY KEY REFERENCES teams(id) ON DELETE CASCADE,
  pin_hash TEXT NOT NULL
);

-- 3. Lots & Mystery Envelopes
CREATE TABLE lots (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  kind TEXT NOT NULL CHECK (kind IN ('tech', 'envelope')),
  name TEXT NOT NULL,
  category TEXT NOT NULL,
  icon_slug TEXT NOT NULL,
  description TEXT,
  start_price INT NOT NULL DEFAULT 500,
  current_price INT NOT NULL DEFAULT 500,
  status TEXT NOT NULL CHECK (status IN ('queued', 'open', 'sold', 'unsold')),
  queue_position INT NOT NULL,
  leading_team_id UUID NULL REFERENCES teams(id),
  ends_at TIMESTAMPTZ NULL,
  version INT NOT NULL DEFAULT 0,
  sold_to UUID NULL REFERENCES teams(id),
  sold_price INT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE envelope_effects (
  lot_id UUID PRIMARY KEY REFERENCES lots(id) ON DELETE CASCADE,
  polarity TEXT NOT NULL CHECK (polarity IN ('advantage', 'disadvantage')),
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  effect JSONB NOT NULL, -- e.g. {"cash_delta": 1500} or {"rule": "Must use Python"}
  revealed BOOLEAN NOT NULL DEFAULT false
);

-- 4. Bids (Append-Only)
CREATE TABLE bids (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  lot_id UUID NOT NULL REFERENCES lots(id),
  team_id UUID NOT NULL REFERENCES teams(id),
  amount INT NOT NULL,
  placed_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  source TEXT NOT NULL CHECK (source IN ('team', 'admin')),
  idempotency_key TEXT NOT NULL UNIQUE,
  voided BOOLEAN NOT NULL DEFAULT false
);

-- 5. Ledger & Audit Trail
CREATE TABLE ledger (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  team_id UUID NOT NULL REFERENCES teams(id),
  delta INT NOT NULL,
  reason TEXT NOT NULL,
  lot_id UUID NULL REFERENCES lots(id),
  note TEXT,
  actor TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE audit_log (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor TEXT NOT NULL,
  action TEXT NOT NULL,
  payload JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
```

---

## 4. Frontend Architecture & Design System (Figma Blueprint)

### 4.1 Design Tokens (§11 Spec)
- **Colors:**
  - Background: `#0B0D12` (OLED / Terminal Black)
  - Surface: `#12151C` (Dark Slate Card)
  - Elevated: `#1A1E28` (Interactive Surface)
  - Border: `#262B38` (Subtle Grid Stroke)
  - Text Primary: `#E8ECF4`
  - Text Muted: `#8A93A6`
  - Money / Demi Cash Gold: `#F5B83D`
  - Live / Active Cyan: `#3DD6F5`
  - Success Green: `#3DDC97`
  - Danger / Error Red: `#FF5C6C`
  - Mystery Envelope Purple: `#A78BFA`
- **Typography:**
  - Display & Headings: `Space Grotesk` (700)
  - Interface & Labels: `Inter` (400, 500, 600)
  - Prices, Numbers, Timers: `JetBrains Mono` (`tabular-nums`)
- **Key Dimensions:**
  - Projector Screen: Price $\ge 160\text{px}$, Lot Name $\ge 96\text{px}$, Ticker $\ge 28\text{px}$

### 4.2 Component Catalog (Figma & Code Match)
1. `Button` (Primary Gold, Secondary Slate, Destructive Red, Outline Cyan)
2. `PriceDisplay` (Framer Motion counter animation + JetBrains Mono)
3. `TimerRing` (SVG circular countdown with soft-close flash)
4. `PhaseBanner` (`OPEN`, `GOING ONCE`, `GOING TWICE`, `SOLD`, `UNSOLD`, `PAUSED`)
5. `LotCard` (Large visual icon, category badge, start price)
6. `BidInput` & `QuickBidButtons` (`+100`, `+200`, `+500`, custom input)
7. `TeamChip` & `BalancePill` (Live balance indicator with glow on deduction/addition)
8. `BidTickerRow` (Realtime live stream of last 8 bids)
9. `TeamLeaderboardRow` (12 teams with holdings and cash status)
10. `EnvelopeCard` (Sealed state $\to$ dramatic 3D flip $\to$ polarity color reveal)
11. `AdminControlBar` (Quick hammer, pause, skip, add lot)
12. `OverridePanel` (11 logged admin interventions)
13. `PacingPanel` (Pacing telemetry: lots remaining vs. session clock)
14. `StackCard` & `TechChip` (Team tech stack visual cards for Rounds 3 & 4)

---

## 5. Milestone Breakdown (M0 – M7)

| Milestone | Deliverables | Verification Criteria |
|---|---|---|
| **M0: Foundation** | Repo setup, Next.js 16 + React 19 + Tailwind CSS, shadcn/ui setup, GitHub Actions CI, `.env.example`, pre-commit hooks | `pnpm lint && pnpm build` passes in CI |
| **M1: Core Engine** | Supabase migrations, RLS policies, `place_bid` & `finalize_lot` RPCs, ledger triggers, concurrency suite | 12 simultaneous automated bids resolve with 1 winner and exact ledger balance |
| **M2: Admin Console** | Queue manager (drag-drop, add lot now), live lot control bar, paddle mode, pacing panel, credentials CSV generator | Admin can inject lot into "next" within 5s and record bids |
| **M3: Team App** | Team auth (code+PIN), live bidding screen, quick-raise chips, "My stack", catalog browser | Mobile UI (390px) responsive, instant outbid feedback, optimistic reconciliation |
| **M4: Projector Display** | 1920x1080 display view, giant animated typography, audio synth/effects (gavel, tick), live ticker, leaderboard | Tested at 15m legibility, zero scrollbars, auto-reconnects on drop |
| **M5: Envelopes & Overrides** | Blind envelope queueing, reveal animations, 11 override powers, audit log viewer, undo sale | Admin can undo sale and refund ledger in 1 click |
| **M6: Hardening & Sim** | Bot auction simulator (12 bot teams running 90-min sim), 2s polling fallback, rate limiting, Playwright e2e | 90-min simulation completes with 0 invariant errors |
| **M7: Production & Resume** | Deployment to Vercel/Supabase (Mumbai), README architecture diagrams, benchmark reports, runbook | Live public demo URL, documentation, release `v1.0.0` |
