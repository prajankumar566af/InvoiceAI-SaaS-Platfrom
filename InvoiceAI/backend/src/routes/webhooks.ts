import { Router } from 'express';
import { asyncHandler } from '../utils/asyncHandler';

const router = Router();

router.post('/', asyncHandler(async (req, res) => {
  res.json({ message: 'Webhook endpoint' });
}));

export default router;
