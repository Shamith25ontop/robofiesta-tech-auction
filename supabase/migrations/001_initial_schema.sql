-- ROBOFIESTA x Tech Auction — Initial Schema, RLS, and Atomic RPC Functions
-- Run this in the Supabase SQL Editor or via `supabase db push`.

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 1. SETTINGS (singleton)
CREATE TABLE IF NOT EXISTS settings (
  id INT PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  data JSONB NOT NULL DEFAULT '{
    "starting_balance": 10000,
    "starting_bid": 500,
    "min_increment": 100,
    "quick_bid_increments": [100, 250, 500],
    "lot_timer_seconds": 30,
    "anti_snipe_seconds": 10,
    "closing_mode": "manual",
    "auto_advance": false,
    "max_bid_rate_per_sec": 5,
    "prevent_self_outbid": true,
    "max_techs_per_team": 0,
    "min_techs_per_team": 0,
    "reserve_balance_floor": 0,
    "envelope_reveal_mode": "winner_only",
    "show_balances_public": true,
    "show_queue_public": true,
    "show_leaderboard_public": false,
    "round3_duration_minutes": 180,
    "presentation_duration_seconds": 300,
    "score_aggregation": "average",
    "qualifier_count": 12,
    "event_start_iso": "2026-11-28T09:30:00+05:30",
    "rules_text": "1. Each qualifying team starts with 10,000 Demi Cash (DC).\n2. Technologies start at 500 DC with minimum 100 DC increments.\n3. Mystery Envelopes are auctioned blind; winning team must obey the effect.\n4. In Round 3, teams must meaningfully use EVERY purchased technology as the core of their project.\n5. Auctioneer and Admin decisions are final."
  }'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO settings (id) VALUES (1) ON CONFLICT (id) DO NOTHING;

-- 2. TEAMS
CREATE TABLE IF NOT EXISTS teams (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  code TEXT NOT NULL UNIQUE,
  pin_hash TEXT NOT NULL,
  leader_name TEXT NOT NULL DEFAULT '',
  members TEXT NOT NULL DEFAULT '',
  quiz_score NUMERIC DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'disabled')),
  notes TEXT NOT NULL DEFAULT '',
  active_session_id TEXT,
  allow_multi_device BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. LOTS
