"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.setRefreshCookie = setRefreshCookie;
exports.clearRefreshCookie = clearRefreshCookie;
const IS_PROD = process.env.NODE_ENV === 'production';
function setRefreshCookie(res, token) {
    res.cookie('refreshToken', token, {
        httpOnly: true,
        secure: false, // IMPORTANT for localhost
        sameSite: 'lax', // OR 'none' if needed
        path: '/api/auth',
    });
}
function clearRefreshCookie(res) {
    res.clearCookie('refreshToken', { path: '/api/auth' });
}
//# sourceMappingURL=cookies.js.map