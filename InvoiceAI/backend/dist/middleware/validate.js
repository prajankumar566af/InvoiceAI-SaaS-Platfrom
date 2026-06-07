"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.validate = validate;
/**
 * Validates req.body, req.query, req.params against a Zod schema.
 * Schema shape: z.object({ body: ..., query: ..., params: ... })
 */
function validate(schema) {
    return async (req, res, next) => {
        try {
            const parsed = await schema.parseAsync({
                body: req.body,
                query: req.query,
                params: req.params,
            });
            // Replace with parsed (sanitized) values
            req.body = parsed.body ?? req.body;
            req.query = parsed.query ?? req.query;
            req.params = parsed.params ?? req.params;
            next();
        }
        catch (err) {
            next(err); // ZodError handled by errorHandler
        }
    };
}
//# sourceMappingURL=validate.js.map