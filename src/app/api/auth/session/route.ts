import { NextRequest, NextResponse } from 'next/server';
import { getSession } from '@/lib/auth';
import { Role } from '@/lib/types';

export async function GET(req: NextRequest) {
  const roleParam = req.nextUrl.searchParams.get('role');
  const validRole =
    roleParam && ['team', 'host', 'admin', 'judge'].includes(roleParam)
      ? (roleParam as Role)
      : undefined;
  const session = await getSession(validRole);
  return NextResponse.json({ session });
}
