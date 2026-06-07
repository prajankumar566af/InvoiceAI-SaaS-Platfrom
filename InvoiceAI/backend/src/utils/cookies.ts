import { Response } from 'express';

const IS_PROD = process.env.NODE_ENV === 'production';

export function setRefreshCookie(res: Response, token: string) {
  res.cookie('refreshToken', token, {
  httpOnly: true,
  secure: false, // IMPORTANT for localhost
  sameSite: 'lax', // OR 'none' if needed
  path: '/api/auth',
});
}

export function clearRefreshCookie(res: Response) {
  res.clearCookie('refreshToken', { path: '/api/auth' });
}
