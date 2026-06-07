import { Router } from 'express';
import { asyncHandler } from '../utils/asyncHandler';

const router = Router();

router.get('/', asyncHandler(async (req, res) => {
  res.json({ message: 'Notifications endpoint' });
}));

export default router;
