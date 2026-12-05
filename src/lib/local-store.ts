import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { EventEmitter } from 'events';
import {
  AuctionState,
  AuditLogEntry,
  Bid,
  EnvelopeKind,
  EnvelopeSecret,
  EventPhase,
  Judge,
  LeaderboardEntry,
  LedgerEntry,
  Lot,
  LotStatus,
  LotType,
  PresentationSlot,
  PublicTeam,
  Score,
  Settings,
  Snapshot,
  Submission,
  Team,
} from './types';
import {
  DEFAULT_SETTINGS,
  DEMO_TEAMS,
  SEED_ENVELOPES,
  SEED_TECHNOLOGIES,
} from './catalog';
import { hashPin } from './auth';
import { getSupabaseAdmin, isSupabaseConfigured } from './supabase';

export interface LocalDatabase {
  settings: Settings;
  teams: Team[];
  lots: Lot[];
  envelope_secrets: EnvelopeSecret[];
  auction_state: AuctionState;
  bids: Bid[];
  ledger: LedgerEntry[];
  submissions: Submission[];
  judges: Judge[];
  scores: Score[];
  score_overrides: Record<string, { score: number; reason: string }>;
  presentation_order: PresentationSlot[];
  audit_log: AuditLogEntry[];
  snapshots: Snapshot[];
  practice_mode: boolean;
  practice_backup: string | null;
}

const DB_PATH = path.join(process.cwd(), '.local-db.json');

// Global emitter for SSE real-time push
const globalForEmitter = globalThis as unknown as {
  __taEmitter?: EventEmitter;
  __taMutex?: Promise<void>;
  __taDb?: LocalDatabase;
};

export const stateEmitter: EventEmitter =
  globalForEmitter.__taEmitter ?? (globalForEmitter.__taEmitter = new EventEmitter());
stateEmitter.setMaxListeners(200);

function nowIso(): string {
  return new Date().toISOString();
}

function makeDefaultAuctionState(): AuctionState {
  return {
    phase: 'pre_event',
    current_lot_id: null,
    current_bid: 0,
    leading_team_id: null,
    timer_ends_at: null,
    paused_remaining_ms: null,
    status: 'idle',
    round3_ends_at: null,
    round3_paused_remaining_ms: null,
    presentation_team_id: null,
    presentation_ends_at: null,
    presentation_paused_remaining_ms: null,
    broadcast_message: '',
    broadcast_fullscreen: false,
    revealed_rank_count: 0,
    results_published: false,
    version: 1,
    updated_at: nowIso(),
  };
}

