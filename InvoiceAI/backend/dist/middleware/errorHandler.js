"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.errorHandler = errorHandler;
const zod_1 = require("zod");
const client_1 = require("@prisma/client");
const logger_1 = require("../config/logger");
const AppError_1 = require("../utils/AppError");
function errorHandler(err, req, res, _next) {
    // Known operational error
    if (err instanceof AppError_1.AppError) {
        return res.status(err.statusCode).json({
            error: err.message,
            code: err.code,
        });
    }
    // Zod validation error
    if (err instanceof zod_1.ZodError) {
        return res.status(400).json({
            error: 'Validation failed',
            details: err.errors.map((e) => ({
                field: e.path.join('.'),
                message: e.message,
            })),
        });
    }
    // Prisma unique constraint
    if (err instanceof client_1.Prisma.PrismaClientKnownRequestError) {
        if (err.code === 'P2002') {
            const field = err.meta?.target?.join(', ') || 'field';
            return res.status(409).json({ error: `${field} already exists` });
        }
        if (err.code === 'P2025') {
            return res.status(404).json({ error: 'Record not found' });
        }
    }
    // Unknown errors — log fully, return generic message
    logger_1.logger.error('Unhandled error:', {
        error: err,
        path: req.path,
        method: req.method,
        requestId: req.requestId,
        userId: req.user?.id,
    });
    res.status(500).json({
        error: 'Internal server error',
        requestId: req.requestId,
    });
}
//# sourceMappingURL=errorHandler.js.map