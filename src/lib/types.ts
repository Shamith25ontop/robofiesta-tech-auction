export type Role = 'team' | 'admin' | 'host' | 'judge';

export type EventPhase =
  | 'pre_event'
  | 'auction'
  | 'build'
  | 'presentation'
  | 'results';

export type AuctionStatus =
  | 'idle'
  | 'live'
  | 'going_once'
  | 'going_twice'
  | 'paused'
  | 'closing';

export type LotType = 'tech' | 'envelope';
export type LotStatus = 'queued' | 'live' | 'sold' | 'unsold' | 'withdrawn';
export type EnvelopeKind = 'advantage' | 'disadvantage';
export type EnvelopeRevealMode = 'winner_only' | 'public';

export interface Settings {
  starting_balance: number;
  starting_bid: number;
  min_increment: number;
  quick_bid_increments: number[];
  lot_timer_seconds: number;
  anti_snipe_seconds: number;
  closing_mode: 'auto' | 'manual';
  auto_advance: boolean;
  max_bid_rate_per_sec: number;
  prevent_self_outbid: boolean;
  max_techs_per_team: number;
  min_techs_per_team: number;
  reserve_balance_floor: number;
  envelope_reveal_mode: EnvelopeRevealMode;
  show_balances_public: boolean;
  show_queue_public: boolean;
  show_leaderboard_public: boolean;
  round3_duration_minutes: number;
  presentation_duration_seconds: number;
  score_aggregation: 'average' | 'sum';
  qualifier_count: number;
  event_start_iso: string;
  rules_text: string;
}

export interface Team {
  id: string;
  name: string;
  code: string;
  pin_hash?: string;
  leader_name: string;
  members: string;
  quiz_score: number;
  status: 'active' | 'disabled';
  notes: string;
  active_session_id: string | null;
  allow_multi_device: boolean;
  created_at: string;
}

export interface PublicTeam {
  id: string;
  name: string;
  code: string;
  leader_name: string;
  members: string;
  quiz_score: number;
  status: 'active' | 'disabled';
  balance: number;
  tech_count: number;
  envelope_count: number;
}

export interface Lot {
  id: string;
  type: LotType;
  name: string;
  category: string;
  description: string;
  base_price: number;
  queue_position: number;
  status: LotStatus;
  sold_to_team: string | null;
  sold_price: number | null;
  created_by_admin_at_runtime: boolean;
  created_at: string;
}

export interface EnvelopeSecret {
  lot_id: string;
  kind: EnvelopeKind;
  effect_title: string;
  effect_text: string;
  updated_at: string;
}

export interface AuctionState {
  phase: EventPhase;
  current_lot_id: string | null;
  current_bid: number;
  leading_team_id: string | null;
  timer_ends_at: string | null;
  paused_remaining_ms: number | null;
  status: AuctionStatus;
  round3_ends_at: string | null;
  round3_paused_remaining_ms: number | null;
  presentation_team_id: string | null;
  presentation_ends_at: string | null;
  presentation_paused_remaining_ms: number | null;
  broadcast_message: string;
  broadcast_fullscreen: boolean;
  revealed_rank_count: number;
  results_published: boolean;
  version: number;
  updated_at: string;
}

export interface Bid {
  id: string;
  lot_id: string;
  team_id: string;
  amount: number;
  placed_at: string;
  placed_by: 'team' | 'admin_on_behalf';
  voided: boolean;
  void_reason: string;
  idempotency_key?: string | null;
}

export interface LedgerEntry {
  id: string;
  team_id: string;
  delta: number;
  reason: 'initial' | 'purchase' | 'refund' | 'admin_adjust';
  lot_id: string | null;
  note: string;
  created_at: string;
  created_by: string;
}

export interface Submission {
  team_id: string;
  repo_url: string;
  demo_url: string;
  description: string;
  tech_notes: Record<string, string>;
  updated_at: string;
  locked: boolean;
}

export interface Judge {
  id: string;
  name: string;
  code: string;
  pin_hash?: string;
  status: 'active' | 'disabled';
  created_at: string;
}

export interface Score {
  id: string;
  judge_id: string;
  team_id: string;
  innovation: number;
  functionality: number;
  tech_usage: number;
  presentation: number;
  comment: string;
  updated_at: string;
  locked: boolean;
}

export interface PresentationSlot {
  team_id: string;
  position: number;
  status: 'pending' | 'presenting' | 'done';
}

export interface AuditLogEntry {
  id: string;
  actor: string;
  action: string;
  payload: Record<string, unknown>;
  created_at: string;
}

export interface Snapshot {
  id: string;
  label: string;
  state_json?: unknown;
  created_at: string;
  created_by: string;
}

export interface SessionPayload {
  role: Role;
  id: string; // team_id, judge_id, or 'admin' / 'host'
  name: string;
  code?: string;
  sessionId: string;
  exp: number;
}

export interface LeaderboardEntry {
  rank: number;
  team_id: string;
  team_name: string;
  team_code: string;
  innovation: number;
  functionality: number;
  tech_usage: number;
  presentation: number;
  total_score: number;
  judge_count: number;
  override_score?: number | null;
  override_reason?: string;
}
