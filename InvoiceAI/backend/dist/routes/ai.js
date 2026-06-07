"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
// src/routes/ai.ts
const express_1 = require("express");
const zod_1 = require("zod");
const authenticate_1 = require("../middleware/authenticate");
const validate_1 = require("../middleware/validate");
const helpers_1 = require("../utils/helpers");
const aiService_1 = require("../services/ai/aiService");
const router = (0, express_1.Router)();
router.use(authenticate_1.authenticate);
const chatSchema = zod_1.z.object({
    body: zod_1.z.object({
        message: zod_1.z.string().min(1).max(1000),
        history: zod_1.z.array(zod_1.z.object({
            role: zod_1.z.enum(['user', 'assistant']),
            content: zod_1.z.string(),
        })).optional().default([]),
    }),
});
/**
 * POST /api/ai/chat
 * AI assistant chatbot
 */
router.post('/chat', (0, authenticate_1.authorize)('ADMIN', 'SUPER_ADMIN', 'STAFF'), (0, validate_1.validate)(chatSchema), (0, helpers_1.asyncHandler)(async (req, res) => {
    const { message, history } = req.body;
    const reply = await (0, aiService_1.chatWithAssistant)(req.user.id, message, history);
    res.json({ reply });
}));
/**
 * POST /api/ai/reminder-preview
 * Preview AI-generated reminder message before sending
 */
router.post('/reminder-preview', (0, authenticate_1.authorize)('ADMIN', 'SUPER_ADMIN', 'STAFF'), (0, helpers_1.asyncHandler)(async (req, res) => {
    const { invoiceId, type = 'DUE_SOON' } = req.body;
    const message = await (0, aiService_1.generateReminderMessage)(invoiceId, type);
    res.json({ message });
}));
exports.default = router;
//# sourceMappingURL=ai.js.map