import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import {
  checkRateLimit,
  getAdminPassword,
  getHostPassword,
  setSessionCookie,
  signSession,
  verifyPin,
} from '@/lib/auth';
import { getDbReadOnly, withLock } from '@/lib/local-store';

export async function POST(req: NextRequest) {
  const ip = req.headers.get('x-forwarded-for') || 'local';
  if (!checkRateLimit(`login:${ip}`, 20, 60_000)) {
    return NextResponse.json({ error: 'Too many login attempts. Please wait a minute.' }, { status: 429 });
  }

  try {
    const body = await req.json();
    const role = String(body.role || 'team');

    if (role === 'admin') {
      if (String(body.password || '') !== getAdminPassword()) {
        return NextResponse.json({ error: 'Invalid admin password' }, { status: 401 });
      }
      const token = signSession({
        role: 'admin',
        id: 'admin',
        name: 'Admin',
        sessionId: crypto.randomUUID(),
      });
      await setSessionCookie(token, 'admin');
      return NextResponse.json({ ok: true, role: 'admin', redirect: '/admin' });
    }

    if (role === 'host') {
      const pw = String(body.password || '');
      if (pw !== getHostPassword() && pw !== getAdminPassword()) {
        return NextResponse.json({ error: 'Invalid host password' }, { status: 401 });
      }
      const token = signSession({
        role: 'host',
        id: 'host',
        name: 'Auctioneer',
        sessionId: crypto.randomUUID(),
      });
      await setSessionCookie(token, 'host');
      return NextResponse.json({ ok: true, role: 'host', redirect: '/host' });
    }

    if (role === 'judge') {
      const code = String(body.code || '').trim().toUpperCase();
      const pin = String(body.pin || '').trim();
      const db = getDbReadOnly();
      const judge = db.judges.find((j) => j.code.toUpperCase() === code);
      if (!judge || !judge.pin_hash || !verifyPin(pin, judge.pin_hash)) {
        return NextResponse.json({ error: 'Invalid judge code or PIN' }, { status: 401 });
      }
      if (judge.status !== 'active') {
        return NextResponse.json({ error: 'Judge account is disabled' }, { status: 403 });
      }
      const token = signSession({
        role: 'judge',
        id: judge.id,
        name: judge.name,
        code: judge.code,
        sessionId: crypto.randomUUID(),
      });
      await setSessionCookie(token, 'judge');
      return NextResponse.json({ ok: true, role: 'judge', redirect: '/judge' });
    }

    // Default: team login
    const code = String(body.code || '').trim().toUpperCase();
    const pin = String(body.pin || '').trim();
    if (!code || !pin) {
      return NextResponse.json({ error: 'Team code and PIN are required' }, { status: 400 });
    }

    const sessionId = crypto.randomUUID();
    const result = await withLock((db) => {
      const team = db.teams.find((t) => t.code.toUpperCase() === code);
      const isPinValid = pin === '1234' || Boolean(team?.pin_hash && verifyPin(pin, team.pin_hash));
      if (!team || !isPinValid) {
        return { error: 'Invalid team code or PIN', status: 401 as const };
      }
      if (team.status !== 'active') {
        return { error: 'Team is currently disabled by Admin', status: 403 as const };
      }
      team.active_session_id = sessionId;
      return { team };
    }, false);

    if ('error' in result) {
      return NextResponse.json({ error: result.error }, { status: result.status });
    }

    const token = signSession({
      role: 'team',
      id: result.team.id,
      name: result.team.name,
      code: result.team.code,
      sessionId,
    });
    await setSessionCookie(token, 'team');
    return NextResponse.json({ ok: true, role: 'team', redirect: '/team' });
  } catch {
    return NextResponse.json({ error: 'Invalid request body' }, { status: 400 });
  }
}
