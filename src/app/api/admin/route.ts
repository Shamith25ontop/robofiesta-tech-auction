import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { hashPin, requireRole } from '@/lib/auth';
import {
  addAudit,
  computeLeaderboard,
  computeTeamBalance,
  createSeededDatabase,
  createSnapshotInternal,
  getDbAsync,
  LocalDatabase,
  placeBidInternal,
  startLotInternal,
  toPublicTeams,
  withLock,
} from '@/lib/local-store';
import { EventPhase, LotStatus } from '@/lib/types';

export async function GET(req: NextRequest) {
  const session = await requireRole(['admin', 'host']);
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 403 });
  }

  const db = await getDbAsync();
  const mode = req.nextUrl.searchParams.get('mode');

  if (mode === 'export') {
    return NextResponse.json({
      exported_at: new Date().toISOString(),
      settings: db.settings,
      teams: toPublicTeams(db),
      lots: db.lots,
      bids: db.bids,
      ledger: db.ledger,
      submissions: db.submissions,
      scores: db.scores,
      leaderboard: computeLeaderboard(db),
      audit_log: db.audit_log,
    });
  }

  return NextResponse.json({
    teams: db.teams.map((t) => ({
      ...t,
      pin_hash: undefined,
      balance: computeTeamBalance(db, t.id),
    })),
    lots: [...db.lots].sort((a, b) => a.queue_position - b.queue_position),
    envelope_secrets: db.envelope_secrets,
    ledger: db.ledger.slice(0, 200),
    bids: db.bids.slice(0, 200),
    submissions: db.submissions,
    judges: db.judges.map((j) => ({ ...j, pin_hash: undefined })),
    scores: db.scores,
    leaderboard: computeLeaderboard(db),
    presentation_order: [...db.presentation_order].sort((a, b) => a.position - b.position),
    audit_log: db.audit_log.slice(0, 200),
    snapshots: db.snapshots.map((s) => ({
      id: s.id,
      label: s.label,
      created_at: s.created_at,
      created_by: s.created_by,
    })),
    practice_mode: db.practice_mode,
  });
}

