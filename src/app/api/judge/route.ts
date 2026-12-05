import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { requireRole } from '@/lib/auth';
import { getDbAsync, toPublicTeams, withLock } from '@/lib/local-store';

export async function GET() {
  const session = await requireRole(['judge', 'admin']);
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 403 });
  }

  const db = await getDbAsync();
  const teams = toPublicTeams(db);
  const myScores =
    session.role === 'judge'
      ? db.scores.filter((s) => s.judge_id === session.id)
      : db.scores;

  return NextResponse.json({
    teams,
    lots: db.lots.filter((l) => l.status === 'sold'),
    envelope_secrets: db.envelope_secrets,
    submissions: db.submissions,
    scores: myScores,
    presentation_order: [...db.presentation_order].sort((a, b) => a.position - b.position),
  });
}

export async function POST(req: NextRequest) {
  const session = await requireRole(['judge']);
  if (!session) {
    return NextResponse.json({ error: 'Judge authorization required' }, { status: 403 });
  }

  try {
    const body = await req.json();
    const teamId = String(body.team_id || '');
    const innovation = Math.min(25, Math.max(0, Math.round(Number(body.innovation || 0))));
    const functionality = Math.min(25, Math.max(0, Math.round(Number(body.functionality || 0))));
    const tech_usage = Math.min(40, Math.max(0, Math.round(Number(body.tech_usage || 0))));
    const presentation = Math.min(10, Math.max(0, Math.round(Number(body.presentation || 0))));
    const comment = String(body.comment || '').trim();

    const result = await withLock((db) => {
      const existing = db.scores.find(
        (s) => s.judge_id === session.id && s.team_id === teamId
      );
      if (existing?.locked) {
        return { ok: false, error: 'Scoring is locked by Admin' };
      }

      if (existing) {
        existing.innovation = innovation;
        existing.functionality = functionality;
        existing.tech_usage = tech_usage;
        existing.presentation = presentation;
        existing.comment = comment;
        existing.updated_at = new Date().toISOString();
        return { ok: true, score: existing };
      }

      const created = {
        id: crypto.randomUUID(),
        judge_id: session.id,
        team_id: teamId,
        innovation,
        functionality,
        tech_usage,
        presentation,
        comment,
        updated_at: new Date().toISOString(),
        locked: false,
      };
      db.scores.push(created);
      return { ok: true, score: created };
    });

    if (!result.ok) {
      return NextResponse.json({ error: result.error }, { status: 400 });
    }
    return NextResponse.json(result);
  } catch {
    return NextResponse.json({ error: 'Invalid score payload' }, { status: 400 });
  }
}
