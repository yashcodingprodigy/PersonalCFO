// /v1/checkin — weekly check-in (D-73).
import { Router } from 'express';
import { z } from 'zod';
import { requireAuth, AuthedRequest } from '../middleware/auth';
import { checkinState, submitCheckin } from '../services/checkin';

export const checkinRouter = Router();
checkinRouter.use(requireAuth);

checkinRouter.get('/', async (req: AuthedRequest, res) => res.json(await checkinState(req.userId!)));

const schema = z.object({
  saved: z.boolean(),
  amount: z.number().int().min(0).max(1e12).optional(),   // paise
  goal_id: z.string().uuid().nullable().optional(),
  note: z.string().max(200).optional(),
});
checkinRouter.post('/', async (req: AuthedRequest, res) => {
  const p = schema.safeParse(req.body);
  if (!p.success) return res.status(400).json({ error: 'invalid_input', message: p.error.issues[0].message });
  res.json(await submitCheckin(req.userId!, p.data));
});
