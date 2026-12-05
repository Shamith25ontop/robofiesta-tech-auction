import { NextRequest, NextResponse } from 'next/server';
import { checkRateLimit, getSession } from '@/lib/auth';
import { getDbAsync, placeBidInternal, withLock } from '@/lib/local-store';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const lotId = String(body.lot_id || '');
    const amount = Number(body.amount);
    const idempotencyKey = body.idempotency_key ? String(body.idempotency_key) : null;

    const session = body.team_id
      ? await getSession(['host', 'admin'])
      : await getSession('team');
    if (!session) {
      return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
    }

    let targetTeamId = session.id;
    let placedBy: 'team' | 'admin_on_behalf' = 'team';
    let overrideValidation = false;

    if (session.role === 'admin' || session.role === 'host') {
      if (!body.team_id) {
        return NextResponse.json({ error: 'team_id is required for staff bid' }, { status: 400 });
      }
      targetTeamId = String(body.team_id);
      placedBy = 'admin_on_behalf';
      overrideValidation = Boolean(body.override_validation) && session.role === 'admin';
    } else if (session.role !== 'team') {
      return NextResponse.json({ error: 'Unauthorized role for bidding' }, { status: 403 });
    }

    const db = await getDbAsync();
    const maxRate = db.settings.max_bid_rate_per_sec || 5;
    if (session.role === 'team' && !checkRateLimit(`bid:${targetTeamId}`, maxRate, 1000)) {
      return NextResponse.json({ error: 'Bidding too fast — please wait a moment' }, { status: 429 });
    }

    const result = await withLock((lockedDb) => {
      // Resolve team by id or code (handles Practice Mode / re-seed seamlessly)
      if (session.role === 'team') {
        const team = lockedDb.teams.find(
          (t) => t.id === targetTeamId || (session.code && t.code === session.code)
        );
        if (team) {
          targetTeamId = team.id;
          if (!team.allow_multi_device && team.active_session_id && team.active_session_id !== session.sessionId) {
            return { ok: false as const, error: 'Signed in from another device. Contact Admin to allow multiple devices.' };
          }
        }
      }
      return placeBidInternal(lockedDb, {
        team_id: targetTeamId,
        lot_id: lotId,
        amount,
        placed_by: placedBy,
        override_validation: overrideValidation,
        idempotency_key: idempotencyKey,
      });
    });

    if (!result.ok) {
      return NextResponse.json({ error: result.error }, { status: 400 });
    }

    return NextResponse.json(result);
  } catch {
    return NextResponse.json({ error: 'Invalid bid request' }, { status: 400 });
  }
}