export function createSeededDatabase(withDemoTeams = true): LocalDatabase {
  const settings: Settings = { ...DEFAULT_SETTINGS };
  const lots: Lot[] = [];
  const envelope_secrets: EnvelopeSecret[] = [];

  // Interleave 40 techs + 4 envelopes at their queue positions
  let pos = 1;
  const envMap = new Map(SEED_ENVELOPES.map((e) => [e.queue_position, e]));

  for (const tech of SEED_TECHNOLOGIES) {
    while (envMap.has(pos)) {
      const env = envMap.get(pos)!;
      const lotId = crypto.randomUUID();
      lots.push({
        id: lotId,
        type: 'envelope',
        name: env.name,
        category: 'Mystery Envelope',
        description: 'Sealed envelope. Contents revealed only after purchase.',
        base_price: env.base_price,
        queue_position: pos,
        status: 'queued',
        sold_to_team: null,
        sold_price: null,
        created_by_admin_at_runtime: false,
        created_at: nowIso(),
      });
      envelope_secrets.push({
        lot_id: lotId,
        kind: env.kind,
        effect_title: env.effect_title,
        effect_text: env.effect_text,
        updated_at: nowIso(),
      });
      envMap.delete(pos);
      pos++;
    }
    lots.push({
      id: crypto.randomUUID(),
      type: 'tech',
      name: tech.name,
      category: tech.category,
      description: tech.description,
      base_price: tech.base_price,
      queue_position: pos,
      status: 'queued',
      sold_to_team: null,
      sold_price: null,
      created_by_admin_at_runtime: false,
      created_at: nowIso(),
    });
    pos++;
  }
  for (const [, env] of envMap) {
    const lotId = crypto.randomUUID();
    lots.push({
      id: lotId,
      type: 'envelope',
      name: env.name,
      category: 'Mystery Envelope',
      description: 'Sealed envelope. Contents revealed only after purchase.',
      base_price: env.base_price,
      queue_position: pos++,
      status: 'queued',
      sold_to_team: null,
      sold_price: null,
      created_by_admin_at_runtime: false,
      created_at: nowIso(),
    });
    envelope_secrets.push({
      lot_id: lotId,
      kind: env.kind,
      effect_title: env.effect_title,
      effect_text: env.effect_text,
      updated_at: nowIso(),
    });
  }

  const teams: Team[] = [];
  const ledger: LedgerEntry[] = [];
  if (withDemoTeams) {
    for (const dt of DEMO_TEAMS) {
      const id = crypto.randomUUID();
      teams.push({
        id,
        name: dt.name,
        code: dt.code,
        pin_hash: hashPin(dt.pin),
        leader_name: dt.leader_name,
        members: dt.members,
        quiz_score: dt.quiz_score,
        status: 'active',
        notes: '',
        active_session_id: null,
        allow_multi_device: true,
        created_at: nowIso(),
      });
      ledger.push({
        id: crypto.randomUUID(),
        team_id: id,
        delta: settings.starting_balance,
        reason: 'initial',
        lot_id: null,
        note: 'Initial starting Demi Cash',
        created_at: nowIso(),
        created_by: 'system',
      });
    }
  }

  const judges: Judge[] = [
    {
      id: crypto.randomUUID(),
      name: 'Judge Alpha',
      code: 'J01',
      pin_hash: hashPin('9001'),
      status: 'active',
      created_at: nowIso(),
    },
    {
      id: crypto.randomUUID(),
      name: 'Judge Beta',
      code: 'J02',
      pin_hash: hashPin('9002'),
      status: 'active',
      created_at: nowIso(),
    },
  ];

  return {
    settings,
    teams,
    lots,
    envelope_secrets,
    auction_state: makeDefaultAuctionState(),
    bids: [],
    ledger,
    submissions: [],
    judges,
    scores: [],
    score_overrides: {},
    presentation_order: [],
    audit_log: [
      {
        id: crypto.randomUUID(),
        actor: 'system',
        action: 'seed_initialized',
        payload: { techs: SEED_TECHNOLOGIES.length, envelopes: SEED_ENVELOPES.length, teams: teams.length },
        created_at: nowIso(),
      },
    ],
    snapshots: [],
    practice_mode: false,
    practice_backup: null,
  };
}

function loadDb(): LocalDatabase {
  if (globalForEmitter.__taDb) return globalForEmitter.__taDb;
  if (fs.existsSync(DB_PATH)) {
    try {
      const raw = fs.readFileSync(DB_PATH, 'utf8');
      const parsed = JSON.parse(raw) as LocalDatabase;
      globalForEmitter.__taDb = parsed;
      return parsed;
    } catch {
      // Fallback to fresh seed if corrupted
    }
  }
  const seeded = createSeededDatabase(true);
  globalForEmitter.__taDb = seeded;
  persistDb(seeded);
  return seeded;
}

function persistDb(db: LocalDatabase) {
  try {
    fs.writeFileSync(DB_PATH, JSON.stringify(db, null, 2), 'utf8');
  } catch {
    // Ignore write errors in read-only test environments
  }
}

async function loadDbFromSupabase(): Promise<{ rev: number; db: LocalDatabase }> {
  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase
    .from('auction_db_store')
    .select('rev, data')
    .eq('id', 1)
    .maybeSingle();

  if (error) {
    throw new Error(`Supabase read error: ${error.message}`);
  }
  if (data && data.data) {
    return { rev: Number(data.rev), db: data.data as LocalDatabase };
  }

  // First-time initialization: seed Supabase store
  const seeded = createSeededDatabase(true);
  const { error: insertErr } = await supabase
    .from('auction_db_store')
    .insert({ id: 1, rev: 1, data: seeded });
  if (insertErr) {
    // Another concurrent request may have just inserted row 1
    const retry = await supabase
      .from('auction_db_store')
      .select('rev, data')
      .eq('id', 1)
      .single();
    if (retry.data?.data) {
      return { rev: Number(retry.data.rev), db: retry.data.data as LocalDatabase };
    }
    throw new Error(`Supabase seed error: ${insertErr.message}`);
  }
  return { rev: 1, db: seeded };
}

