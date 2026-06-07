export declare class AppError extends Error {
    readonly statusCode: number;
    readonly code?: string;
    readonly isOperational: boolean;
    constructor(message: string, statusCode?: number, code?: string);
}
import { Request, Response, NextFunction, RequestHandler } from 'express';
export declare function asyncHandler(fn: (req: Request, res: Response, next: NextFunction) => Promise<any>): RequestHandler;
export declare function generateOTP(length?: number): string;
export declare function hashOTP(code: string): Promise<string>;
export declare function setRefreshCookie(res: Response, token: string): void;
export declare function clearRefreshCookie(res: Response): void;
export interface PaginationParams {
    page: number;
    limit: number;
    skip: number;
}
export declare function getPagination(query: {
    page?: string;
    limit?: string;
}): PaginationParams;
export declare function paginatedResponse<T>(data: T[], total: number, { page, limit }: PaginationParams): {
    data: T[];
    pagination: {
        total: number;
        page: number;
        limit: number;
        pages: number;
        hasNext: boolean;
        hasPrev: boolean;
    };
};
//# sourceMappingURL=helpers.d.ts.map