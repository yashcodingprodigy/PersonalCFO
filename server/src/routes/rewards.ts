// Money Quest rewards (D-85): list cards, scratch one, use a perk.
import { Router } from 'express';
import { requireAuth, AuthedRequest } from '../middleware/auth';
import { listRewards, scratchReward, useReward } from '../services/rewards';

export const rewardsRouter = Router();
rewardsRouter.use(requireAuth);

rewardsRouter.get('/', async (req: AuthedRequest, res) => {
  res.json(await listRewards(req.userId!));
});

rewardsRouter.post('/:id/scratch', async (req: AuthedRequest, res) => {
  const r = await scratchReward(req.userId!, req.params.id);
  if (!r) return res.status(404).json({ error: 'not_found' });
  res.json(r);
});

rewardsRouter.post('/:id/use', async (req: AuthedRequest, res) => {
  const r = await useReward(req.userId!, req.params.id);
  if (!r.ok) return res.status(r.error === 'not_found' ? 404 : 409).json({ error: r.error });
  res.json(r.reward);
});
