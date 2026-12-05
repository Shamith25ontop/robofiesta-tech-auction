import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { requireRole } from '@/lib/auth';
import {
  addAudit,
  closeCurrentLotInternal,
  createSnapshotInternal,
  startLotInternal,
  undoLastSaleInternal,
  voidBidInternal,
  withLock,
} from '@/lib/local-store';

export async function POST(req: NextRequest) {
  const session = await requireRole(['host', 'admin']);
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 403 });
  }

  const actor = `${session.role}:${session.name}`;

  try {
    const body = await req.json();
    const action = String(body.action || '');

    const result = await withLock((db) => {
      const st = db.auction_state;

      switch (action) {
        case 'start_lot': {
          const lotId = String(body.lot_id || '');
          return startLotInternal(db, lotId, actor);
        }

        case 'start_next_lot': {
          const nextLot = [...db.lots]
            .filter((l) => l.status === 'queued')
            .sort((a, b) => a.queue_position - b.queue_position)[0];
          if (!nextLot) return { ok: false, error: 'No queued lots remaining' };
          return startLotInternal(db, nextLot.id, actor);
        }

        case 'pause': {
          if (st.status === 'paused') return { ok: true };
          if (st.timer_ends_at) {
            st.paused_remaining_ms = Math.max(0, new Date(st.timer_ends_at).getTime() - Date.now());
          }
          st.status = 'paused';
          st.timer_ends_at = null;
          st.version++;
          st.updated_at = new Date().toISOString();
          addAudit(db, actor, 'auction_paused');
          return { ok: true };
        }

        case 'resume': {
          if (!st.current_lot_id) return { ok: false, error: 'No current lot' };
          const rem = st.paused_remaining_ms ?? db.settings.lot_timer_seconds * 1000;
          st.status = 'live';
          st.timer_ends_at = new Date(Date.now() + rem).toISOString();
          st.paused_remaining_ms = null;
          st.version++;
          st.updated_at = new Date().toISOString();
          addAudit(db, actor, 'auction_resumed');
          return { ok: true };
        }

        case 'going_once': {
          if (!st.current_lot_id) return { ok: false, error: 'No current lot' };
          st.status = 'going_once';
          st.version++;
          st.updated_at = new Date().toISOString();
          addAudit(db, actor, 'going_once', { lot_id: st.current_lot_id, bid: st.current_bid });
          return { ok: true };
        }

        case 'going_twice': {
          if (!st.current_lot_id) return { ok: false, error: 'No current lot' };
          st.status = 'going_twice';
          st.version++;
          st.updated_at = new Date().toISOString();
          addAudit(db, actor, 'going_twice', { lot_id: st.current_lot_id, bid: st.current_bid });
          return { ok: true };
        }

        case 'sold': {
          return closeCurrentLotInternal(db, actor, false);
        }

        case 'unsold': {
          return closeCurrentLotInternal(db, actor, true);
        }

        case 'restart_lot': {
          if (!st.current_lot_id) return { ok: false, error: 'No current lot' };
          const lot = db.lots.find((l) => l.id === st.current_lot_id);
          if (!lot) return { ok: false, error: 'Lot not found' };
          db.bids.forEach((b) => {
            if (b.lot_id === lot.id && !b.voided) {
              b.voided = true;
              b.void_reason = 'Lot restarted';
            }
          });
          st.current_bid = lot.base_price;
          st.leading_team_id = null;
          st.status = 'live';
          st.paused_remaining_ms = null;
          st.timer_ends_at = new Date(Date.now() + db.settings.lot_timer_seconds * 1000).toISOString();
          st.version++;
          st.updated_at = new Date().toISOString();
          addAudit(db, actor, 'restart_lot', { lot_id: lot.id });
          return { ok: true };
        }

        case 'extend_timer': {
          const seconds = Number(body.seconds || 15);
          if (st.status === 'paused') {
            st.paused_remaining_ms = (st.paused_remaining_ms ?? 0) + seconds * 1000;
          } else if (st.timer_ends_at) {
            const base = Math.max(Date.now(), new Date(st.timer_ends_at).getTime());
            st.timer_ends_at = new Date(base + seconds * 1000).toISOString();
          } else {
            st.timer_ends_at = new Date(Date.now() + seconds * 1000).toISOString();
          }
          st.version++;
          st.updated_at = new Date().toISOString();
          addAudit(db, actor, 'extend_timer', { seconds });
          return { ok: true };
        }

        case 'skip_lot': {
          if (!st.current_lot_id) return { ok: false, error: 'No current lot' };
          const lot = db.lots.find((l) => l.id === st.current_lot_id);
          if (lot) {
            const maxPos = Math.max(0, ...db.lots.map((l) => l.queue_position));
            lot.status = 'queued';
            lot.queue_position = maxPos + 1;
          }
          st.current_lot_id = null;
          st.current_bid = 0;
          st.leading_team_id = null;
          st.status = 'idle';
          st.timer_ends_at = null;
          st.paused_remaining_ms = null;
          st.version++;
          st.updated_at = new Date().toISOString();
          addAudit(db, actor, 'skip_lot', { lot_id: lot?.id });
          return { ok: true };
        }

        case 'quick_sell': {
          const lotId = String(body.lot_id || '');
          const teamId = String(body.team_id || '');
          const price = Number(body.price);
          const lot = db.lots.find((l) => l.id === lotId);
          const team = db.teams.find((t) => t.id === teamId);
          if (!lot || !team) return { ok: false, error: 'Lot or team not found' };
          if (!Number.isFinite(price) || price < 0) return { ok: false, error: 'Invalid price' };

          createSnapshotInternal(db, `Before Quick Sell: ${lot.name}`, actor);
          lot.status = 'sold';
          lot.sold_to_team = team.id;
          lot.sold_price = price;
          db.ledger.push({
            id: crypto.randomUUID(),
            team_id: team.id,
            delta: -price,
            reason: 'purchase',
            lot_id: lot.id,
            note: `Quick Sell: ${lot.name}`,
            created_at: new Date().toISOString(),
            created_by: actor,
          });
          if (st.current_lot_id === lot.id) {
            st.status = 'closing';
            st.timer_ends_at = null;
          }
          st.version++;
          st.updated_at = new Date().toISOString();
          addAudit(db, actor, 'quick_sell', { lot_id: lot.id, team_id: team.id, price });
          return { ok: true };
        }

        case 'void_bid': {
          return voidBidInternal(db, String(body.bid_id || ''), String(body.reason || ''), actor);
        }

        case 'undo_last_sale': {
          return undoLastSaleInternal(db, actor);
        }

        case 'add_lot_now': {
          const name = String(body.name || '').trim();
          const category = String(body.category || 'General').trim();
          const description = String(body.description || '').trim();
          const type = body.type === 'envelope' ? 'envelope' : 'tech';
          const basePrice = Number(body.base_price ?? db.settings.starting_bid);
          const placement = String(body.placement || 'end'); // 'now' | 'next' | 'end'

          if (!name) return { ok: false, error: 'Lot name is required' };

          const sortedQueued = db.lots
            .filter((l) => l.status === 'queued')
            .sort((a, b) => a.queue_position - b.queue_position);

          let queuePos = Math.max(0, ...db.lots.map((l) => l.queue_position)) + 1;
          if (placement === 'next' && sortedQueued.length > 0) {
            queuePos = sortedQueued[0].queue_position;
            db.lots.forEach((l) => {
              if (l.status === 'queued' && l.queue_position >= queuePos) {
                l.queue_position += 1;
              }
            });
          }

          const lotId = crypto.randomUUID();
          const newLot = {
            id: lotId,
            type: type as 'tech' | 'envelope',
            name,
            category: type === 'envelope' ? 'Mystery Envelope' : category,
            description,
            base_price: Math.max(0, basePrice),
            queue_position: queuePos,
            status: 'queued' as const,
            sold_to_team: null,
            sold_price: null,
            created_by_admin_at_runtime: true,
            created_at: new Date().toISOString(),
          };
          db.lots.push(newLot);

          if (type === 'envelope') {
            db.envelope_secrets.push({
              lot_id: lotId,
              kind: body.envelope_kind === 'disadvantage' ? 'disadvantage' : 'advantage',
              effect_title: String(body.effect_title || 'Mystery Effect'),
              effect_text: String(body.effect_text || 'Effect details to be announced by Admin.'),
              updated_at: new Date().toISOString(),
            });
          }

          addAudit(db, actor, 'add_lot_now', { lot_id: lotId, name, placement });

          if (placement === 'now') {
            startLotInternal(db, lotId, actor);
          } else {
            st.version++;
            st.updated_at = new Date().toISOString();
          }

          return { ok: true, lot: newLot };
        }

        default:
          return { ok: false, error: `Unknown host action: ${action}` };
      }
    });

    if (!result.ok) {
      return NextResponse.json({ error: result.error }, { status: 400 });
    }
    return NextResponse.json(result);
  } catch {
    return NextResponse.json({ error: 'Invalid host request' }, { status: 400 });
  }
}
