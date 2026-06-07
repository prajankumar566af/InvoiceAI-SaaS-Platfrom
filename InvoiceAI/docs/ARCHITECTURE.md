# InvoiceAI — Production SaaS Platform Architecture

## System Overview

```
┌─────────────────────────────────────────────────────────────┐
│                     CLIENTS (Browser/Mobile)                 │
└──────────────────────────┬──────────────────────────────────┘
                           │ HTTPS
┌──────────────────────────▼──────────────────────────────────┐
│              Vercel (Next.js / React Frontend)               │
│   Auth Pages │ Admin Dashboard │ Client Portal │ Analytics   │
└──────────────────────────┬──────────────────────────────────┘
                           │ REST + WebSocket
┌──────────────────────────▼──────────────────────────────────┐
│              Nginx Reverse Proxy (SSL Termination)           │
└──────┬───────────────────┬───────────────────┬──────────────┘
       │                   │                   │
┌──────▼──────┐   ┌────────▼──────┐   ┌────────▼──────┐
│  API Server  │   │  Queue Worker │   │  Scheduler    │
│  (Express)  │   │  (BullMQ)     │   │  (node-cron)  │
└──────┬──────┘   └────────┬──────┘   └────────┬──────┘
       │                   │                   │
┌──────▼───────────────────▼───────────────────▼──────────────┐
│                     Shared Services Layer                     │
│  PostgreSQL │ Redis │ S3/Cloudinary │ OpenAI │ Notifications  │
└─────────────────────────────────────────────────────────────┘
```

## Technology Stack

### Frontend
- **Framework**: React 18 + TypeScript + Vite
- **Styling**: TailwindCSS + shadcn/ui
- **State**: Zustand + React Query (TanStack)
- **Charts**: Recharts + Framer Motion
- **Forms**: React Hook Form + Zod
- **Auth**: JWT stored in httpOnly cookies

### Backend
- **Runtime**: Node.js 20 + TypeScript
- **Framework**: Express.js
- **ORM**: Prisma (PostgreSQL)
- **Queue**: BullMQ + Redis
- **Scheduler**: node-cron
- **Auth**: JWT + Refresh tokens + bcrypt
- **Validation**: Zod

### Infrastructure
- **Database**: PostgreSQL (Neon/Supabase in prod)
- **Cache/Queue**: Redis (Upstash in prod)
- **File Storage**: AWS S3 / Cloudinary
- **Email**: Resend (primary) / SendGrid (fallback)
- **SMS/WhatsApp**: Twilio
- **Push**: Firebase Cloud Messaging
- **AI**: OpenAI GPT-4o
- **PDF**: Puppeteer + @react-pdf/renderer
- **Deployment**: Backend → Railway/Render, Frontend → Vercel

## Security Architecture

- JWT Access Tokens (15min) + Refresh Tokens (7 days, httpOnly cookie)
- Helmet.js (security headers)
- Rate limiting (express-rate-limit + Redis store)
- CSRF protection (csurf or double-submit cookie)
- Bcrypt password hashing (rounds: 12)
- Zod input validation on all endpoints
- SQL injection prevention via Prisma parameterized queries
- XSS protection via DOMPurify on frontend
- Audit logging for all sensitive operations
- Role-based access control (RBAC): SUPER_ADMIN | ADMIN | STAFF | CLIENT

## Module Index

| Module | Status | Priority |
|--------|--------|----------|
| 1. Database Schema (Prisma) | Included | Critical |
| 2. Auth System (Backend) | Included | Critical |
| 3. Auth UI (Frontend) | Included | Critical |
| 4. Invoice CRUD | Included | High |
| 5. AI Automation Engine | Included | High |
| 6. Notification System | Included | High |
| 7. Admin Dashboard | Included | High |
| 8. Queue System (BullMQ) | Included | High |
| 9. Payment Tracking | Included | Medium |
| 10. Client Management | Included | Medium |
| 11. File Storage (S3/PDF) | Included | Medium |
| 12. Docker + Deployment | Included | Medium |
