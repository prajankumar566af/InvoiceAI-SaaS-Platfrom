# InvoiceAI — Production SaaS Platform

> AI-powered Invoice & Business Automation Platform  
> Stack: React + TypeScript + Node.js + PostgreSQL + Redis + OpenAI + Twilio

---

## 🚀 Quick Start (Local Development)

### 1. Prerequisites
- Node.js 20+
- PostgreSQL 16
- Redis (or Docker)

### 2. Clone & install
```bash
git clone https://github.com/yourorg/invoiceai.git
cd invoiceai
```

### 3. Backend setup
```bash
cd backend
cp .env.example .env           # Fill in all values
npm install
npx prisma migrate dev --name init
npx prisma db seed             # Creates admin + sample data
npm run dev                    # API starts on :5000
```

### 4. Worker (separate terminal)
```bash
cd backend
npm run worker
```

### 5. Frontend setup
```bash
cd frontend
cp .env.example .env.local     # Set VITE_API_URL=http://localhost:5000/api
npm install
npm run dev                    # Vite starts on :5173
```

### 6. Open the app
- Frontend: http://localhost:5173
- API health: http://localhost:5000/health

**Default login:**
- Email: `admin@invoiceai.com`
- Password: `Admin@1234`

---

## 📁 Project Structure

```
InvoiceAI/
├── backend/
│   ├── src/
│   │   ├── config/            # DB, Redis, Logger
│   │   ├── database/          # Prisma seed
│   │   ├── middleware/        # Auth, Validate, Error, RequestId
│   │   ├── queues/            # BullMQ workers
│   │   ├── routes/            # Express routes
│   │   └── services/
│   │       ├── ai/            # OpenAI: chat, risk, reminders, prediction
│   │       ├── audit/         # Audit logging
│   │       ├── auth/          # JWT, OTP, refresh tokens
│   │       ├── automation/    # Smart reminders + cron scheduler
│   │       ├── invoice/       # Invoice CRUD + PDF generation
│   │       ├── notification/  # Email, SMS, WhatsApp, Push, In-App
│   │       └── storage/       # AWS S3
│   ├── .env.example
│   ├── tsconfig.json
│   ├── Dockerfile
│   ├── Dockerfile.worker
│   └── ecosystem.config.js    # PM2
├── frontend/
│   ├── src/
│   │   ├── components/        # Reusable UI components
│   │   ├── hooks/             # React Query hooks
│   │   ├── pages/             # All page components
│   │   ├── services/          # API client (Axios)
│   │   ├── store/             # Zustand state
│   │   └── utils/             # Format helpers
│   ├── tailwind.config.js
│   └── vite.config.ts
├── database/
│   └── schema.prisma
└── docker/
    ├── docker-compose.yml
    └── nginx/nginx.conf
```

---

## 🔑 Environment Variables

Copy `backend/.env.example` to `backend/.env` and fill in:

| Variable | Description |
|----------|-------------|
| `DATABASE_URL` | PostgreSQL connection string |
| `REDIS_URL` | Redis connection URL |
| `JWT_ACCESS_SECRET` | 64+ char random string |
| `JWT_REFRESH_SECRET` | 64+ char random string (different from above) |
| `RESEND_API_KEY` | Email delivery (resend.com) |
| `TWILIO_ACCOUNT_SID` | SMS + WhatsApp |
| `TWILIO_AUTH_TOKEN` | Twilio auth |
| `OPENAI_API_KEY` | GPT-4o AI features |
| `AWS_ACCESS_KEY_ID` | S3 file storage |
| `AWS_SECRET_ACCESS_KEY` | S3 secret |
| `AWS_S3_BUCKET` | S3 bucket name |

---

## 📦 Production Deployment

### Docker (recommended)
```bash
cd docker
cp ../backend/.env.example .env.production  # fill values
docker-compose up -d
```

### Manual (Railway + Vercel)
```bash
# Backend → Railway
railway login && railway init && railway up

# Frontend → Vercel
cd frontend && vercel --prod
```

---

## 🤖 AI Features

| Feature | Description |
|---------|-------------|
| Smart reminders | AI generates personalized WhatsApp/email messages |
| Risk scoring | GPT-4o analyzes payment history, scores clients 0–100 |
| Invoice summaries | Auto-generated summaries on dashboard |
| Payment prediction | Predicts likely payment date per invoice |
| AI chatbot | Admin assistant with live business context |

---

## 📱 Notification Channels

| Channel | Provider | Use case |
|---------|----------|----------|
| Email | Resend | Invoices, reminders, OTP |
| WhatsApp | Twilio | Payment reminders |
| SMS | Twilio | Backup reminders |
| Push | Firebase FCM | Mobile alerts |
| In-App | Database | Dashboard notifications |

---

## 🔒 Security

- JWT Access Token (15 min) + Refresh Token (7 days, httpOnly cookie)
- Bcrypt password hashing (rounds: 12)
- Account lockout after 5 failed login attempts
- Rate limiting: 500 req/15min global, 20 req/15min auth
- Helmet.js security headers
- Zod input validation on all endpoints
- Audit log for all data mutations
- Role-based access: SUPER_ADMIN > ADMIN > STAFF > CLIENT

---

## 📊 Tech Stack Summary

**Frontend:** React 18, TypeScript, Vite, TailwindCSS, Zustand, TanStack Query, Recharts, Framer Motion  
**Backend:** Node.js 20, Express, TypeScript, Prisma ORM  
**Database:** PostgreSQL 16  
**Cache/Queue:** Redis + BullMQ  
**AI:** OpenAI GPT-4o  
**Notifications:** Resend, Twilio, Firebase  
**Storage:** AWS S3  
**Deployment:** Docker, Nginx, PM2, Railway, Vercel
