import crypto from 'crypto';
import { cookies } from 'next/headers';
import { Role, SessionPayload } from './types';

const ROLE_COOKIES: Record<Role, string> = {
  team: 'rf_ta_team',
  host: 'rf_ta_host',
  admin: 'rf_ta_admin',
  judge: 'rf_ta_judge',
};

function getSecret(): string {
  return process.env.SESSION_SECRET || 'robofiesta-tech-auction-dev-secret-2026';
}

export function hashPin(pin: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(pin, salt, 32).toString('hex');
  return `${salt}:${hash}`;
}

export function verifyPin(pin: string, stored: string): boolean {
  const parts = stored.split(':');
  if (parts.length !== 2) return false;
  const [salt, expectedHex] = parts;
  const actual = crypto.scryptSync(pin, salt, 32);
  const expected = Buffer.from(expectedHex, 'hex');
  if (actual.length !== expected.length) return false;
  return crypto.timingSafeEqual(actual, expected);
}

export function signSession(payload: Omit<SessionPayload, 'exp'>, ttlSeconds = 60 * 60 * 14): string {
  const full: SessionPayload = {
    ...payload,
    exp: Math.floor(Date.now() / 1000) + ttlSeconds,
  };
  const data = Buffer.from(JSON.stringify(full)).toString('base64url');
  const sig = crypto.createHmac('sha256', getSecret()).update(data).digest('base64url');
  return `${data}.${sig}`;
}

export function verifySessionToken(token: string | undefined | null): SessionPayload | null {
  if (!token) return null;
  const dot = token.indexOf('.');
  if (dot <= 0) return null;
  const data = token.slice(0, dot);
  const sig = token.slice(dot + 1);
  const expected = crypto.createHmac('sha256', getSecret()).update(data).digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expected);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }
  try {
    const parsed = JSON.parse(Buffer.from(data, 'base64url').toString('utf8')) as SessionPayload;
    if (parsed.exp < Math.floor(Date.now() / 1000)) return null;
    return parsed;
  } catch {
    return null;
  }
}

export async function getSession(preferredRoles?: Role | Role[]): Promise<SessionPayload | null> {
  const cookieStore = await cookies();
  const order: Role[] = preferredRoles
    ? Array.isArray(preferredRoles)
      ? preferredRoles
      : [preferredRoles]
    : ['team', 'judge', 'host', 'admin'];

  for (const r of order) {
    const token = cookieStore.get(ROLE_COOKIES[r])?.value;
    const session = verifySessionToken(token);
    if (session && session.role === r) {
      return session;
    }
  }
  return null;
}

export async function setSessionCookie(token: string, role: Role) {
  const cookieStore = await cookies();
  cookieStore.set(ROLE_COOKIES[role], token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 60 * 60 * 14,
  });
}

export async function clearSessionCookie(role?: Role) {
  const cookieStore = await cookies();
  if (role) {
    cookieStore.delete(ROLE_COOKIES[role]);
  } else {
    (Object.values(ROLE_COOKIES) as string[]).forEach((name) => cookieStore.delete(name));
  }
}

export async function requireRole(allowed: Role[]): Promise<SessionPayload | null> {
  return getSession(allowed);
}

// Simple sliding-window in-memory rate limiter
const rateBuckets = new Map<string, number[]>();

export function checkRateLimit(key: string, maxRequests: number, windowMs: number): boolean {
  const now = Date.now();
  const timestamps = rateBuckets.get(key) ?? [];
  const recent = timestamps.filter((t) => now - t < windowMs);
  if (recent.length >= maxRequests) {
    rateBuckets.set(key, recent);
    return false;
  }
  recent.push(now);
  rateBuckets.set(key, recent);
  return true;
}

export function getAdminPassword(): string {
  return process.env.ADMIN_PASSWORD || 'robofiesta-admin-2026';
}

export function getHostPassword(): string {
  return process.env.HOST_PASSWORD || 'robofiesta-host-2026';
}