export async function withLock<T>(fn: (db: LocalDatabase) => T | Promise<T>, emit = true): Promise<T> {
  if (isSupabaseConfigured()) {
    const supabase = getSupabaseAdmin();
    for (let attempt = 0; attempt < 6; attempt++) {
      const { rev, db } = await loadDbFromSupabase();
      const snapshotBefore = JSON.stringify(db);
      const result = await fn(db);
      const snapshotAfter = JSON.stringify(db);

      // Skip write if read-only / unchanged
      if (snapshotBefore === snapshotAfter) {
        return result;
      }

      const { data: updated, error } = await supabase
        .from('auction_db_store')
        .update({ rev: rev + 1, data: db, updated_at: new Date().toISOString() })
        .eq('id', 1)
        .eq('rev', rev)
        .select('rev')
        .maybeSingle();

      if (error) {
        throw new Error(`Supabase write error: ${error.message}`);
      }
      if (updated) {
        if (emit) {
          stateEmitter.emit('update', { version: db.auction_state.version, ts: Date.now() });
        }
        return result;
      }
      // Optimistic concurrency conflict: brief backoff & retry
      await new Promise((r) => setTimeout(r, 25 + attempt * 20));
    }
    throw new Error('Concurrent update conflict — please retry');
  }

  const prev = globalForEmitter.__taMutex ?? Promise.resolve();
  let release!: () => void;
  const next = new Promise<void>((res) => {
    release = res;
  });
  globalForEmitter.__taMutex = next;
  await prev;
  try {
    const db = loadDb();
    const result = await fn(db);
    persistDb(db);
    if (emit) {
      stateEmitter.emit('update', { version: db.auction_state.version, ts: Date.now() });
    }
    return result;
  } finally {
    release();
  }
}

export function getDbReadOnly(): LocalDatabase {
  return loadDb();
}

export async function getDbAsync(): Promise<LocalDatabase> {
  if (isSupabaseConfigured()) {
    const { db } = await loadDbFromSupabase();
    return db;
  }
  return loadDb();
}

export function computeTeamBalance(db: LocalDatabase, teamId: string): number {
  return db.ledger
    .filter((l) => l.team_id === teamId)
    .reduce((sum, l) => sum + l.delta, 0);
}

export function toPublicTeams(db: LocalDatabase): PublicTeam[] {
  return db.teams.map((t) => {
    const owned = db.lots.filter((l) => l.sold_to_team === t.id && l.status === 'sold');
    return {
      id: t.id,
      name: t.name,
      code: t.code,
      leader_name: t.leader_name,
      members: t.members,
      quiz_score: t.quiz_score,
      status: t.status,
      balance: computeTeamBalance(db, t.id),
      tech_count: owned.filter((l) => l.type === 'tech').length,
      envelope_count: owned.filter((l) => l.type === 'envelope').length,
    };
  });
}

export function addAudit(db: LocalDatabase, actor: string, action: string, payload: Record<string, unknown> = {}) {
  db.audit_log.unshift({
    id: crypto.randomUUID(),
    actor,
    action,
    payload,
    created_at: nowIso(),
  });
  if (db.audit_log.length > 1000) {
    db.audit_log.length = 1000;
  }
}

export function createSnapshotInternal(db: LocalDatabase, label: string, actor: string): Snapshot {
  const clone = JSON.parse(JSON.stringify({ ...db, snapshots: [], practice_backup: null }));
  const snap: Snapshot = {
    id: crypto.randomUUID(),
    label,
    state_json: clone,
    created_at: nowIso(),
    created_by: actor,
  };
  db.snapshots.unshift(snap);
  if (db.snapshots.length > 25) {
    db.snapshots.length = 25;
  }
  return snap;
}

