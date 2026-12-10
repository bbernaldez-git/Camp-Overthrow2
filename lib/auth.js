import crypto from 'crypto';
import { cookies } from 'next/headers';

const secret = () => process.env.SESSION_SECRET || process.env.ADMIN_PASSWORD || '';
const sign = (v) => crypto.createHmac('sha256', secret()).update(v).digest('hex');
const safeEq = (a, b) => { const x = Buffer.from(a), y = Buffer.from(b); return x.length === y.length && crypto.timingSafeEqual(x, y); };

export const COOKIE = 'co_admin';
export const TTL_MS = 12 * 3600 * 1000;

export function makeToken() { const exp = String(Date.now() + TTL_MS); return `${exp}.${sign(exp)}`; }

export function verifyToken(t) {
  if (!t || !secret()) return false;
  const [exp, sig] = t.split('.');
  return !!exp && !!sig && Number(exp) > Date.now() && safeEq(sig, sign(exp));
}

export function checkPassword(p) {
  const real = process.env.ADMIN_PASSWORD;
  if (!real || !p) return false;
  const h = (s) => crypto.createHash('sha256').update(s).digest('hex');
  return safeEq(h(p), h(real));
}

export async function isAdmin() {
  const jar = await cookies();
  return verifyToken(jar.get(COOKIE)?.value);
}
