import { NextRequest, NextResponse } from 'next/server';
import { clearSessionCookie } from '@/lib/auth';
import { Role } from '@/lib/types';

export async function POST(req: NextRequest) {
  let role: Role | undefined;
  try {
    const body = await req.json();
    if (body?.role && ['team', 'host', 'admin', 'judge'].includes(body.role)) {
      role = body.role as Role;
    }
  } catch {
    // No body -> clear all
  }
  await clearSessionCookie(role);
  return NextResponse.json({ ok: true });
}