// Check auto-closing timer if closing_mode === 'auto'
export function maybeAutoAdvanceTimer(db: LocalDatabase) {
  const st = db.auction_state;
  if (
    st.phase === 'auction' &&
    db.settings.closing_mode === 'auto' &&
    st.current_lot_id &&
    st.timer_ends_at &&
    ['live', 'going_once', 'going_twice'].includes(st.status)
  ) {
    const now = Date.now();
    const endsAt = new Date(st.timer_ends_at).getTime();
    if (now >= endsAt) {
      if (st.status === 'live') {
        st.status = 'going_once';
        st.timer_ends_at = new Date(now + 3000).toISOString();
        st.version++;
        st.updated_at = nowIso();
      } else if (st.status === 'going_once') {
        st.status = 'going_twice';
        st.timer_ends_at = new Date(now + 3000).toISOString();
        st.version++;
        st.updated_at = nowIso();
      } else if (st.status === 'going_twice') {
        closeCurrentLotInternal(db, 'auto_timer', false);
      }
    }
  }
}

export function placeBidInternal(
  db: LocalDatabase,
  params: {
    team_id: string;
    lot_id: string;
    amount: number;
    placed_by?: 'team' | 'admin_on_behalf';
    override_validation?: boolean;
    idempotency_key?: string | null;
  }
): { ok: true; bid_id: string; amount: number; timer_ends_at: string | null; duplicate?: boolean } | { ok: false; error: string } {
  const {
    team_id,
    lot_id,
    amount,
    placed_by = 'team',
    override_validation = false,
    idempotency_key = null,
  } = params;

  if (idempotency_key) {
    const existing = db.bids.find((b) => b.idempotency_key === idempotency_key);
    if (existing) {
      return {
        ok: true,
        duplicate: true,
        bid_id: existing.id,
        amount: existing.amount,
        timer_ends_at: db.auction_state.timer_ends_at,
      };
    }
  }

  const st = db.auction_state;
  if (st.phase !== 'auction') {
    return { ok: false, error: 'Auction phase is not active' };
  }
  if (!['live', 'going_once', 'going_twice'].includes(st.status)) {
    return { ok: false, error: `Bidding is currently ${st.status}` };
  }
  if (!st.current_lot_id || st.current_lot_id !== lot_id) {
    return { ok: false, error: 'Lot is no longer live' };
  }

  const now = Date.now();
  if (
    db.settings.closing_mode === 'auto' &&
    st.timer_ends_at &&
    now > new Date(st.timer_ends_at).getTime() &&
    !override_validation
  ) {
    return { ok: false, error: 'Lot timer has expired' };
  }

  const lot = db.lots.find((l) => l.id === lot_id);
  if (!lot || lot.status !== 'live') {
    return { ok: false, error: 'Lot is not open for bidding' };
  }

  const team = db.teams.find((t) => t.id === team_id);
  if (!team || (team.status !== 'active' && !override_validation)) {
    return { ok: false, error: 'Team is disabled or not found' };
  }

  if (!Number.isFinite(amount) || amount <= 0 || !Number.isInteger(amount)) {
    return { ok: false, error: 'Bid amount must be a positive whole number' };
  }

  if (!override_validation) {
    if (db.settings.prevent_self_outbid && st.leading_team_id === team_id) {
      return { ok: false, error: 'Your team is already the highest bidder' };
    }

    const minValid =
      st.leading_team_id === null
        ? Math.max(lot.base_price, 1)
        : st.current_bid + db.settings.min_increment;

    if (amount < minValid) {
      return { ok: false, error: `Outbid a moment ago — minimum bid is ${minValid.toLocaleString('en-IN')} DC` };
    }

    const balance = computeTeamBalance(db, team_id);
    if (amount > balance - db.settings.reserve_balance_floor) {
      return { ok: false, error: `Insufficient Demi Cash (balance: ${balance.toLocaleString('en-IN')} DC)` };
    }

    if (db.settings.max_techs_per_team > 0 && lot.type === 'tech') {
      const ownedCount = db.lots.filter(
        (l) => l.sold_to_team === team_id && l.type === 'tech' && l.status === 'sold'
      ).length;
      if (ownedCount >= db.settings.max_techs_per_team) {
        return { ok: false, error: `Team has reached max technologies (${db.settings.max_techs_per_team})` };
      }
    }
  }

  const bid: Bid = {
    id: crypto.randomUUID(),
    lot_id,
    team_id,
    amount,
    placed_at: new Date(now).toISOString(),
    placed_by,
    voided: false,
    void_reason: '',
    idempotency_key,
  };
  db.bids.unshift(bid);

  // Anti-snipe extension
  let newTimer = st.timer_ends_at;
  if (st.timer_ends_at && db.settings.anti_snipe_seconds > 0) {
    const remainingSec = (new Date(st.timer_ends_at).getTime() - now) / 1000;
    if (remainingSec < db.settings.anti_snipe_seconds) {
      newTimer = new Date(now + db.settings.anti_snipe_seconds * 1000).toISOString();
    }
  }

  st.current_bid = amount;
  st.leading_team_id = team_id;
  st.status = 'live';
  st.timer_ends_at = newTimer;
  st.version++;
  st.updated_at = nowIso();

  return { ok: true, bid_id: bid.id, amount, timer_ends_at: newTimer };
}

