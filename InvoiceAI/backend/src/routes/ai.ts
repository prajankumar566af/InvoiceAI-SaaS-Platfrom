// src/routes/ai.ts
import { Router } from 'express';
import { z } from 'zod';
import { authenticate, authorize } from '../middleware/authenticate';
import { validate } from '../middleware/validate';
import { asyncHandler } from '../utils/helpers';
import { chatWithAssistant, generateReminderMessage } from '../services/ai/aiService';

const router = Router();
router.use(authenticate);

const chatSchema = z.object({
  body: z.object({
    message: z.string().min(1).max(1000),
    history: z.array(z.object({
      role: z.enum(['user', 'assistant']),
      content: z.string(),
    })).optional().default([]),
  }),
});

/**
 * POST /api/ai/chat
 * AI assistant chatbot
 */
router.post(
  '/chat',
  authorize('ADMIN', 'SUPER_ADMIN', 'STAFF'),
  validate(chatSchema),
  asyncHandler(async (req, res) => {
    const { message, history } = req.body;
    const reply = await chatWithAssistant(req.user!.id, message, history);
    res.json({ reply });
  })
);

/**
 * POST /api/ai/reminder-preview
 * Preview AI-generated reminder message before sending
 */
router.post(
  '/reminder-preview',
  authorize('ADMIN', 'SUPER_ADMIN', 'STAFF'),
  asyncHandler(async (req, res) => {
    const { invoiceId, type = 'DUE_SOON' } = req.body;
    const message = await generateReminderMessage(invoiceId, type);
    res.json({ message });
  })
);

export default router;
