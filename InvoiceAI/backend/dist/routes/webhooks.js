"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const asyncHandler_1 = require("../utils/asyncHandler");
const router = (0, express_1.Router)();
router.post('/', (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    res.json({ message: 'Webhook endpoint' });
}));
exports.default = router;
//# sourceMappingURL=webhooks.js.map