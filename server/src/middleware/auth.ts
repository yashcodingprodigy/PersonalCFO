import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { config } from '../config';

export interface AuthedRequest extends Request {
  userId?: string;
  caId?: string;
}

export function requireAuth(req: AuthedRequest, res: Response, next: NextFunction) {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'unauthorised', message: 'Missing bearer token' });
  }
  try {
    const payload = jwt.verify(header.slice(7), config.jwtSecret) as { sub: string; role?: string };
    // CA tokens must not access user routes.
    if (payload.role === 'ca') return res.status(403).json({ error: 'wrong_role', message: 'This is a CA account. Log in as a user.' });
    req.userId = payload.sub;
    next();
  } catch {
    return res.status(401).json({ error: 'unauthorised', message: 'Invalid or expired token' });
  }
}

// Guards CA-only routes — requires a token minted for a CA (role: 'ca').
export function requireCa(req: AuthedRequest, res: Response, next: NextFunction) {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'unauthorised', message: 'Missing bearer token' });
  }
  try {
    const payload = jwt.verify(header.slice(7), config.jwtSecret) as { sub: string; role?: string };
    if (payload.role !== 'ca') return res.status(403).json({ error: 'wrong_role', message: 'This area is for Chartered Accountants.' });
    req.caId = payload.sub;
    next();
  } catch {
    return res.status(401).json({ error: 'unauthorised', message: 'Invalid or expired token' });
  }
}

// Paid from day 1 (D-73). Mounted in index.ts in front of every feature router. Decodes the JWT itself (the
// router's requireAuth still runs afterwards and produces the 401s). A few calls stay open for unpaid users so
// onboarding can show the first plan preview before the paywall.
const OPEN_UNPAID: [string, RegExp][] = [
  ['GET', /^\/v1\/brain\/?$/],
  ['POST', /^\/v1\/brain\/price-guide\/?$/],
  ['POST', /^\/v1\/goals\/?$/],
  ['GET', /^\/v1\/goals\/?$/],
];
export async function requirePaid(req: AuthedRequest, res: Response, next: NextFunction) {
  const { paywallEnabled, accessFor } = await import('../services/access');
  if (!paywallEnabled()) return next();
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return next();
  let sub: string | null = null;
  try {
    const p = jwt.verify(header.slice(7), config.jwtSecret) as { sub: string; role?: string };
    if (p.role !== 'ca') sub = p.sub;
  } catch { return next(); }
  if (!sub) return next();
  const path = (req.originalUrl || '').split('?')[0];
  if (OPEN_UNPAID.some(([m, re]) => m === req.method && re.test(path))) return next();
  try {
    const a = await accessFor(sub);
    if (a.active) return next();
    return res.status(402).json({ error: 'payment_required', message: 'Choose a plan to continue — Neodreams is a paid service.' });
  } catch { return next(); }
}
