// src/services/audit/auditService.ts
import { Request } from 'express';
import { prisma } from '../../config/database';
import { logger } from '../../config/logger';

interface AuditLogParams {
  action: string;
  resource: string;
  resourceId?: string;
  oldValues?: Record<string, any>;
  newValues?: Record<string, any>;
  req: Request;
}

export async function auditLog(params: AuditLogParams): Promise<void> {
  try {
    await prisma.auditLog.create({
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
  } catch (err) {
    // Audit failures should never break the main flow
    logger.error('Audit log failed:', err);
  }
}
