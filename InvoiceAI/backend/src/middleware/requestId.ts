import { Request, Response, NextFunction } from 'express';
import { v4 as uuidv4 } from 'uuid';

export function requestId(req: Request, res: Response, next: NextFunction) {
  req.id = req.id || uuidv4();
  res.setHeader('X-Request-ID', req.id);
  next();
}

declare global {
  namespace Express {
    interface Request {
      id?: string;
    }
  }
}
