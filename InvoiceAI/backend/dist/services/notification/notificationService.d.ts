import type { NotificationChannel } from '@prisma/client';
export interface NotificationPayload {
    notificationId?: string;
    userId?: string;
    clientId?: string;
    invoiceId?: string;
    channel: NotificationChannel;
    to: string;
    subject?: string;
    message: string;
    templateId?: string;
    templateData?: Record<string, any>;
}
export declare function sendNotification(payload: NotificationPayload): Promise<{
    success: boolean;
    providerId?: string;
    error?: string;
}>;
export declare function sendEmailNotification(payload: NotificationPayload): Promise<{
    success: boolean;
    error: string;
    providerId?: undefined;
} | {
    success: boolean;
    providerId: string | undefined;
    error?: undefined;
}>;
export declare function sendEmail(params: {
    to: string;
    subject: string;
    template: string;
    data?: Record<string, any>;
}): Promise<void>;
export declare function sendSMSNotification(payload: NotificationPayload): Promise<{
    success: boolean;
    providerId: string;
}>;
export declare function sendWhatsAppNotification(payload: NotificationPayload): Promise<{
    success: boolean;
    providerId: string;
}>;
export declare function sendPushNotification(payload: NotificationPayload): Promise<{
    success: boolean;
    providerId: string;
}>;
export declare function saveInAppNotification(payload: NotificationPayload): Promise<{
    success: boolean;
}>;
export declare function sendMultiChannelNotification(params: {
    clientId: string;
    invoiceId?: string;
    subject: string;
    message: string;
    channels: NotificationChannel[];
}): Promise<void>;
//# sourceMappingURL=notificationService.d.ts.map