CREATE TABLE IF NOT EXISTS lots (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  type TEXT NOT NULL DEFAULT 'tech' CHECK (type IN ('tech', 'envelope')),
  name TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'General',
  description TEXT NOT NULL DEFAULT '',
  base_price INT NOT NULL DEFAULT 500 CHECK (base_price >= 0),
  queue_position INT NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'queued' CHECK (status IN ('queued', 'live', 'sold', 'unsold', 'withdrawn')),
  sold_to_team UUID REFERENCES teams(id) ON DELETE SET NULL,
  sold_price INT,
  created_by_admin_at_runtime BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. ENVELOPE SECRETS (NEVER exposed to public Realtime or anon reads)
CREATE TABLE IF NOT EXISTS envelope_secrets (
  lot_id UUID PRIMARY KEY REFERENCES lots(id) ON DELETE CASCADE,
  kind TEXT NOT NULL CHECK (kind IN ('advantage', 'disadvantage')),
  effect_title TEXT NOT NULL,
  effect_text TEXT NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. AUCTION STATE (singleton)
CREATE TABLE IF NOT EXISTS auction_state (
  id INT PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  phase TEXT NOT NULL DEFAULT 'pre_event' CHECK (phase IN ('pre_event', 'auction', 'build', 'presentation', 'results')),
  current_lot_id UUID REFERENCES lots(id) ON DELETE SET NULL,
  current_bid INT NOT NULL DEFAULT 0,
  leading_team_id UUID REFERENCES teams(id) ON DELETE SET NULL,
  timer_ends_at TIMESTAMPTZ,
  paused_remaining_ms INT,
  status TEXT NOT NULL DEFAULT 'idle' CHECK (status IN ('idle', 'live', 'going_once', 'going_twice', 'paused', 'closing')),
  round3_ends_at TIMESTAMPTZ,
  round3_paused_remaining_ms INT,
  presentation_team_id UUID REFERENCES teams(id) ON DELETE SET NULL,
  presentation_ends_at TIMESTAMPTZ,
  presentation_paused_remaining_ms INT,
  broadcast_message TEXT NOT NULL DEFAULT '',
  broadcast_fullscreen BOOLEAN NOT NULL DEFAULT FALSE,
  revealed_rank_count INT NOT NULL DEFAULT 0,
  results_published BOOLEAN NOT NULL DEFAULT FALSE,
  version BIGINT NOT NULL DEFAULT 1,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO auction_state (id) VALUES (1) ON CONFLICT (id) DO NOTHING;

-- 6. BIDS
CREATE TABLE IF NOT EXISTS bids (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  lot_id UUID NOT NULL REFERENCES lots(id) ON DELETE CASCADE,
  team_id UUID NOT NULL REFERENCES teams(id) ON DELETE CASCADE,
  amount INT NOT NULL CHECK (amount > 0),
  placed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  placed_by TEXT NOT NULL DEFAULT 'team' CHECK (placed_by IN ('team', 'admin_on_behalf')),
  voided BOOLEAN NOT NULL DEFAULT FALSE,
  void_reason TEXT NOT NULL DEFAULT '',
  idempotency_key TEXT UNIQUE
);

CREATE INDEX IF NOT EXISTS idx_bids_lot_placed ON bids (lot_id, placed_at DESC);

-- 7. LEDGER (Team balance = SUM(delta))
CREATE TABLE IF NOT EXISTS ledger (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  team_id UUID NOT NULL REFERENCES teams(id) ON DELETE CASCADE,
  delta INT NOT NULL,
  reason TEXT NOT NULL CHECK (reason IN ('initial', 'purchase', 'refund', 'admin_adjust')),
  lot_id UUID REFERENCES lots(id) ON DELETE SET NULL,
  note TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_by TEXT NOT NULL DEFAULT 'system'
);

CREATE INDEX IF NOT EXISTS idx_ledger_team ON ledger (team_id);

-- 8. SUBMISSIONS (Round 3)
CREATE TABLE IF NOT EXISTS submissions (
  team_id UUID PRIMARY KEY REFERENCES teams(id) ON DELETE CASCADE,
  repo_url TEXT NOT NULL DEFAULT '',
  demo_url TEXT NOT NULL DEFAULT '',
  description TEXT NOT NULL DEFAULT '',
  tech_notes JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  locked BOOLEAN NOT NULL DEFAULT FALSE
);

-- 9. JUDGES
CREATE TABLE IF NOT EXISTS judges (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  code TEXT NOT NULL UNIQUE,
  pin_hash TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'disabled')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 10. SCORES (Judge x Team)
CREATE TABLE IF NOT EXISTS scores (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  judge_id UUID NOT NULL REFERENCES judges(id) ON DELETE CASCADE,
  team_id UUID NOT NULL REFERENCES teams(id) ON DELETE CASCADE,
  innovation INT NOT NULL DEFAULT 0 CHECK (innovation BETWEEN 0 AND 25),
  functionality INT NOT NULL DEFAULT 0 CHECK (functionality BETWEEN 0 AND 25),
  tech_usage INT NOT NULL DEFAULT 0 CHECK (tech_usage BETWEEN 0 AND 40),
  presentation INT NOT NULL DEFAULT 0 CHECK (presentation BETWEEN 0 AND 10),
  comment TEXT NOT NULL DEFAULT '',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  locked BOOLEAN NOT NULL DEFAULT FALSE,
  UNIQUE (judge_id, team_id)
);

-- 11. PRESENTATION ORDER
CREATE TABLE IF NOT EXISTS presentation_order (
  team_id UUID PRIMARY KEY REFERENCES teams(id) ON DELETE CASCADE,
  position INT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'presenting', 'done'))
);

-- 12. AUDIT LOG
CREATE TABLE IF NOT EXISTS audit_log (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor TEXT NOT NULL,
  action TEXT NOT NULL,
  payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 13. SNAPSHOTS
CREATE TABLE IF NOT EXISTS snapshots (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  label TEXT NOT NULL,
  state_json JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_by TEXT NOT NULL DEFAULT 'admin'
);

-- ============================================================
-- ROW LEVEL SECURITY (RLS)
-- ============================================================
ALTER TABLE settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE teams ENABLE ROW LEVEL SECURITY;
ALTER TABLE lots ENABLE ROW LEVEL SECURITY;
ALTER TABLE envelope_secrets ENABLE ROW LEVEL SECURITY;
ALTER TABLE auction_state ENABLE ROW LEVEL SECURITY;
ALTER TABLE bids ENABLE ROW LEVEL SECURITY;
ALTER TABLE ledger ENABLE ROW LEVEL SECURITY;
ALTER TABLE submissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE judges ENABLE ROW LEVEL SECURITY;
ALTER TABLE scores ENABLE ROW LEVEL SECURITY;
ALTER TABLE presentation_order ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit_log ENABLE ROW LEVEL SECURITY;
ALTER TABLE snapshots ENABLE ROW LEVEL SECURITY;

-- Public read-only policies for non-sensitive tables (Realtime broadcasts)
CREATE POLICY "public_read_settings" ON settings FOR SELECT USING (true);
CREATE POLICY "public_read_lots" ON lots FOR SELECT USING (true);
CREATE POLICY "public_read_auction_state" ON auction_state FOR SELECT USING (true);
CREATE POLICY "public_read_bids" ON bids FOR SELECT USING (true);
CREATE POLICY "public_read_ledger" ON ledger FOR SELECT USING (true);
CREATE POLICY "public_read_presentation_order" ON presentation_order FOR SELECT USING (true);
-- Note: teams, envelope_secrets, judges, scores, audit_log, snapshots are read via server API routes
-- using the service_role key so pin_hash and secrets never leak to anon clients.

-- ============================================================
-- ATOMIC POSTGRES FUNCTIONS (RPC) WITH ROW LOCKING
-- ============================================================

-- Helper: get team balance from ledger
CREATE OR REPLACE FUNCTION get_team_balance(p_team_id UUID)
RETURNS INT
LANGUAGE sql
STABLE
AS $$
  SELECT COALESCE(SUM(delta), 0)::INT FROM ledger WHERE team_id = p_team_id;
$$;

-- 1. Atomic Place Bid
CREATE OR REPLACE FUNCTION place_bid(
  p_team_id UUID,
  p_lot_id UUID,
  p_amount INT,
  p_placed_by TEXT DEFAULT 'team',
  p_override_validation BOOLEAN DEFAULT FALSE,
  p_idempotency_key TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_state auction_state%ROWTYPE;
  v_lot lots%ROWTYPE;
  v_team teams%ROWTYPE;
  v_settings JSONB;
  v_balance INT;
  v_min_increment INT;
  v_anti_snipe_sec INT;
  v_prevent_self BOOLEAN;
  v_max_techs INT;
  v_reserve_floor INT;
  v_owned_count INT;
  v_min_valid INT;
  v_bid_id UUID;
  v_existing_bid bids%ROWTYPE;
  v_now TIMESTAMPTZ := NOW();
  v_new_timer TIMESTAMPTZ;
BEGIN
  -- Idempotency check
  IF p_idempotency_key IS NOT NULL THEN
    SELECT * INTO v_existing_bid FROM bids WHERE idempotency_key = p_idempotency_key;
    IF FOUND THEN
      RETURN jsonb_build_object('ok', true, 'duplicate', true, 'bid_id', v_existing_bid.id, 'amount', v_existing_bid.amount);
    END IF;
  END IF;

  -- Lock singleton auction_state row
  SELECT * INTO v_state FROM auction_state WHERE id = 1 FOR UPDATE;
  SELECT data INTO v_settings FROM settings WHERE id = 1;

  v_min_increment := COALESCE((v_settings->>'min_increment')::INT, 100);
  v_anti_snipe_sec := COALESCE((v_settings->>'anti_snipe_seconds')::INT, 10);
  v_prevent_self := COALESCE((v_settings->>'prevent_self_outbid')::BOOLEAN, TRUE);
  v_max_techs := COALESCE((v_settings->>'max_techs_per_team')::INT, 0);
  v_reserve_floor := COALESCE((v_settings->>'reserve_balance_floor')::INT, 0);

  IF v_state.phase <> 'auction' THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Auction is not active');
  END IF;

  IF v_state.status NOT IN ('live', 'going_once', 'going_twice') THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Bidding is currently ' || v_state.status);
  END IF;

  IF v_state.current_lot_id IS NULL OR v_state.current_lot_id <> p_lot_id THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Lot is no longer live');
  END IF;

  -- Check timer expiry (if timer_ends_at is set and passed)
  IF v_state.timer_ends_at IS NOT NULL AND v_now > v_state.timer_ends_at AND NOT p_override_validation THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Lot timer has expired');
  END IF;

  SELECT * INTO v_lot FROM lots WHERE id = p_lot_id FOR UPDATE;
  IF NOT FOUND OR v_lot.status <> 'live' THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Lot is not open for bidding');
  END IF;

  SELECT * INTO v_team FROM teams WHERE id = p_team_id FOR UPDATE;
  IF NOT FOUND OR (v_team.status <> 'active' AND NOT p_override_validation) THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Team is disabled or not found');
  END IF;

  IF NOT p_override_validation THEN
    IF v_prevent_self AND v_state.leading_team_id = p_team_id THEN
      RETURN jsonb_build_object('ok', false, 'error', 'Your team is already the highest bidder');
    END IF;

    IF v_state.leading_team_id IS NULL THEN
      v_min_valid := GREATEST(v_lot.base_price, 1);
    ELSE
      v_min_valid := v_state.current_bid + v_min_increment;
    END IF;

    IF p_amount < v_min_valid THEN
      RETURN jsonb_build_object('ok', false, 'error', 'Outbid a moment ago — minimum bid is ' || v_min_valid || ' DC');
    END IF;

    SELECT COALESCE(SUM(delta), 0)::INT INTO v_balance FROM ledger WHERE team_id = p_team_id;
    IF p_amount > (v_balance - v_reserve_floor) THEN
      RETURN jsonb_build_object('ok', false, 'error', 'Insufficient Demi Cash (balance: ' || v_balance || ' DC)');
    END IF;

    IF v_max_techs > 0 AND v_lot.type = 'tech' THEN
      SELECT COUNT(*)::INT INTO v_owned_count FROM lots WHERE sold_to_team = p_team_id AND type = 'tech' AND status = 'sold';
      IF v_owned_count >= v_max_techs THEN
        RETURN jsonb_build_object('ok', false, 'error', 'Team has reached maximum technologies (' || v_max_techs || ')');
      END IF;
    END IF;
  END IF;

  -- Insert bid
  INSERT INTO bids (lot_id, team_id, amount, placed_at, placed_by, idempotency_key)
  VALUES (p_lot_id, p_team_id, p_amount, v_now, p_placed_by, p_idempotency_key)
  RETURNING id INTO v_bid_id;

  -- Anti-snipe extension
  v_new_timer := v_state.timer_ends_at;
  IF v_state.timer_ends_at IS NOT NULL AND v_anti_snipe_sec > 0 THEN
    IF EXTRACT(EPOCH FROM (v_state.timer_ends_at - v_now)) < v_anti_snipe_sec THEN
      v_new_timer := v_now + (v_anti_snipe_sec || ' seconds')::INTERVAL;
    END IF;
  END IF;

  -- Update auction_state (reset going_once/going_twice back to live on new bid)
  UPDATE auction_state
  SET current_bid = p_amount,
      leading_team_id = p_team_id,
      status = 'live',
      timer_ends_at = v_new_timer,
      version = version + 1,
      updated_at = v_now
  WHERE id = 1;

  RETURN jsonb_build_object(
    'ok', true,
    'bid_id', v_bid_id,
    'amount', p_amount,
    'timer_ends_at', v_new_timer
  );
END;
$$;

-- 2. Atomic Close Current Lot (SOLD or UNSOLD)
CREATE OR REPLACE FUNCTION close_current_lot(
  p_actor TEXT DEFAULT 'host',
  p_mark_unsold BOOLEAN DEFAULT FALSE
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_state auction_state%ROWTYPE;
  v_lot lots%ROWTYPE;
  v_now TIMESTAMPTZ := NOW();
BEGIN
  SELECT * INTO v_state FROM auction_state WHERE id = 1 FOR UPDATE;
  IF v_state.current_lot_id IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'error', 'No current lot');
  END IF;

  SELECT * INTO v_lot FROM lots WHERE id = v_state.current_lot_id FOR UPDATE;

  IF p_mark_unsold OR v_state.leading_team_id IS NULL THEN
    UPDATE lots SET status = 'unsold' WHERE id = v_lot.id;
    UPDATE auction_state
    SET status = 'idle',
        current_lot_id = NULL,
        current_bid = 0,
        leading_team_id = NULL,
        timer_ends_at = NULL,
        paused_remaining_ms = NULL,
        version = version + 1,
        updated_at = v_now
    WHERE id = 1;

    INSERT INTO audit_log (actor, action, payload)
    VALUES (p_actor, 'lot_unsold', jsonb_build_object('lot_id', v_lot.id, 'lot_name', v_lot.name));

    RETURN jsonb_build_object('ok', true, 'outcome', 'unsold', 'lot_id', v_lot.id);
  ELSE
    -- SOLD
    UPDATE lots
    SET status = 'sold',
        sold_to_team = v_state.leading_team_id,
        sold_price = v_state.current_bid
    WHERE id = v_lot.id;

    INSERT INTO ledger (team_id, delta, reason, lot_id, note, created_by)
    VALUES (v_state.leading_team_id, -v_state.current_bid, 'purchase', v_lot.id, 'Won ' || v_lot.name, p_actor);

    UPDATE auction_state
    SET status = 'closing',
        timer_ends_at = NULL,
        paused_remaining_ms = NULL,
        version = version + 1,
        updated_at = v_now
    WHERE id = 1;

    INSERT INTO audit_log (actor, action, payload)
    VALUES (p_actor, 'lot_sold', jsonb_build_object(
      'lot_id', v_lot.id,
      'lot_name', v_lot.name,
      'team_id', v_state.leading_team_id,
      'price', v_state.current_bid
    ));

    RETURN jsonb_build_object(
      'ok', true,
      'outcome', 'sold',
      'lot_id', v_lot.id,
      'team_id', v_state.leading_team_id,
      'price', v_state.current_bid
    );
  END IF;
END;
$$;

-- 3. Atomic Undo Last Sale
CREATE OR REPLACE FUNCTION undo_last_sale(p_actor TEXT DEFAULT 'admin')
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_ledger ledger%ROWTYPE;
  v_lot lots%ROWTYPE;
  v_now TIMESTAMPTZ := NOW();
BEGIN
  SELECT * INTO v_ledger
  FROM ledger
  WHERE reason = 'purchase' AND lot_id IS NOT NULL
  ORDER BY created_at DESC
  LIMIT 1
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'error', 'No sale found to undo');
  END IF;

  SELECT * INTO v_lot FROM lots WHERE id = v_ledger.lot_id FOR UPDATE;
  IF NOT FOUND OR v_lot.status <> 'sold' THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Last purchased lot is not in sold state');
  END IF;

  -- Refund via ledger (never delete ledger history)
  INSERT INTO ledger (team_id, delta, reason, lot_id, note, created_by)
  VALUES (v_ledger.team_id, ABS(v_ledger.delta), 'refund', v_lot.id, 'Undo sale of ' || v_lot.name, p_actor);

  UPDATE lots
  SET status = 'queued',
      sold_to_team = NULL,
      sold_price = NULL
  WHERE id = v_lot.id;

  INSERT INTO audit_log (actor, action, payload)
  VALUES (p_actor, 'undo_last_sale', jsonb_build_object('lot_id', v_lot.id, 'team_id', v_ledger.team_id, 'refund', ABS(v_ledger.delta)));

  RETURN jsonb_build_object('ok', true, 'lot_id', v_lot.id, 'refunded', ABS(v_ledger.delta));
END;
$$;
