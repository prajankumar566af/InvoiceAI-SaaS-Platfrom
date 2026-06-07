import { Request } from 'express';
interface AuditLogParams {
    action: string;
    resource: string;
    resourceId?: string;
    oldValues?: Record<string, any>;
    newValues?: Record<string, any>;
    req: Request;
}
export declare function auditLog(params: AuditLogParams): Promise<void>;
export {};
//# sourceMappingURL=auditService.d.ts.map