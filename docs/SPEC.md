# ROBOFIESTA · Tech Auction — Live Auction Platform
## Build Specification

**Owner:** Shamith Prasad (E-Cell / organising team, RVITM, Bengaluru).
**Output:** A production-quality, open-source (public GitHub) web app that runs the live auction round of the event, and serves as a portfolio / resume project.

---

## 1. Event Context
- **Fest:** ROBOFIESTA. **Event:** Tech Auction.
- **Round 1:** Qualifying Quiz (Top 12 teams qualify).
- **Round 2 (This App):** Live Tech Auction. 12 teams, 10,000 Demi Cash each, 40+ technologies, starting bid 500, min increment 100. 4 Mystery Envelopes.
- **Round 3:** 3-Hour MVP Hackathon building with purchased stack.
- **Round 4:** 5-minute final judging.

---

## 2. Technical Stack
- **Framework:** Next.js (App Router) + React + TypeScript (strict)
- **Styling:** Tailwind CSS, shadcn/ui, Framer Motion, Lucide icons, Simple Icons
- **Backend/DB:** Supabase Postgres, Row Level Security, Realtime, Auth
- **Business Logic:** Postgres plpgsql functions (SELECT ... FOR UPDATE)
- **Testing:** Vitest, Playwright, Node 12-client concurrency suite
