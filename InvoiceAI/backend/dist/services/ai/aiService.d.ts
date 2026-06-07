export declare function processAIJob(jobName: string, data: Record<string, any>): Promise<string | {
    riskScore: number;
    riskLevel: "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";
    reasons: string[];
    recommendation: string;
} | {
    predictedDate: Date;
    confidence: number;
    reasoning: string;
} | undefined>;
export declare function generateReminderMessage(invoiceId: string, type: string): Promise<string>;
export declare function analyzeClientRisk(clientId: string): Promise<{
    riskScore: number;
    riskLevel: "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";
    reasons: string[];
    recommendation: string;
} | undefined>;
export declare function generateInvoiceSummary(invoiceId: string): Promise<string>;
export declare function predictPaymentDate(invoiceId: string): Promise<{
    predictedDate: Date;
    confidence: number;
    reasoning: string;
}>;
export declare function chatWithAssistant(userId: string, message: string, history?: {
    role: 'user' | 'assistant';
    content: string;
}[]): Promise<string>;
//# sourceMappingURL=aiService.d.ts.map