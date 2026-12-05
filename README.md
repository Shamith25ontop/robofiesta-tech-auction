# ROBOFIESTA × Tech Auction — Live Event Platform

Real-time technology auction and hackathon platform for **ROBOFIESTA** at RV Institute of Technology and Management, Bengaluru.

## Quick Start

1. **Install dependencies**
   ```bash
   npm install
   ```
2. **Configure environment**
   Copy `.env.example` to `.env.local` and set `ADMIN_PASSWORD`, `HOST_PASSWORD`, and `SESSION_SECRET`.
   - **Supabase Mode (Production):** Fill in `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, and `SUPABASE_SERVICE_ROLE_KEY`, then run `supabase/migrations/001_initial_schema.sql` in the Supabase SQL Editor.
   - **Local Mode (Development / Offline Rehearsal):** Leave the Supabase variables blank. The app runs with an atomic mutex-locked local store (`.local-db.json`) and Server-Sent Events (`/api/events`).
3. **Seed data**
   ```bash
   npx tsx scripts/seed.ts --demo
   ```
4. **Run dev server & tests**
   ```bash
   npm run dev
   npx tsx --test tests/engine.test.ts
   ```

---

## One-Page Event-Day Runbook

### 1. Pre-Event (T-30 min)
- Open `/screen` on the seminar hall projector (full-screen F11).
- Open `/admin` on the coordinator laptop (Password from `ADMIN_PASSWORD`).
- Open `/host` on the auctioneer laptop (Password from `HOST_PASSWORD`).
- In `/admin` → **Teams & Money**, import the Top 12 qualifying teams via CSV (`Name, Leader, Members, QuizScore`) and click **Print Sheet** to distribute Team Codes & PINs.
- Keep **Practice Mode** OFF for the live event (if rehearsed earlier, click **Exit Practice Mode & Restore**).

### 2. Round 2: Live Auction (1 hr 30 min)
- In `/admin` → **Event Control**, switch Phase to **Round 2 · Live Auction**.
- On `/host`, use keyboard shortcuts:
  - `N` — Start next queued lot
  - `Space` — Pause / Resume timer
  - `G` — Going Once → Going Twice
  - `Enter` — SOLD!
  - `U` — Mark Unsold (moves to unsold pool)
  - `A` — Add Lot NOW (for last-second technologies)
- **If a team's Wi-Fi drops:** Use **Bid on Behalf** on `/host` or `/admin`.
- **If venue Wi-Fi fails completely:** Run auction verbally and use **Quick Sell** in `/admin` → **Live Auction**.
- **If a sale was made by mistake:** Click **Undo Sale** (top strip of `/admin` or `/host`) to refund the exact Demi Cash and re-queue the lot.

### 3. Round 3: Project Building (3 hrs)
- Switch Phase to **Round 3 · Project Build**. The 3-hour countdown starts automatically on `/screen` and `/team`.
- Teams submit GitHub/Demo links and "How we used each technology" notes on `/team`.
- At deadline, click **Lock All Submissions** in `/admin` → **Judging & Results**.

### 4. Round 4: Presentations & Results (30 min)
- Click **Draw Presentation Order** in `/admin` → **Judging & Results**, then switch Phase to **Round 4 · Presentations**.
- Click **Start 5m Timer** for each presenting team.
- Judges sign in at `/login?role=judge` and score out of 100 (25 / 25 / 40 / 10).
- Switch Phase to **Final Results**, then click **Reveal Next Rank** one by one for the dramatic projector reveal!
