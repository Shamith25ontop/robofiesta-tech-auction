import { NextResponse } from 'next/server';
import { getSession } from '@/lib/auth';
import { computeLeaderboard, getDbAsync } from '@/lib/local-store';

export async function GET() {
  const session = await getSession();
  const db = await getDbAsync();
  const st = db.auction_state;

  const isStaff = session?.role === 'admin' || session?.role === 'host';
  if (!st.results_published && !db.settings.show_leaderboard_public && !isStaff) {
    return NextResponse.json({
      published: false,
      revealed_rank_count: 0,
      leaderboard: [],
    });
  }

  const full = computeLeaderboard(db);
  return NextResponse.json({
    published: st.results_published || db.settings.show_leaderboard_public,
    revealed_rank_count: st.revealed_rank_count,
    leaderboard: full,
  });
}
