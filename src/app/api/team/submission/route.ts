import { NextRequest, NextResponse } from 'next/server';
import { requireRole } from '@/lib/auth';
import { getDbAsync, withLock } from '@/lib/local-store';

export async function GET() {
  const session = await requireRole(['team']);
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  const db = await getDbAsync();
  const submission = db.submissions.find((s) => s.team_id === session.id) ?? {
    team_id: session.id,
    repo_url: '',
    demo_url: '',
    description: '',
    tech_notes: {},
    updated_at: new Date().toISOString(),
    locked: false,
  };
  return NextResponse.json({ submission });
}

export async function POST(req: NextRequest) {
  const session = await requireRole(['team']);
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const body = await req.json();
    const result = await withLock((db) => {
      const existing = db.submissions.find((s) => s.team_id === session.id);
      if (existing?.locked) {
        return { ok: false, error: 'Submissions are locked by Admin' };
      }

      const nextSub = {
        team_id: session.id,
        repo_url: String(body.repo_url || '').trim(),
        demo_url: String(body.demo_url || '').trim(),
        description: String(body.description || '').trim(),
        tech_notes: (body.tech_notes && typeof body.tech_notes === 'object' ? body.tech_notes : {}) as Record<string, string>,
        updated_at: new Date().toISOString(),
        locked: false,
      };

      if (existing) {
        Object.assign(existing, nextSub);
      } else {
        db.submissions.push(nextSub);
      }
      db.auction_state.version++;
      return { ok: true, submission: nextSub };
    });

    if (!result.ok) {
      return NextResponse.json({ error: result.error }, { status: 400 });
    }
    return NextResponse.json(result);
  } catch {
    return NextResponse.json({ error: 'Invalid submission data' }, { status: 400 });
  }
}
