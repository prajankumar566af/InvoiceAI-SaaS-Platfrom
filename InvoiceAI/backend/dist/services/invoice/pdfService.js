"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.generateInvoicePDF = generateInvoicePDF;
// src/services/invoice/pdfService.ts
const puppeteer_1 = __importDefault(require("puppeteer"));
const database_1 = require("../../config/database");
const s3Service_1 = require("../storage/s3Service");
const logger_1 = require("../../config/logger");
const AppError_1 = require("../../utils/AppError");
async function generateInvoicePDF(invoiceId) {
    const invoice = await database_1.prisma.invoice.findUnique({
        where: { id: invoiceId },
        include: {
            lineItems: { orderBy: { sortOrder: 'asc' } },
            client: true,
        },
    });
    if (!invoice)
        throw new AppError_1.AppError('Invoice not found', 404);
    const html = buildInvoiceHTML(invoice);
    const browser = await puppeteer_1.default.launch({
        headless: true,
        args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage'],
    });
    let pdfBuffer;
    try {
        const page = await browser.newPage();
        await page.setContent(html, { waitUntil: 'networkidle0' });
        pdfBuffer = Buffer.from(await page.pdf({
            format: 'A4',
            printBackground: true,
            margin: { top: '20mm', right: '15mm', bottom: '20mm', left: '15mm' },
        }));
    }
    finally {
        await browser.close();
    }
    // Upload to S3
    const key = `invoices/${invoiceId}/invoice-${invoice.invoiceNumber}.pdf`;
    const pdfUrl = await (0, s3Service_1.uploadToS3)(pdfBuffer, key, 'application/pdf');
    await database_1.prisma.invoice.update({
        where: { id: invoiceId },
        data: { pdfUrl, pdfGeneratedAt: new Date() },
    });
    logger_1.logger.info(`PDF generated for invoice ${invoice.invoiceNumber}: ${pdfUrl}`);
    return pdfUrl;
}
function buildInvoiceHTML(invoice) {
    const fmt = (n) => `₹${Number(n).toLocaleString('en-IN', { minimumFractionDigits: 2 })}`;
    const lineItemsHTML = invoice.lineItems
        .map((li) => `
    <tr>
      <td>${li.description}${li.unit ? ` (${li.unit})` : ''}</td>
      <td class="right">${li.quantity}</td>
      <td class="right">${fmt(li.unitPrice)}</td>
      <td class="right">${li.taxRate ? `${li.taxRate}%` : '—'}</td>
      <td class="right">${fmt(li.amount)}</td>
    </tr>`)
        .join('');
    return `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8">
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body { font-family: 'Segoe UI', Arial, sans-serif; font-size: 13px; color: #1a1a2e; background: white; }
  .invoice-wrap { max-width: 800px; margin: 0 auto; padding: 40px; }
  
  /* Header */
  .header { display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 40px; }
  .brand { color: #1e40af; }
  .brand h1 { font-size: 28px; font-weight: 800; letter-spacing: -0.5px; }
  .brand p { color: #6b7280; font-size: 12px; margin-top: 2px; }
  .invoice-meta { text-align: right; }
  .invoice-meta .inv-number { font-size: 20px; font-weight: 700; color: #1e40af; }
  .invoice-meta .status-badge { display: inline-block; padding: 4px 12px; border-radius: 20px; font-size: 11px; font-weight: 600; text-transform: uppercase; letter-spacing: 0.5px; margin-top: 6px; }
  .status-PAID { background: #d1fae5; color: #065f46; }
  .status-SENT { background: #dbeafe; color: #1e40af; }
  .status-OVERDUE { background: #fee2e2; color: #991b1b; }
  .status-DRAFT { background: #f3f4f6; color: #4b5563; }
  
  /* Divider */
  .divider { height: 3px; background: linear-gradient(90deg, #1e40af, #3b82f6, #93c5fd); border-radius: 2px; margin: 24px 0; }
  
  /* Addresses */
  .addresses { display: flex; justify-content: space-between; margin-bottom: 32px; gap: 32px; }
  .address-block { flex: 1; }
  .address-block label { font-size: 10px; font-weight: 700; text-transform: uppercase; letter-spacing: 1px; color: #9ca3af; margin-bottom: 8px; display: block; }
  .address-block h3 { font-size: 15px; font-weight: 600; color: #111827; margin-bottom: 4px; }
  .address-block p { color: #6b7280; line-height: 1.5; font-size: 12px; }
  .dates-block { text-align: right; }
  .date-row { display: flex; justify-content: flex-end; gap: 24px; margin-bottom: 6px; }
  .date-row label { color: #9ca3af; font-size: 11px; }
  .date-row span { font-weight: 600; color: #111827; font-size: 12px; }
  
  /* Line Items */
  .items-section { margin-bottom: 32px; }
  table { width: 100%; border-collapse: collapse; }
  thead tr { background: #1e3a8a; color: white; }
  thead th { padding: 10px 14px; text-align: left; font-size: 11px; font-weight: 600; text-transform: uppercase; letter-spacing: 0.5px; }
  th.right, td.right { text-align: right; }
  tbody tr { border-bottom: 1px solid #f3f4f6; }
  tbody tr:hover { background: #f9fafb; }
  tbody td { padding: 10px 14px; color: #374151; }
  tfoot tr { background: #f9fafb; }
  tfoot td { padding: 8px 14px; font-size: 12px; }
  
  /* Totals */
  .totals { margin-left: auto; width: 280px; margin-bottom: 32px; }
  .total-row { display: flex; justify-content: space-between; padding: 6px 0; font-size: 13px; }
  .total-row.divider-row { border-top: 1px solid #e5e7eb; margin-top: 4px; padding-top: 10px; }
  .total-row.grand-total { font-size: 16px; font-weight: 700; color: #1e40af; border-top: 2px solid #1e40af; padding-top: 10px; margin-top: 4px; }
  
  /* Notes */
  .notes-section { background: #f8fafc; border-left: 4px solid #3b82f6; padding: 16px 20px; border-radius: 0 8px 8px 0; margin-bottom: 24px; }
  .notes-section label { font-size: 10px; font-weight: 700; text-transform: uppercase; letter-spacing: 1px; color: #6b7280; }
  .notes-section p { color: #374151; margin-top: 6px; line-height: 1.5; font-size: 12px; }
  
  /* Footer */
  .footer { text-align: center; color: #9ca3af; font-size: 11px; border-top: 1px solid #f3f4f6; padding-top: 20px; }
</style>
</head>
<body>
<div class="invoice-wrap">
  
  <div class="header">
    <div class="brand">
      <h1>InvoiceAI</h1>
      <p>Professional Invoice Management</p>
    </div>
    <div class="invoice-meta">
      <div class="inv-number">INV #${invoice.invoiceNumber}</div>
      <div class="status-badge status-${invoice.status}">${invoice.status}</div>
    </div>
  </div>
  
  <div class="divider"></div>
  
  <div class="addresses">
    <div class="address-block">
      <label>From</label>
      <h3>${process.env.COMPANY_NAME || 'Your Company Name'}</h3>
      <p>${process.env.COMPANY_ADDRESS || 'Your Address'}</p>
      <p>${process.env.COMPANY_EMAIL || 'email@company.com'}</p>
      ${process.env.COMPANY_GSTIN ? `<p>GSTIN: ${process.env.COMPANY_GSTIN}</p>` : ''}
    </div>
    <div class="address-block">
      <label>Bill To</label>
      <h3>${invoice.client.companyName || `${invoice.client.firstName} ${invoice.client.lastName}`}</h3>
      <p>${invoice.client.firstName} ${invoice.client.lastName}</p>
      <p>${invoice.client.email}</p>
      ${invoice.client.phone ? `<p>${invoice.client.phone}</p>` : ''}
      ${invoice.client.address ? `<p>${invoice.client.address}, ${invoice.client.city || ''}</p>` : ''}
      ${invoice.client.gstin ? `<p>GSTIN: ${invoice.client.gstin}</p>` : ''}
    </div>
    <div class="address-block dates-block">
      <label>Invoice Details</label>
      <div class="date-row"><label>Issue Date</label><span>${new Date(invoice.issueDate).toLocaleDateString('en-IN')}</span></div>
      <div class="date-row"><label>Due Date</label><span>${new Date(invoice.dueDate).toLocaleDateString('en-IN')}</span></div>
      ${invoice.title ? `<div class="date-row"><label>Reference</label><span>${invoice.title}</span></div>` : ''}
    </div>
  </div>
  
  <div class="items-section">
    <table>
      <thead>
        <tr>
          <th>Description</th>
          <th class="right">Qty</th>
          <th class="right">Unit Price</th>
          <th class="right">Tax</th>
          <th class="right">Amount</th>
        </tr>
      </thead>
      <tbody>${lineItemsHTML}</tbody>
    </table>
  </div>
  
  <div class="totals">
    <div class="total-row"><span>Subtotal</span><span>${fmt(invoice.subtotal)}</span></div>
    ${Number(invoice.discountAmount) > 0 ? `<div class="total-row"><span>Discount</span><span>− ${fmt(invoice.discountAmount)}</span></div>` : ''}
    ${Number(invoice.cgstAmount) > 0 ? `<div class="total-row"><span>CGST (${invoice.cgstRate}%)</span><span>${fmt(invoice.cgstAmount)}</span></div>` : ''}
    ${Number(invoice.sgstAmount) > 0 ? `<div class="total-row"><span>SGST (${invoice.sgstRate}%)</span><span>${fmt(invoice.sgstAmount)}</span></div>` : ''}
    ${Number(invoice.igstAmount) > 0 ? `<div class="total-row"><span>IGST (${invoice.igstRate}%)</span><span>${fmt(invoice.igstAmount)}</span></div>` : ''}
    <div class="total-row grand-total divider-row"><span>Total Due</span><span>${fmt(invoice.totalAmount)}</span></div>
    ${Number(invoice.paidAmount) > 0 ? `<div class="total-row" style="color:#065f46;font-weight:600"><span>Paid</span><span>− ${fmt(invoice.paidAmount)}</span></div>` : ''}
    ${Number(invoice.paidAmount) > 0 ? `<div class="total-row" style="font-weight:700;font-size:15px"><span>Balance Due</span><span>${fmt(invoice.balanceDue)}</span></div>` : ''}
  </div>
  
  ${invoice.notes ? `
  <div class="notes-section">
    <label>Notes</label>
    <p>${invoice.notes}</p>
  </div>` : ''}
  
  ${invoice.termsConditions ? `
  <div class="notes-section" style="border-color:#9ca3af">
    <label>Terms & Conditions</label>
    <p>${invoice.termsConditions}</p>
  </div>` : ''}
  
  <div class="footer">
    <p>Thank you for your business! · Generated by InvoiceAI · ${new Date().toLocaleDateString('en-IN')}</p>
  </div>
  
</div>
</body>
</html>`;
}
//# sourceMappingURL=pdfService.js.map