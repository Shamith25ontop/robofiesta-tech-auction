import { NextRequest, NextResponse } from 'next/server';
import { getSession } from '@/lib/auth';
import {
  buildClientState,
  getDbAsync,
  maybeAutoAdvanceTimer,
  withLock,
} from '@/lib/local-store';

export async function GET(req: NextRequest) {
  const roleParam = req.nextUrl.searchParams.get('role');
  const preferredRole =
    roleParam && ['team', 'host', 'admin', 'judge'].includes(roleParam)
      ? (roleParam as 'team' | 'host' | 'admin' | 'judge')
      : undefined;
  const session = await getSession(preferredRole);
  const dbCheck = await getDbAsync();

  // Optional screen token check
  const screenToken = process.env.SCREEN_TOKEN;
  if (screenToken && req.nextUrl.searchParams.get('view') === 'screen') {
    const provided = req.nextUrl.searchParams.get('token');
    if (provided !== screenToken && session?.role !== 'admin' && session?.role !== 'host') {
      return NextResponse.json({ error: 'Invalid screen token' }, { status: 401 });
    }
  }

  // If auto-closing timer has expired, advance atomically
  const st = dbCheck.auction_state;
  if (
    st.phase === 'auction' &&
    dbCheck.settings.closing_mode === 'auto' &&
    st.current_lot_id &&
    st.timer_ends_at &&
    ['live', 'going_once', 'going_twice'].includes(st.status) &&
    Date.now() >= new Date(st.timer_ends_at).getTime()
  ) {
    await withLock((db) => {
      maybeAutoAdvanceTimer(db);
    });
  }

  const db = await getDbAsync();
  const viewer = session
    ? {
        role: session.role as 'team' | 'host' | 'admin' | 'judge',
        teamId: session.role === 'team' ? session.id : undefined,
      }
    : { role: 'public' as const };

  return NextResponse.json(buildClientState(db, viewer));
}
