import { Request, Response, NextFunction } from 'express';
import type { Role } from '@prisma/client';
declare global {
    namespace Express {
        interface Request {
            user?: {
                id: string;
                email: string;
                role: Role;
                firstName: string;
                lastName: string;
                emailVerified: boolean;
            };
            requestId?: string;
        }
    }
}
export declare function authenticate(req: Request, res: Response, next: NextFunction): Promise<void>;
/**
 * Role-based authorization middleware factory
 * Usage: authorize('ADMIN', 'SUPER_ADMIN')
 */
export declare function authorize(...roles: Role[]): (req: Request, res: Response, next: NextFunction) => void;
/**
 * Require email verification for sensitive routes
 */
export declare function requireVerified(req: Request, res: Response, next: NextFunction): void;
//# sourceMappingURL=authenticate.d.ts.map