export function closeCurrentLotInternal(
  db: LocalDatabase,
  actor: string,
  markUnsold = false
): { ok: true; outcome: 'sold' | 'unsold'; lot_id: string; team_id?: string; price?: number } | { ok: false; error: string } {
  const st = db.auction_state;
  if (!st.current_lot_id) {
    return { ok: false, error: 'No current lot' };
  }
  const lot = db.lots.find((l) => l.id === st.current_lot_id);
  if (!lot) {
    return { ok: false, error: 'Current lot not found' };
  }

  if (markUnsold || !st.leading_team_id) {
    lot.status = 'unsold';
    st.status = 'idle';
    st.current_lot_id = null;
    st.current_bid = 0;
    st.leading_team_id = null;
    st.timer_ends_at = null;
    st.paused_remaining_ms = null;
    st.version++;
    st.updated_at = nowIso();
    addAudit(db, actor, 'lot_unsold', { lot_id: lot.id, lot_name: lot.name });
    return { ok: true, outcome: 'unsold', lot_id: lot.id };
  }

  const winningTeamId = st.leading_team_id;
  const price = st.current_bid;
  lot.status = 'sold';
  lot.sold_to_team = winningTeamId;
  lot.sold_price = price;

  db.ledger.push({
    id: crypto.randomUUID(),
    team_id: winningTeamId,
    delta: -price,
    reason: 'purchase',
    lot_id: lot.id,
    note: `Won ${lot.name}`,
    created_at: nowIso(),
    created_by: actor,
  });

  st.status = 'closing';
  st.timer_ends_at = null;
  st.paused_remaining_ms = null;
  st.version++;
  st.updated_at = nowIso();

  addAudit(db, actor, 'lot_sold', {
    lot_id: lot.id,
    lot_name: lot.name,
    team_id: winningTeamId,
    price,
  });

  return { ok: true, outcome: 'sold', lot_id: lot.id, team_id: winningTeamId, price };
}

export function startLotInternal(db: LocalDatabase, lotId: string, actor: string) {
  const lot = db.lots.find((l) => l.id === lotId);
  if (!lot) return { ok: false as const, error: 'Lot not found' };

  // If another lot was currently live, put it back to queued
  if (db.auction_state.current_lot_id && db.auction_state.current_lot_id !== lotId) {
    const prev = db.lots.find((l) => l.id === db.auction_state.current_lot_id);
    if (prev && prev.status === 'live') {
      prev.status = 'queued';
    }
  }

  lot.status = 'live';
  lot.sold_to_team = null;
  lot.sold_price = null;

  const st = db.auction_state;
  st.phase = 'auction';
  st.current_lot_id = lot.id;
  st.current_bid = lot.base_price;
  st.leading_team_id = null;
  st.status = 'live';
  st.paused_remaining_ms = null;
  st.timer_ends_at = new Date(Date.now() + db.settings.lot_timer_seconds * 1000).toISOString();
  st.version++;
  st.updated_at = nowIso();

  addAudit(db, actor, 'lot_started', { lot_id: lot.id, lot_name: lot.name, base_price: lot.base_price });
  return { ok: true as const, lot };
}

