"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.auditLog = auditLog;
const database_1 = require("../../config/database");
const logger_1 = require("../../config/logger");
async function auditLog(params) {
    try {
        await database_1.prisma.auditLog.create({
            data: {
                userId: params.req.user?.id,
                action: params.action,
                resource: params.resource,
                resourceId: params.resourceId,
                oldValues: params.oldValues,
                newValues: params.newValues,
                ipAddress: params.req.ip,
                userAgent: params.req.headers['user-agent'],
            },
        });
    }
    catch (err) {
        // Audit failures should never break the main flow
        logger_1.logger.error('Audit log failed:', err);
    }
}
//# sourceMappingURL=auditService.js.map