import { Request, Response, NextFunction } from 'express';
import { AnyZodObject } from 'zod';
/**
 * Validates req.body, req.query, req.params against a Zod schema.
 * Schema shape: z.object({ body: ..., query: ..., params: ... })
 */
export declare function validate(schema: AnyZodObject): (req: Request, res: Response, next: NextFunction) => Promise<void>;
//# sourceMappingURL=validate.d.ts.map