export function undoLastSaleInternal(db: LocalDatabase, actor: string) {
  const purchase = [...db.ledger]
    .reverse()
    .find((l) => l.reason === 'purchase' && l.lot_id !== null);
  if (!purchase || !purchase.lot_id) {
    return { ok: false as const, error: 'No sale found to undo' };
  }
  const lot = db.lots.find((l) => l.id === purchase.lot_id);
  if (!lot || lot.status !== 'sold') {
    return { ok: false as const, error: 'Last purchased lot is not in sold state' };
  }

  createSnapshotInternal(db, `Before undo sale: ${lot.name}`, actor);

  const refundAmount = Math.abs(purchase.delta);
  // Remove the purchase from being undone twice by marking or checking:
  // Actually, if we insert a refund entry, we should also check if already refunded.
  // Better: filter purchases whose count of purchases > count of refunds for that lot, OR simply tag purchase note.
  // Wait: let's check if there's already a refund for this purchase by matching lot_id & timestamp.
  db.ledger.push({
    id: crypto.randomUUID(),
    team_id: purchase.team_id,
    delta: refundAmount,
    reason: 'refund',
    lot_id: lot.id,
    note: `Undo sale of ${lot.name}`,
    created_at: nowIso(),
    created_by: actor,
  });

  lot.status = 'queued';
  lot.sold_to_team = null;
  lot.sold_price = null;

  db.auction_state.version++;
  db.auction_state.updated_at = nowIso();

  addAudit(db, actor, 'undo_last_sale', {
    lot_id: lot.id,
    lot_name: lot.name,
    team_id: purchase.team_id,
    refund: refundAmount,
  });

  return { ok: true as const, lot_id: lot.id, refund: refundAmount };
}

export function voidBidInternal(db: LocalDatabase, bidId: string, reason: string, actor: string) {
  const bid = db.bids.find((b) => b.id === bidId);
  if (!bid) return { ok: false as const, error: 'Bid not found' };
  if (bid.voided) return { ok: false as const, error: 'Bid already voided' };

  bid.voided = true;
  bid.void_reason = reason || 'Voided by admin/host';

  const st = db.auction_state;
  if (st.current_lot_id === bid.lot_id) {
    const validBids = db.bids
      .filter((b) => b.lot_id === bid.lot_id && !b.voided)
      .sort((a, b) => b.amount - a.amount);

    if (validBids.length > 0) {
      st.current_bid = validBids[0].amount;
      st.leading_team_id = validBids[0].team_id;
    } else {
      const lot = db.lots.find((l) => l.id === bid.lot_id);
      st.current_bid = lot ? lot.base_price : db.settings.starting_bid;
      st.leading_team_id = null;
    }
    st.version++;
    st.updated_at = nowIso();
  }

  addAudit(db, actor, 'void_bid', { bid_id: bidId, lot_id: bid.lot_id, amount: bid.amount, reason });
  return { ok: true as const };
}

