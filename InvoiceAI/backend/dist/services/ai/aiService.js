"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.processAIJob = processAIJob;
exports.generateReminderMessage = generateReminderMessage;
exports.analyzeClientRisk = analyzeClientRisk;
exports.generateInvoiceSummary = generateInvoiceSummary;
exports.predictPaymentDate = predictPaymentDate;
exports.chatWithAssistant = chatWithAssistant;
// src/services/ai/aiService.ts
const openai_1 = __importDefault(require("openai"));
const database_1 = require("../../config/database");
const logger_1 = require("../../config/logger");
const AppError_1 = require("../../utils/AppError");
let openaiClient = null;
function getOpenAIClient() {
    if (openaiClient)
        return openaiClient;
    const apiKey = process.env.OPENAI_API_KEY;
    if (!apiKey) {
        throw new Error('Missing OPENAI_API_KEY. Set OPENAI_API_KEY in your environment or .env file before using AI features.');
    }
    openaiClient = new openai_1.default({ apiKey });
    return openaiClient;
}
// ─── AI Job Router ────────────────────────────────────────────
async function processAIJob(jobName, data) {
    switch (jobName) {
        case 'generate-reminder-message':
            return generateReminderMessage(data.invoiceId, data.type);
        case 'analyze-client-risk':
            return analyzeClientRisk(data.clientId);
        case 'generate-invoice-summary':
            return generateInvoiceSummary(data.invoiceId);
        case 'predict-payment-date':
            return predictPaymentDate(data.invoiceId);
        default:
            logger_1.logger.warn(`Unknown AI job: ${jobName}`);
    }
}
// ─── AI Reminder Message Generator ───────────────────────────
async function generateReminderMessage(invoiceId, type) {
    const invoice = await database_1.prisma.invoice.findUnique({
        where: { id: invoiceId },
        include: { client: true },
    });
    if (!invoice)
        throw new AppError_1.AppError('Invoice not found', 404);
    const daysOverdue = Math.floor((Date.now() - invoice.dueDate.getTime()) / (1000 * 60 * 60 * 24));
    const prompts = {
        DUE_SOON: `You are a professional, friendly billing assistant.
Write a short WhatsApp/SMS reminder message for:
- Client: ${invoice.client.firstName} ${invoice.client.lastName}
- Company: ${invoice.client.companyName || 'N/A'}
- Invoice: #${invoice.invoiceNumber}
- Amount Due: ₹${Number(invoice.balanceDue).toLocaleString('en-IN')}
- Due Date: ${invoice.dueDate.toDateString()}

The invoice is due in 3 days. Keep it friendly, professional, under 100 words.
Include the invoice number and amount. Do not use markdown. Plain text only.`,
        OVERDUE: `You are a professional billing assistant.
Write a firm but polite overdue payment reminder for:
- Client: ${invoice.client.firstName} ${invoice.client.lastName}
- Invoice: #${invoice.invoiceNumber}
- Amount Overdue: ₹${Number(invoice.balanceDue).toLocaleString('en-IN')}
- Days Overdue: ${daysOverdue}

Be professional, clear about urgency, mention consequences if needed.
Under 120 words. Plain text only.`,
        FOLLOW_UP: `You are a professional billing assistant.
Write a follow-up message after 2 previous reminders went unanswered:
- Client: ${invoice.client.firstName} ${invoice.client.lastName}
- Invoice: #${invoice.invoiceNumber}
- Amount: ₹${Number(invoice.balanceDue).toLocaleString('en-IN')}
- Overdue by: ${daysOverdue} days

Escalate the tone slightly but remain professional. Mention you'll need to escalate.
Under 100 words. Plain text only.`,
    };
    const prompt = prompts[type] || prompts.DUE_SOON;
    const response = await getOpenAIClient().chat.completions.create({
        model: 'gpt-4o',
        messages: [{ role: 'user', content: prompt }],
        max_tokens: 200,
        temperature: 0.7,
    });
    const message = response.choices[0].message.content?.trim() || '';
    return message;
}
// ─── Client Risk Analyzer ─────────────────────────────────────
async function analyzeClientRisk(clientId) {
    const client = await database_1.prisma.client.findUnique({
        where: { id: clientId },
        include: {
            invoices: {
                where: { status: { in: ['PAID', 'OVERDUE', 'PARTIAL'] } },
                orderBy: { createdAt: 'desc' },
                take: 20,
                include: { payments: true },
            },
        },
    });
    if (!client)
        return;
    const invoices = client.invoices;
    if (invoices.length === 0)
        return;
    // Calculate payment behavior metrics
    const paidInvoices = invoices.filter((inv) => inv.status === 'PAID');
    const overdueInvoices = invoices.filter((inv) => inv.status === 'OVERDUE');
    const latePaymentRate = overdueInvoices.length / invoices.length;
    const avgPaymentDays = paidInvoices.length > 0
        ? paidInvoices.reduce((sum, inv) => {
            const days = inv.paidDate
                ? (inv.paidDate.getTime() - inv.dueDate.getTime()) / (1000 * 60 * 60 * 24)
                : 0;
            return sum + days;
        }, 0) / paidInvoices.length
        : 0;
    // AI risk score computation
    const prompt = `You are a financial risk analyst.
Analyze this client's payment behavior and return a JSON risk assessment.

Client Data:
- Total invoices: ${invoices.length}
- Paid on time: ${paidInvoices.filter(i => (i.paidDate?.getTime() || 0) <= i.dueDate.getTime()).length}
- Late payments: ${overdueInvoices.length}
- Late payment rate: ${(latePaymentRate * 100).toFixed(1)}%
- Average days late/early: ${avgPaymentDays.toFixed(1)}
- Total outstanding: ₹${Number(client.outstandingAmount).toLocaleString()}
- Total revenue: ₹${Number(client.totalRevenue).toLocaleString()}

Return ONLY valid JSON in this exact format:
{
  "riskScore": <0-100>,
  "riskLevel": "<LOW|MEDIUM|HIGH|CRITICAL>",
  "reasons": ["<reason1>", "<reason2>"],
  "recommendation": "<brief action recommendation>"
}`;
    const response = await getOpenAIClient().chat.completions.create({
        model: 'gpt-4o',
        messages: [{ role: 'user', content: prompt }],
        max_tokens: 300,
        temperature: 0.2,
        response_format: { type: 'json_object' },
    });
    let riskData;
    try {
        riskData = JSON.parse(response.choices[0].message.content || '{}');
    }
    catch {
        logger_1.logger.error('Failed to parse AI risk assessment JSON');
        return;
    }
    // Update client with AI analysis
    await database_1.prisma.client.update({
        where: { id: clientId },
        data: {
            riskScore: riskData.riskScore,
            riskLevel: riskData.riskLevel,
            avgPaymentDays,
            latePaymentRate,
        },
    });
    return riskData;
}
// ─── Invoice Summary Generator ────────────────────────────────
async function generateInvoiceSummary(invoiceId) {
    const invoice = await database_1.prisma.invoice.findUnique({
        where: { id: invoiceId },
        include: { lineItems: true, client: true },
    });
    if (!invoice)
        throw new AppError_1.AppError('Invoice not found', 404);
    const lineItemsText = invoice.lineItems
        .map((li) => `- ${li.description}: ${li.quantity} × ₹${li.unitPrice} = ₹${li.amount}`)
        .join('\n');
    const prompt = `Summarize this invoice in 2 sentences for a business dashboard:
Invoice #${invoice.invoiceNumber} for ${invoice.client.companyName || invoice.client.firstName}
Line items:
${lineItemsText}
Total: ₹${Number(invoice.totalAmount).toLocaleString('en-IN')}
Due: ${invoice.dueDate.toDateString()}
Status: ${invoice.status}

Keep it concise and professional. Plain text only.`;
    const response = await getOpenAIClient().chat.completions.create({
        model: 'gpt-4o',
        messages: [{ role: 'user', content: prompt }],
        max_tokens: 100,
        temperature: 0.5,
    });
    const summary = response.choices[0].message.content?.trim() || '';
    await database_1.prisma.invoice.update({ where: { id: invoiceId }, data: { aiSummary: summary } });
    return summary;
}
// ─── Payment Date Predictor ───────────────────────────────────
async function predictPaymentDate(invoiceId) {
    const invoice = await database_1.prisma.invoice.findUnique({
        where: { id: invoiceId },
        include: {
            client: {
                include: {
                    invoices: {
                        where: { status: 'PAID' },
                        orderBy: { paidDate: 'desc' },
                        take: 10,
                    },
                },
            },
        },
    });
    if (!invoice)
        throw new AppError_1.AppError('Invoice not found', 404);
    const history = invoice.client.invoices.map((inv) => ({
        amount: Number(inv.totalAmount),
        daysAfterDue: inv.paidDate
            ? Math.floor((inv.paidDate.getTime() - inv.dueDate.getTime()) / 86400000)
            : null,
    }));
    const prompt = `You are a payment prediction model.
Given payment history, predict when this invoice will be paid.

Invoice amount: ₹${Number(invoice.totalAmount).toLocaleString()}
Due date: ${invoice.dueDate.toDateString()}
Client avg payment days (relative to due): ${invoice.client.avgPaymentDays?.toFixed(1) ?? 'unknown'}
Payment history (last 10 invoices): ${JSON.stringify(history)}

Return ONLY valid JSON:
{
  "daysAfterDue": <number, can be negative if before due>,
  "confidence": <0-100>,
  "reasoning": "<one sentence>"
}`;
    const response = await getOpenAIClient().chat.completions.create({
        model: 'gpt-4o',
        messages: [{ role: 'user', content: prompt }],
        max_tokens: 150,
        temperature: 0.1,
        response_format: { type: 'json_object' },
    });
    const data = JSON.parse(response.choices[0].message.content || '{}');
    const predictedDate = new Date(invoice.dueDate);
    predictedDate.setDate(predictedDate.getDate() + (data.daysAfterDue || 0));
    return {
        predictedDate,
        confidence: data.confidence,
        reasoning: data.reasoning,
    };
}
// ─── Chatbot Assistant ────────────────────────────────────────
async function chatWithAssistant(userId, message, history = []) {
    // Fetch context for the user
    const stats = await database_1.prisma.invoice.aggregate({
        _count: true,
        _sum: { totalAmount: true, balanceDue: true },
    });
    const systemPrompt = `You are an intelligent AI assistant for InvoiceAI, a B2B invoice management platform.
You help admins understand their business data, answer billing questions, and suggest actions.

Current platform context:
- Total invoices: ${stats._count}
- Total billed: ₹${Number(stats._sum.totalAmount || 0).toLocaleString('en-IN')}
- Outstanding: ₹${Number(stats._sum.balanceDue || 0).toLocaleString('en-IN')}

Be concise, professional, and helpful. Use ₹ for currency. Don't make up data.`;
    const response = await getOpenAIClient().chat.completions.create({
        model: 'gpt-4o',
        messages: [
            { role: 'system', content: systemPrompt },
            ...history.slice(-10), // last 10 messages for context
            { role: 'user', content: message },
        ],
        max_tokens: 400,
        temperature: 0.7,
    });
    return response.choices[0].message.content?.trim() || 'Sorry, I could not process your request.';
}
//# sourceMappingURL=aiService.js.map