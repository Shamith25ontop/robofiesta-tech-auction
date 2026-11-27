# ROBOFIESTA · Tech Auction — Live Auction Platform

[![CI](https://github.com/Shamith25ontop/robofiesta-tech-auction/actions/workflows/ci.yml/badge.svg)](https://github.com/Shamith25ontop/robofiesta-tech-auction/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](https://opensource.org/licenses/MIT)

Real-time live technology auction platform built for **ROBOFIESTA** (RV Institute of Technology and Management, Bengaluru).

Designed for low-latency live audience bidding, strict transactional ledger integrity, and dramatic projector visuals across 12 competing teams.

---

## 🏛️ Event & Round Flow

- **Round 1:** Qualifying Quiz (Top 12 teams qualify).
- **Round 2 (This App):** Live Tech Auction with **10,000 Demi Cash** per team, 40+ technologies, soft-close timer, and 4 mystery envelopes.
- **Round 3:** 3-Hour MVP Hackathon building with purchased stack.
- **Round 4:** 5-minute final judging based on technological integration and prototype execution.

---

## ⚡ Architecture & Concurrency Control

Bidding under pressure requires zero phantom bids, no duplicate sales, and strict balance invariants:

```mermaid
flowchart LR
    Display["Projector Display (/display)"]
    Team["Team App (/team)"]
    Admin["Admin Console (/admin)"]

    NextServer["Next.js Route Handlers"]
    PostgresRPC["Postgres plpgsql RPC (SELECT ... FOR UPDATE)"]
    Ledger["Append-Only Ledger (SUM == Balance)"]
    Realtime["Supabase Realtime (CDC)"]

    Team -->|Place Bid| NextServer
    NextServer --> PostgresRPC
    PostgresRPC --> Ledger
    Ledger --> Realtime
    Realtime -.-> Display
    Realtime -.-> Team
    Realtime -.-> Admin
```

### Key Engineering Features
1. **Row-Locked Bids:** All bids are evaluated inside PostgreSQL `place_bid()` with `SELECT ... FOR UPDATE` row locking.
2. **Soft-Close Extension:** Anti-sniping countdown resets to at least 10s on valid late bids.
3. **Double-Entry Ledger:** Balance strictly equals `SUM(ledger.delta)`.
4. **Resilient Realtime:** WebSockets with automatic 2-second polling fallback.
5. **Admin Override Suite:** 11 fully logged and reversible intervention capabilities.

---

## 📂 Documentation

- [Implementation Plan & Architecture](docs/IMPLEMENTATION_PLAN.md)

---

## 🛠️ Tech Stack

- **Frontend:** Next.js (App Router), React, TypeScript, Tailwind CSS, Framer Motion, shadcn/ui, Lucide Icons
- **Backend & Database:** Supabase Postgres, plpgsql RPC functions, Row Level Security, Supabase Realtime
- **Testing:** Vitest, Playwright, Node Concurrency Harness
- **DevOps:** GitHub Actions, Vercel (bom1 Mumbai), Supabase (ap-south-1 Mumbai)

---

## 📄 License
MIT License. Developed for ROBOFIESTA by Shamith Prasad (E-Cell, RVITM).