export function computeLeaderboard(db: LocalDatabase): LeaderboardEntry[] {
  const entries: LeaderboardEntry[] = db.teams.map((team) => {
    const teamScores = db.scores.filter((s) => s.team_id === team.id);
    const n = teamScores.length;
    const sumInno = teamScores.reduce((a, s) => a + s.innovation, 0);
    const sumFunc = teamScores.reduce((a, s) => a + s.functionality, 0);
    const sumTech = teamScores.reduce((a, s) => a + s.tech_usage, 0);
    const sumPres = teamScores.reduce((a, s) => a + s.presentation, 0);

    const divisor = n > 0 && db.settings.score_aggregation === 'average' ? n : 1;
    const innovation = Number((sumInno / divisor).toFixed(2));
    const functionality = Number((sumFunc / divisor).toFixed(2));
    const tech_usage = Number((sumTech / divisor).toFixed(2));
    const presentation = Number((sumPres / divisor).toFixed(2));
    const rawTotal = Number((innovation + functionality + tech_usage + presentation).toFixed(2));
    const ov = db.score_overrides[team.id];

    return {
      rank: 0,
      team_id: team.id,
      team_name: team.name,
      team_code: team.code,
      innovation,
      functionality,
      tech_usage,
      presentation,
      total_score: ov ? ov.score : rawTotal,
      judge_count: n,
      override_score: ov ? ov.score : null,
      override_reason: ov ? ov.reason : undefined,
    };
  });

  // Sort: total_score DESC, then tech_usage DESC, then functionality DESC, then quiz_score DESC
  entries.sort((a, b) => {
    if (b.total_score !== a.total_score) return b.total_score - a.total_score;
    if (b.tech_usage !== a.tech_usage) return b.tech_usage - a.tech_usage;
    if (b.functionality !== a.functionality) return b.functionality - a.functionality;
    const ta = db.teams.find((t) => t.id === a.team_id)?.quiz_score ?? 0;
    const tb = db.teams.find((t) => t.id === b.team_id)?.quiz_score ?? 0;
    return tb - ta;
  });

  entries.forEach((e, idx) => {
    e.rank = idx + 1;
  });

  return entries;
}

// Sanitized state payload for clients (NEVER leaks envelope_secrets to unauthorized viewers or pin_hash)
export function buildClientState(
  db: LocalDatabase,
  viewer: { role: 'public' | 'team' | 'host' | 'admin' | 'judge'; teamId?: string }
) {
  const st = db.auction_state;
  const currentLot = st.current_lot_id ? db.lots.find((l) => l.id === st.current_lot_id) ?? null : null;
  const publicTeams = toPublicTeams(db);
  const queuedLots = db.lots
    .filter((l) => l.status === 'queued')
    .sort((a, b) => a.queue_position - b.queue_position);

  const canSeeBalances =
    viewer.role === 'admin' ||
    viewer.role === 'host' ||
    viewer.role === 'judge' ||
    db.settings.show_balances_public;

  const canSeeQueue =
    viewer.role === 'admin' ||
    viewer.role === 'host' ||
    db.settings.show_queue_public;

  // Envelope secrets filtering:
  // - Admin & Judge see all secrets
  // - Public / Screen sees secrets ONLY if envelope_reveal_mode === 'public' AND lot is sold
  // - Team sees secrets for lots THEY won, OR if envelope_reveal_mode === 'public' AND lot is sold
  const visibleSecrets: EnvelopeSecret[] = db.envelope_secrets.filter((sec) => {
    if (viewer.role === 'admin' || viewer.role === 'judge') return true;
    const lot = db.lots.find((l) => l.id === sec.lot_id);
    if (!lot || lot.status !== 'sold') return false;
    if (db.settings.envelope_reveal_mode === 'public') return true;
    if (viewer.role === 'team' && viewer.teamId && lot.sold_to_team === viewer.teamId) return true;
    return false;
  });

  const recentBids = st.current_lot_id
    ? db.bids
        .filter((b) => b.lot_id === st.current_lot_id && !b.voided)
        .slice(0, 15)
    : [];

  return {
    server_now: nowIso(),
    settings: db.settings,
    auction_state: st,
    current_lot: currentLot,
    recent_bids: recentBids,
    teams: canSeeBalances
      ? publicTeams
      : publicTeams.map((t) => ({
          ...t,
          balance: viewer.teamId === t.id ? t.balance : -1,
        })),
    queue_preview: canSeeQueue ? queuedLots.slice(0, 3) : [],
    lots:
      viewer.role === 'admin' || viewer.role === 'host'
        ? [...db.lots].sort((a, b) => a.queue_position - b.queue_position)
        : db.lots.filter((l) => l.status === 'sold' || l.id === st.current_lot_id),
    envelope_secrets: visibleSecrets,
    presentation_order: [...db.presentation_order].sort((a, b) => a.position - b.position),
    practice_mode: db.practice_mode,
  };
}
