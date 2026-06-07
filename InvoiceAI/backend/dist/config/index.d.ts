import { PrismaClient } from '@prisma/client';
declare global {
    var __prisma: PrismaClient | undefined;
}
export declare const prisma: PrismaClient<import(".prisma/client").Prisma.PrismaClientOptions, never, import("@prisma/client/runtime/library").DefaultArgs>;
import { Redis } from 'ioredis';
export declare const redis: Redis;
import winston from 'winston';
export declare const logger: winston.Logger;
import { Request, Response, NextFunction } from 'express';
export declare function requestId(req: Request, res: Response, next: NextFunction): void;
export declare function generateInvoiceNumber(): Promise<string>;
//# sourceMappingURL=index.d.ts.map