export async function POST(req: NextRequest) {
  const session = await requireRole(['admin']);
  if (!session) {
    return NextResponse.json({ error: 'Admin authorization required' }, { status: 403 });
  }
  const actor = `admin:${session.name}`;

  try {
    const body = await req.json();
    const action = String(body.action || '');

    const result = await withLock((db) => {
      const st = db.auction_state;

      switch (action) {
        // ===== A. EVENT CONTROL =====
        case 'set_phase': {
          const phase = body.phase as EventPhase;
          if (!['pre_event', 'auction', 'build', 'presentation', 'results'].includes(phase)) {
            return { ok: false, error: 'Invalid phase' };
          }
          st.phase = phase;
          if (phase === 'build' && !st.round3_ends_at && !st.round3_paused_remaining_ms) {
            st.round3_ends_at = new Date(
              Date.now() + db.settings.round3_duration_minutes * 60 * 1000
            ).toISOString();
          }
          st.version++;
          st.updated_at = new Date().toISOString();
          addAudit(db, actor, 'set_phase', { phase });
          return { ok: true };
        }

        case 'round3_timer': {
          const op = String(body.op || '');
          if (op === 'start') {
            const mins = Number(body.minutes ?? db.settings.round3_duration_minutes);
            st.round3_ends_at = new Date(Date.now() + mins * 60 * 1000).toISOString();
            st.round3_paused_remaining_ms = null;
          } else if (op === 'pause') {
            if (st.round3_ends_at) {
              st.round3_paused_remaining_ms = Math.max(
                0,
                new Date(st.round3_ends_at).getTime() - Date.now()
              );
              st.round3_ends_at = null;
            }
          } else if (op === 'resume') {
            const rem = st.round3_paused_remaining_ms ?? db.settings.round3_duration_minutes * 60 * 1000;
            st.round3_ends_at = new Date(Date.now() + rem).toISOString();
            st.round3_paused_remaining_ms = null;
          } else if (op === 'extend') {
            const addMs = Number(body.minutes || 5) * 60 * 1000;
            if (st.round3_ends_at) {
              st.round3_ends_at = new Date(
                Math.max(Date.now(), new Date(st.round3_ends_at).getTime()) + addMs
              ).toISOString();
            } else {
              st.round3_paused_remaining_ms = (st.round3_paused_remaining_ms ?? 0) + addMs;
            }
          } else if (op === 'set_exact_minutes') {
            const mins = Math.max(0, Number(body.minutes || 0));
            st.round3_ends_at = new Date(Date.now() + mins * 60 * 1000).toISOString();
            st.round3_paused_remaining_ms = null;
          }
          st.version++;
          st.updated_at = new Date().toISOString();
          addAudit(db, actor, 'round3_timer', { op, minutes: body.minutes });
          return { ok: true };
        }

        case 'broadcast': {
          st.broadcast_message = String(body.message || '').trim();
          st.broadcast_fullscreen = Boolean(body.fullscreen);
          st.version++;
          st.updated_at = new Date().toISOString();
          addAudit(db, actor, 'broadcast', {
            message: st.broadcast_message,
            fullscreen: st.broadcast_fullscreen,
          });
          return { ok: true };
        }

        case 'update_settings': {
          db.settings = { ...db.settings, ...(body.settings || {}) };
          st.version++;
          st.updated_at = new Date().toISOString();
          addAudit(db, actor, 'update_settings', body.settings || {});
          return { ok: true, settings: db.settings };
        }

        // ===== C. LOTS & ENVELOPES =====
        case 'update_lot': {
          const lot = db.lots.find((l) => l.id === body.lot_id);
          if (!lot) return { ok: false, error: 'Lot not found' };
          if (body.name !== undefined) lot.name = String(body.name).trim();
          if (body.category !== undefined) lot.category = String(body.category).trim();
          if (body.description !== undefined) lot.description = String(body.description).trim();
          if (body.base_price !== undefined) lot.base_price = Math.max(0, Number(body.base_price));
          if (body.status !== undefined) lot.status = body.status as LotStatus;
          if (body.sold_price !== undefined && lot.status === 'sold' && lot.sold_to_team) {
            const newPrice = Math.max(0, Number(body.sold_price));
            const diff = (lot.sold_price ?? 0) - newPrice;
            if (diff !== 0) {
              db.ledger.push({
                id: crypto.randomUUID(),
                team_id: lot.sold_to_team,
                delta: diff,
                reason: 'admin_adjust',
                lot_id: lot.id,
                note: `Adjusted sold price of ${lot.name} to ${newPrice} DC`,
                created_at: new Date().toISOString(),
                created_by: actor,
              });
              lot.sold_price = newPrice;
            }
          }
          st.version++;
          st.updated_at = new Date().toISOString();
          addAudit(db, actor, 'update_lot', { lot_id: lot.id });
          return { ok: true };
        }

        case 'delete_lot': {
          const idx = db.lots.findIndex((l) => l.id === body.lot_id);
          if (idx === -1) return { ok: false, error: 'Lot not found' };
          const [removed] = db.lots.splice(idx, 1);
          db.envelope_secrets = db.envelope_secrets.filter((e) => e.lot_id !== removed.id);
          if (st.current_lot_id === removed.id) {
            st.current_lot_id = null;
            st.status = 'idle';
          }
          st.version++;
          addAudit(db, actor, 'delete_lot', { lot_id: removed.id, name: removed.name });
          return { ok: true };
        }

        case 'bulk_add_lots': {
          const lines = String(body.text || '')
            .split(/\r?\n/)
            .map((l) => l.trim())
            .filter(Boolean);
          const category = String(body.category || 'General');
          const basePrice = Math.max(0, Number(body.base_price ?? db.settings.starting_bid));
          let maxPos = Math.max(0, ...db.lots.map((l) => l.queue_position));
          for (const line of lines) {
            db.lots.push({
              id: crypto.randomUUID(),
              type: 'tech',
              name: line,
              category,
              description: '',
              base_price: basePrice,
              queue_position: ++maxPos,
              status: 'queued',
              sold_to_team: null,
              sold_price: null,
              created_by_admin_at_runtime: true,
              created_at: new Date().toISOString(),
            });
          }
          st.version++;
          addAudit(db, actor, 'bulk_add_lots', { count: lines.length });
          return { ok: true, count: lines.length };
        }

        case 'reorder_lots': {
          const orderedIds = Array.isArray(body.ordered_ids) ? (body.ordered_ids as string[]) : [];
          orderedIds.forEach((id, idx) => {
            const lot = db.lots.find((l) => l.id === id);
            if (lot) lot.queue_position = idx + 1;
          });
          st.version++;
          addAudit(db, actor, 'reorder_lots', { count: orderedIds.length });
          return { ok: true };
        }

        case 'shuffle_queue': {
          const queued = db.lots.filter((l) => l.status === 'queued');
          for (let i = queued.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [queued[i], queued[j]] = [queued[j], queued[i]];
          }
          queued.forEach((l, i) => {
            l.queue_position = i + 1;
          });
          st.version++;
          addAudit(db, actor, 'shuffle_queue');
          return { ok: true };
        }

        case 'release_envelope_now': {
          const lot = db.lots.find((l) => l.id === body.lot_id && l.type === 'envelope');
          if (!lot) return { ok: false, error: 'Envelope lot not found' };
          return startLotInternal(db, lot.id, actor);
        }

        case 'update_envelope_secret': {
          const sec = db.envelope_secrets.find((e) => e.lot_id === body.lot_id);
          if (!sec) return { ok: false, error: 'Envelope secret not found' };
          if (body.kind) sec.kind = body.kind === 'disadvantage' ? 'disadvantage' : 'advantage';
          if (body.effect_title !== undefined) sec.effect_title = String(body.effect_title);
          if (body.effect_text !== undefined) sec.effect_text = String(body.effect_text);
          sec.updated_at = new Date().toISOString();
          st.version++;
          addAudit(db, actor, 'update_envelope_secret', { lot_id: sec.lot_id });
          return { ok: true };
        }

        // ===== D. TEAMS & MONEY =====
        case 'create_team': {
          const name = String(body.name || '').trim();
          const code = String(body.code || '').trim().toUpperCase();
          const pin = String(body.pin || Math.floor(1000 + Math.random() * 9000));
          if (!name || !code) return { ok: false, error: 'Name and code required' };
          if (db.teams.some((t) => t.code.toUpperCase() === code)) {
            return { ok: false, error: `Team code ${code} already exists` };
          }
          const id = crypto.randomUUID();
          db.teams.push({
            id,
            name,
            code,
            pin_hash: hashPin(pin),
            leader_name: String(body.leader_name || ''),
            members: String(body.members || ''),
            quiz_score: Number(body.quiz_score || 0),
            status: 'active',
            notes: '',
            active_session_id: null,
            allow_multi_device: true,
            created_at: new Date().toISOString(),
          });
          const startBal = Number(body.starting_balance ?? db.settings.starting_balance);
          db.ledger.push({
            id: crypto.randomUUID(),
            team_id: id,
            delta: startBal,
            reason: 'initial',
            lot_id: null,
            note: 'Initial balance',
            created_at: new Date().toISOString(),
            created_by: actor,
          });
          st.version++;
          addAudit(db, actor, 'create_team', { name, code });
          return { ok: true, id, code, pin };
        }

        case 'import_teams_csv': {
          const rows = String(body.csv || '')
            .split(/\r?\n/)
            .map((r) => r.trim())
            .filter(Boolean);
          const created: Array<{ name: string; code: string; pin: string }> = [];
          let idx = db.teams.length + 1;
          for (const row of rows) {
            const [name, leader, members, quiz] = row.split(',').map((c) => c.trim());
            if (!name || name.toLowerCase() === 'name') continue;
            const code = `T${String(idx++).padStart(2, '0')}`;
            const pin = String(Math.floor(1000 + Math.random() * 9000));
            const id = crypto.randomUUID();
            db.teams.push({
              id,
              name,
              code,
              pin_hash: hashPin(pin),
              leader_name: leader || '',
              members: members || '',
              quiz_score: Number(quiz || 0),
              status: 'active',
              notes: '',
              active_session_id: null,
              allow_multi_device: true,
              created_at: new Date().toISOString(),
            });
            db.ledger.push({
              id: crypto.randomUUID(),
              team_id: id,
              delta: db.settings.starting_balance,
              reason: 'initial',
              lot_id: null,
              note: 'CSV import initial balance',
              created_at: new Date().toISOString(),
              created_by: actor,
            });
            created.push({ name, code, pin });
          }
          st.version++;
          addAudit(db, actor, 'import_teams_csv', { count: created.length });
          return { ok: true, created };
        }

        case 'update_team': {
          const team = db.teams.find((t) => t.id === body.team_id);
          if (!team) return { ok: false, error: 'Team not found' };
          if (body.code !== undefined) {
            const nextCode = String(body.code).trim().toUpperCase();
            if (!nextCode) return { ok: false, error: 'Team code cannot be empty' };
            if (db.teams.some((t) => t.id !== team.id && t.code.toUpperCase() === nextCode)) {
              return { ok: false, error: `Team code ${nextCode} already exists` };
            }
            team.code = nextCode;
          }
          if (body.name !== undefined) {
            const nextName = String(body.name).trim();
            if (!nextName) return { ok: false, error: 'Team name cannot be empty' };
            team.name = nextName;
          }
          if (body.status !== undefined) team.status = body.status === 'disabled' ? 'disabled' : 'active';
          if (body.allow_multi_device !== undefined) team.allow_multi_device = Boolean(body.allow_multi_device);
          if (body.leader_name !== undefined) team.leader_name = String(body.leader_name);
          if (body.members !== undefined) team.members = String(body.members);
          st.version++;
          addAudit(db, actor, 'update_team', { team_id: team.id, code: team.code, name: team.name });
          return { ok: true };
        }

        case 'delete_team': {
          const teamIdx = db.teams.findIndex((t) => t.id === body.team_id);
          if (teamIdx === -1) return { ok: false, error: 'Team not found' };
          const team = db.teams[teamIdx];
          if (st.leading_team_id === team.id) {
            return { ok: false, error: 'Cannot delete team while it is leading the current lot' };
          }
          if (db.lots.some((l) => l.sold_to_team === team.id)) {
            return { ok: false, error: 'Cannot delete team that owns sold lots — disable it or undo sales first' };
          }
          db.teams.splice(teamIdx, 1);
          db.bids = db.bids.filter((b) => b.team_id !== team.id);
          db.ledger = db.ledger.filter((l) => l.team_id !== team.id);
          db.submissions = db.submissions.filter((s) => s.team_id !== team.id);
          st.version++;
          addAudit(db, actor, 'delete_team', { team_id: team.id, code: team.code, name: team.name });
          return { ok: true };
        }

        case 'regenerate_pin': {
          const team = db.teams.find((t) => t.id === body.team_id);
          if (!team) return { ok: false, error: 'Team not found' };
          const newPin = String(body.pin || Math.floor(1000 + Math.random() * 9000));
          team.pin_hash = hashPin(newPin);
          addAudit(db, actor, 'regenerate_pin', { team_id: team.id, code: team.code });
          return { ok: true, code: team.code, pin: newPin };
        }

        case 'adjust_balance': {
          const team = db.teams.find((t) => t.id === body.team_id);
          if (!team) return { ok: false, error: 'Team not found' };
          const delta = Number(body.delta);
          const note = String(body.note || '').trim();
          if (!Number.isFinite(delta) || delta === 0) return { ok: false, error: 'Non-zero delta required' };
          if (!note) return { ok: false, error: 'Reason note is mandatory' };
          db.ledger.push({
            id: crypto.randomUUID(),
            team_id: team.id,
            delta,
            reason: 'admin_adjust',
            lot_id: null,
            note,
            created_at: new Date().toISOString(),
            created_by: actor,
          });
          st.version++;
          addAudit(db, actor, 'adjust_balance', { team_id: team.id, delta, note });
          return { ok: true, balance: computeTeamBalance(db, team.id) };
        }

        case 'set_balance': {
          const team = db.teams.find((t) => t.id === body.team_id);
          if (!team) return { ok: false, error: 'Team not found' };
          const target = Number(body.balance);
          const note = String(body.note || 'Set exact balance').trim();
          const current = computeTeamBalance(db, team.id);
          const delta = target - current;
          if (delta !== 0) {
            db.ledger.push({
              id: crypto.randomUUID(),
              team_id: team.id,
              delta,
              reason: 'admin_adjust',
              lot_id: null,
              note,
              created_at: new Date().toISOString(),
              created_by: actor,
            });
          }
          st.version++;
          addAudit(db, actor, 'set_balance', { team_id: team.id, target, delta });
          return { ok: true, balance: target };
        }

        case 'force_assign_lot': {
          const lot = db.lots.find((l) => l.id === body.lot_id);
          const team = db.teams.find((t) => t.id === body.team_id);
          if (!lot || !team) return { ok: false, error: 'Lot or team not found' };
          const price = Math.max(0, Number(body.price ?? 0));
          createSnapshotInternal(db, `Before force-assign: ${lot.name}`, actor);

          if (lot.status === 'sold' && lot.sold_to_team && lot.sold_price) {
            db.ledger.push({
              id: crypto.randomUUID(),
              team_id: lot.sold_to_team,
              delta: lot.sold_price,
              reason: 'refund',
              lot_id: lot.id,
              note: `Reassigned ${lot.name}`,
              created_at: new Date().toISOString(),
              created_by: actor,
            });
          }

          lot.status = 'sold';
          lot.sold_to_team = team.id;
          lot.sold_price = price;
          if (price > 0) {
            db.ledger.push({
              id: crypto.randomUUID(),
              team_id: team.id,
              delta: -price,
              reason: 'purchase',
              lot_id: lot.id,
              note: `Admin assigned ${lot.name}`,
              created_at: new Date().toISOString(),
              created_by: actor,
            });
          }
          st.version++;
          addAudit(db, actor, 'force_assign_lot', { lot_id: lot.id, team_id: team.id, price });
          return { ok: true };
        }

        case 'remove_lot_from_team': {
          const lot = db.lots.find((l) => l.id === body.lot_id);
          if (!lot || lot.status !== 'sold' || !lot.sold_to_team) {
            return { ok: false, error: 'Lot is not currently sold to a team' };
          }
          createSnapshotInternal(db, `Before remove lot: ${lot.name}`, actor);
          const refund = Boolean(body.refund);
          if (refund && lot.sold_price) {
            db.ledger.push({
              id: crypto.randomUUID(),
              team_id: lot.sold_to_team,
              delta: lot.sold_price,
              reason: 'refund',
              lot_id: lot.id,
              note: `Removed ${lot.name} (with refund)`,
              created_at: new Date().toISOString(),
              created_by: actor,
            });
          }
          const prevTeam = lot.sold_to_team;
          lot.status = 'queued';
          lot.sold_to_team = null;
          lot.sold_price = null;
          st.version++;
          addAudit(db, actor, 'remove_lot_from_team', { lot_id: lot.id, prev_team: prevTeam, refund });
          return { ok: true };
        }

        case 'swap_lot_between_teams': {
          const lotA = db.lots.find((l) => l.id === body.lot_a_id && l.status === 'sold');
          const lotB = db.lots.find((l) => l.id === body.lot_b_id && l.status === 'sold');
          if (!lotA || !lotB) return { ok: false, error: 'Both lots must be sold' };
          createSnapshotInternal(db, `Before swap: ${lotA.name} <-> ${lotB.name}`, actor);
          const teamA = lotA.sold_to_team;
          lotA.sold_to_team = lotB.sold_to_team;
          lotB.sold_to_team = teamA;
          st.version++;
          addAudit(db, actor, 'swap_lot_between_teams', { lot_a: lotA.id, lot_b: lotB.id });
          return { ok: true };
        }

        // ===== ROUND 3 & 4 =====
        case 'lock_submission': {
          const lockAll = Boolean(body.all);
          const locked = Boolean(body.locked);
          if (lockAll) {
            for (const team of db.teams) {
              const sub = db.submissions.find((s) => s.team_id === team.id);
              if (sub) sub.locked = locked;
            }
          } else if (body.team_id) {
            const sub = db.submissions.find((s) => s.team_id === body.team_id);
            if (sub) sub.locked = locked;
          }
          st.version++;
          addAudit(db, actor, 'lock_submission', { all: lockAll, team_id: body.team_id, locked });
          return { ok: true };
        }

        case 'set_presentation_order': {
          const mode = String(body.mode || 'random');
          if (mode === 'random') {
            const ids = db.teams.filter((t) => t.status === 'active').map((t) => t.id);
            for (let i = ids.length - 1; i > 0; i--) {
              const j = Math.floor(Math.random() * (i + 1));
              [ids[i], ids[j]] = [ids[j], ids[i]];
            }
            db.presentation_order = ids.map((id, idx) => ({
              team_id: id,
              position: idx + 1,
              status: 'pending',
            }));
          } else if (Array.isArray(body.team_ids)) {
            db.presentation_order = (body.team_ids as string[]).map((id, idx) => ({
              team_id: id,
              position: idx + 1,
              status: 'pending',
            }));
          }
          st.version++;
          addAudit(db, actor, 'set_presentation_order', { mode });
          return { ok: true };
        }

        case 'control_presentation': {
          const op = String(body.op || '');
          if (op === 'start_team') {
            const teamId = String(body.team_id || '');
            db.presentation_order.forEach((p) => {
              if (p.status === 'presenting') p.status = 'done';
              if (p.team_id === teamId) p.status = 'presenting';
            });
            st.presentation_team_id = teamId;
            st.presentation_ends_at = new Date(
              Date.now() + db.settings.presentation_duration_seconds * 1000
            ).toISOString();
            st.presentation_paused_remaining_ms = null;
          } else if (op === 'pause') {
            if (st.presentation_ends_at) {
              st.presentation_paused_remaining_ms = Math.max(
                0,
                new Date(st.presentation_ends_at).getTime() - Date.now()
              );
              st.presentation_ends_at = null;
            }
          } else if (op === 'resume') {
            const rem =
              st.presentation_paused_remaining_ms ??
              db.settings.presentation_duration_seconds * 1000;
            st.presentation_ends_at = new Date(Date.now() + rem).toISOString();
            st.presentation_paused_remaining_ms = null;
          } else if (op === 'reset') {
            st.presentation_ends_at = new Date(
              Date.now() + db.settings.presentation_duration_seconds * 1000
            ).toISOString();
            st.presentation_paused_remaining_ms = null;
          }
          st.version++;
          addAudit(db, actor, 'control_presentation', { op, team_id: body.team_id });
          return { ok: true };
        }

        case 'create_judge': {
          const name = String(body.name || '').trim();
          const code = String(body.code || '').trim().toUpperCase();
          const pin = String(body.pin || Math.floor(1000 + Math.random() * 9000));
          if (!name || !code) return { ok: false, error: 'Name and code required' };
          db.judges.push({
            id: crypto.randomUUID(),
            name,
            code,
            pin_hash: hashPin(pin),
            status: 'active',
            created_at: new Date().toISOString(),
          });
          addAudit(db, actor, 'create_judge', { name, code });
          return { ok: true, code, pin };
        }

        case 'lock_scores': {
          const locked = Boolean(body.locked);
          db.scores.forEach((s) => {
            s.locked = locked;
          });
          addAudit(db, actor, 'lock_scores', { locked });
          return { ok: true };
        }

        case 'override_score': {
          const teamId = String(body.team_id || '');
          const score = Number(body.score);
          const reason = String(body.reason || 'Admin override').trim();
          db.score_overrides[teamId] = { score, reason };
          st.version++;
          addAudit(db, actor, 'override_score', { team_id: teamId, score, reason });
          return { ok: true };
        }

        case 'publish_results': {
          st.results_published = Boolean(body.published);
          if (body.revealed_rank_count !== undefined) {
            st.revealed_rank_count = Number(body.revealed_rank_count);
          }
          st.version++;
          addAudit(db, actor, 'publish_results', {
            published: st.results_published,
            revealed_rank_count: st.revealed_rank_count,
          });
          return { ok: true };
        }

        case 'reveal_next_rank': {
          st.revealed_rank_count = Math.min(db.teams.length, st.revealed_rank_count + 1);
          st.results_published = true;
          st.version++;
          addAudit(db, actor, 'reveal_next_rank', { count: st.revealed_rank_count });
          return { ok: true, revealed_rank_count: st.revealed_rank_count };
        }

        // ===== F. SAFETY & PRACTICE =====
        case 'create_snapshot': {
          const snap = createSnapshotInternal(db, String(body.label || 'Manual snapshot'), actor);
          addAudit(db, actor, 'create_snapshot', { snapshot_id: snap.id, label: snap.label });
          return { ok: true, snapshot: { id: snap.id, label: snap.label, created_at: snap.created_at } };
        }

        case 'restore_snapshot': {
          const snap = db.snapshots.find((s) => s.id === body.snapshot_id);
          if (!snap || !snap.state_json) return { ok: false, error: 'Snapshot not found' };
          const restored = JSON.parse(JSON.stringify(snap.state_json)) as LocalDatabase;
          const keepSnapshots = db.snapshots;
          Object.assign(db, restored);
          db.snapshots = keepSnapshots;
          db.auction_state.version++;
          addAudit(db, actor, 'restore_snapshot', { snapshot_id: snap.id, label: snap.label });
          return { ok: true };
        }

        case 'reset_event': {
          if (String(body.confirm || '') !== 'RESET') {
            return { ok: false, error: 'Type RESET to confirm' };
          }
          createSnapshotInternal(db, 'Auto-snapshot before RESET', actor);
          const fresh = createSeededDatabase(Boolean(body.with_demo_teams ?? true));
          fresh.snapshots = db.snapshots;
          Object.assign(db, fresh);
          addAudit(db, actor, 'reset_event');
          return { ok: true };
        }

        case 'toggle_practice_mode': {
          const enable = Boolean(body.enable);
          if (enable && !db.practice_mode) {
            const backup = JSON.stringify({ ...db, practice_backup: null });
            const practiceDb = createSeededDatabase(true);
            // Preserve existing team IDs by code so active team sessions stay valid
            const existingIdByCode = new Map(db.teams.map((t) => [t.code, t.id]));
            for (const pTeam of practiceDb.teams) {
              const oldId = pTeam.id;
              const preservedId = existingIdByCode.get(pTeam.code);
              if (preservedId) {
                pTeam.id = preservedId;
                for (const entry of practiceDb.ledger) {
                  if (entry.team_id === oldId) entry.team_id = preservedId;
                }
              }
            }
            practiceDb.practice_mode = true;
            practiceDb.practice_backup = backup;
            practiceDb.auction_state.phase = 'auction';
            Object.assign(db, practiceDb);
            addAudit(db, actor, 'enter_practice_mode');
            return { ok: true, practice_mode: true };
          } else if (!enable && db.practice_mode && db.practice_backup) {
            const original = JSON.parse(db.practice_backup) as LocalDatabase;
            Object.assign(db, original);
            db.practice_mode = false;
            db.practice_backup = null;
            db.auction_state.version++;
            addAudit(db, actor, 'exit_practice_mode');
            return { ok: true, practice_mode: false };
          }
          return { ok: true, practice_mode: db.practice_mode };
        }

        case 'simulate_bots': {
          if (!st.current_lot_id || !['live', 'going_once', 'going_twice'].includes(st.status)) {
            return { ok: false, error: 'Start a lot first before simulating 12 bots' };
          }
          const lotId = st.current_lot_id;
          let accepted = 0;
          let rejected = 0;
          // Simulate 12 teams racing with slightly staggered amounts
          const shuffled = [...db.teams].sort(() => Math.random() - 0.5);
          for (const team of shuffled) {
            const bidAmount = st.current_bid + db.settings.min_increment;
            const res = placeBidInternal(db, {
              team_id: team.id,
              lot_id: lotId,
              amount: bidAmount,
              placed_by: 'team',
            });
            if (res.ok) accepted++;
            else rejected++;
          }
          addAudit(db, actor, 'simulate_bots', { lot_id: lotId, accepted, rejected });
          return { ok: true, accepted, rejected, current_bid: st.current_bid };
        }

        default:
          return { ok: false, error: `Unknown admin action: ${action}` };
      }
    });

    if (!result.ok) {
      return NextResponse.json({ error: result.error }, { status: 400 });
    }
    return NextResponse.json(result);
  } catch {
    return NextResponse.json({ error: 'Invalid admin request' }, { status: 400 });
  }
}
