// /v1/share — share a dream plan on WhatsApp (D-73). /v1/public/share/:token is the unauthenticated read.
import { Router } from 'express';
import { z } from 'zod';
import { requireAuth, AuthedRequest } from '../middleware/auth';
import { rateLimit } from '../middleware/rateLimit';
import { createShare, getPublicShare, listShares, revokeShare } from '../services/share';

export const shareRouter = Router();
shareRouter.use(requireAuth);

shareRouter.get('/', async (req: AuthedRequest, res) => res.json(await listShares(req.userId!)));
shareRouter.post('/plan', rateLimit({ windowMs: 60_000, max: 20, keyPrefix: 'share' }), async (req: AuthedRequest, res) => {
  const p = z.object({ goal_id: z.string().uuid(), lang: z.enum(['en', 'hi']).optional() }).safeParse(req.body);
  if (!p.success) return res.status(400).json({ error: 'invalid_input', message: 'Pick a dream to share.' });
  try { res.json(await createShare(req.userId!, p.data.goal_id, p.data.lang || 'en')); }
  catch (e: any) { res.status(e.code === 'not_found' ? 404 : 500).json({ error: e.code || 'share_failed', message: e.message }); }
});
shareRouter.delete('/:token', async (req: AuthedRequest, res) => { await revokeShare(req.userId!, req.params.token); res.json({ ok: true }); });

export const publicRouter = Router();
publicRouter.get('/share/:token', rateLimit({ windowMs: 60_000, max: 60, keyPrefix: 'pubshare' }), async (req, res) => {
  const s = await getPublicShare(req.params.token);
  if (!s) return res.status(404).json({ error: 'not_found', message: 'This plan link has expired or was removed.' });
  res.set('Cache-Control', 'no-store');
  res.json(s);
});
