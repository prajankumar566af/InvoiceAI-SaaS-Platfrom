"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
// src/database/seed.ts
const client_1 = require("@prisma/client");
const bcryptjs_1 = __importDefault(require("bcryptjs"));
const prisma = new client_1.PrismaClient();
async function main() {
    console.log('🌱 Seeding database...');
    // Super Admin
    const admin = await prisma.user.upsert({
        where: { email: 'admin@invoiceai.com' },
        update: {},
        create: {
            email: 'admin@invoiceai.com',
            firstName: 'Super',
            lastName: 'Admin',
            passwordHash: await bcryptjs_1.default.hash('Admin@1234', 12),
            role: 'SUPER_ADMIN',
            emailVerified: true,
            emailVerifiedAt: new Date(),
        },
    });
    console.log(`✅ Super admin: ${admin.email}`);
    // Staff user
    const staff = await prisma.user.upsert({
        where: { email: 'staff@invoiceai.com' },
        update: {},
        create: {
            email: 'staff@invoiceai.com',
            firstName: 'Pooja',
            lastName: 'Rao',
            passwordHash: await bcryptjs_1.default.hash('Staff@1234', 12),
            role: 'STAFF',
            emailVerified: true,
            emailVerifiedAt: new Date(),
        },
    });
    console.log(`✅ Staff: ${staff.email}`);
    // Sample clients
    const clients = await Promise.all([
        prisma.client.upsert({
            where: { id: 'seed-client-1' },
            update: {},
            create: {
                id: 'seed-client-1',
                firstName: 'Rajiv',
                lastName: 'Kumar',
                email: 'rajiv@techbridge.com',
                phone: '+919876543210',
                whatsappNumber: '+919876543210',
                companyName: 'TechBridge Pvt Ltd',
                address: '14 Tech Park, Andheri East',
                city: 'Mumbai',
                state: 'Maharashtra',
                gstin: '27AADCT1234A1Z5',
                paymentTerms: 30,
                riskLevel: 'HIGH',
                riskScore: 72,
                managedById: admin.id,
            },
        }),
        prisma.client.upsert({
            where: { id: 'seed-client-2' },
            update: {},
            create: {
                id: 'seed-client-2',
                firstName: 'Priya',
                lastName: 'Sharma',
                email: 'priya@freelance.com',
                phone: '+919123456789',
                paymentTerms: 15,
                riskLevel: 'LOW',
                riskScore: 18,
                managedById: admin.id,
            },
        }),
        prisma.client.upsert({
            where: { id: 'seed-client-3' },
            update: {},
            create: {
                id: 'seed-client-3',
                firstName: 'Meera',
                lastName: 'Singh',
                email: 'meera@apex.co',
                companyName: 'Apex Solutions',
                paymentTerms: 30,
                riskLevel: 'MEDIUM',
                riskScore: 45,
                managedById: admin.id,
            },
        }),
    ]);
    console.log(`✅ Seeded ${clients.length} clients`);
    // Sample invoice
    await prisma.invoice.upsert({
        where: { invoiceNumber: 'INV-202501-0001' },
        update: {},
        create: {
            invoiceNumber: 'INV-202501-0001',
            clientId: 'seed-client-1',
            createdById: admin.id,
            status: 'OVERDUE',
            title: 'Website Redesign — Phase 1',
            issueDate: new Date('2025-01-01'),
            dueDate: new Date('2025-01-31'),
            subtotal: 100000,
            taxableAmount: 100000,
            cgstRate: 9,
            sgstRate: 9,
            cgstAmount: 9000,
            sgstAmount: 9000,
            totalTax: 18000,
            totalAmount: 118000,
            paidAmount: 0,
            balanceDue: 118000,
            lineItems: {
                create: [
                    { description: 'UI/UX Design', quantity: 1, unitPrice: 50000, amount: 50000, sortOrder: 0 },
                    { description: 'Frontend Development', quantity: 1, unitPrice: 50000, amount: 50000, sortOrder: 1 },
                ],
            },
        },
    });
    console.log('✅ Seeded sample invoice');
    // Default automation rules
    await prisma.automationRule.createMany({
        skipDuplicates: true,
        data: [
            {
                name: 'Auto-send invoice on creation',
                description: 'Automatically generate PDF and email invoice when created',
                trigger: 'INVOICE_CREATED',
                conditions: [],
                actions: [{ type: 'GENERATE_PDF' }, { type: 'SEND_EMAIL' }],
                isActive: true,
                priority: 10,
            },
            {
                name: 'Mark overdue & notify',
                description: 'Mark invoice overdue and send notification',
                trigger: 'INVOICE_OVERDUE',
                conditions: [],
                actions: [{ type: 'SEND_WHATSAPP' }, { type: 'SEND_EMAIL' }],
                isActive: true,
                priority: 8,
            },
            {
                name: 'Payment received confirmation',
                description: 'Send receipt when payment is recorded',
                trigger: 'PAYMENT_RECEIVED',
                conditions: [],
                actions: [{ type: 'SEND_EMAIL', template: 'payment-received' }],
                isActive: true,
                priority: 9,
            },
        ],
    });
    console.log('✅ Seeded automation rules');
    console.log('\n🎉 Seeding complete!');
    console.log('   Admin login: admin@invoiceai.com / Admin@1234');
    console.log('   Staff login: staff@invoiceai.com / Staff@1234');
}
main()
    .catch(e => { console.error('❌ Seed failed:', e); process.exit(1); })
    .finally(() => prisma.$disconnect());
//# sourceMappingURL=seed.js.map