import type { User, Role } from '@prisma/client';
interface TokenPair {
    accessToken: string;
    refreshToken: string;
}
export declare function generateAccessToken(user: Pick<User, 'id' | 'email' | 'role'>): string;
export declare function generateTokenPair(user: Pick<User, 'id' | 'email' | 'role'>, meta?: {
    ipAddress?: string;
    userAgent?: string;
}): Promise<TokenPair>;
export declare function registerUser(data: {
    email: string;
    password: string;
    firstName: string;
    lastName: string;
    phone?: string;
    role?: Role;
}): Promise<{
    role: import(".prisma/client").$Enums.Role;
    id: string;
    email: string;
    firstName: string;
    lastName: string;
}>;
export declare function loginUser(email: string, password: string, meta?: {
    ipAddress?: string;
    userAgent?: string;
}): Promise<{
    requires2FA: boolean;
    tempToken: string;
    tokens?: undefined;
    user?: undefined;
} | {
    tokens: TokenPair;
    user: {
        role: import(".prisma/client").$Enums.Role;
        id: string;
        email: string;
        phone: string | null;
        googleId: string | null;
        emailVerified: boolean;
        emailVerifiedAt: Date | null;
        phoneVerified: boolean;
        firstName: string;
        lastName: string;
        avatarUrl: string | null;
        isActive: boolean;
        twoFactorEnabled: boolean;
        lastLoginAt: Date | null;
        lastLoginIp: string | null;
        failedLoginCount: number;
        lockedUntil: Date | null;
        fcmToken: string | null;
        timezone: string;
        createdAt: Date;
        updatedAt: Date;
    };
    requires2FA?: undefined;
    tempToken?: undefined;
}>;
export declare function refreshAccessToken(refreshToken: string): Promise<{
    accessToken: string;
}>;
export declare function logoutUser(userId: string, refreshToken?: string): Promise<void>;
export declare function sendEmailVerificationOTP(userId: string, email: string): Promise<void>;
export declare function verifyEmailOTP(userId: string, code: string): Promise<void>;
export declare function requestPasswordReset(email: string): Promise<void>;
export declare function resetPassword(email: string, code: string, newPassword: string): Promise<void>;
export {};
//# sourceMappingURL=authService.d.ts.map