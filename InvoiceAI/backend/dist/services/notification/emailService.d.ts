export declare function sendEmail({ to, subject, html, text, }: {
    to: string | string[];
    subject: string;
    html?: string;
    text?: string;
}): Promise<import("resend").CreateEmailResponse>;
export declare function sendInvoiceEmail(invoiceId: string): Promise<{
    success: boolean;
    invoiceId: string;
    pdfUrl: string;
}>;
//# sourceMappingURL=emailService.d.ts.map