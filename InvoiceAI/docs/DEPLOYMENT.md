# InvoiceAI — Production Deployment Guide

## Prerequisites

- Node.js 20+
- Docker & Docker Compose
- PostgreSQL 16 (or Neon/Supabase account)
- Redis (or Upstash account)
- Domain name with DNS access
- AWS account (S3 + optionally CloudFront)
- Accounts: Resend, Twilio, OpenAI, Firebase

---

## 1. Local Development Setup

```bash
# Clone and install
git clone https://github.com/yourorg/invoiceai.git
cd invoiceai

# Backend
cd backend
cp .env.example .env        # fill in all values
npm install
npx prisma migrate dev --name init
npx prisma db seed
npm run dev                  # API on :5000

# Worker (separate terminal)
npm run worker

# Frontend
cd ../frontend
cp .env.example .env.local
npm install
npm run dev                  # Vite on :5173
```

---

## 2. Database Setup (Neon — recommended for production)

```bash
# 1. Create project at https://neon.tech
# 2. Copy connection string to DATABASE_URL
# 3. Run migrations
cd backend
DATABASE_URL="postgresql://..." npx prisma migrate deploy
DATABASE_URL="postgresql://..." npx prisma db seed
```

---

## 3. Redis Setup (Upstash — recommended for production)

```bash
# 1. Create Redis database at https://upstash.com
# 2. Copy REDIS_URL (rediss://...) to .env
```

---

## 4. AWS S3 Setup

```bash
# Create bucket
aws s3api create-bucket \
  --bucket invoiceai-files-prod \
  --region ap-south-1 \
  --create-bucket-configuration LocationConstraint=ap-south-1

# Block public access
aws s3api put-public-access-block \
  --bucket invoiceai-files-prod \
  --public-access-block-configuration "BlockPublicAcls=true,IgnorePublicAcls=true,BlockPublicPolicy=true,RestrictPublicBuckets=true"

# Create IAM user with S3 access only
# Attach policy: AmazonS3FullAccess scoped to the bucket
```

---

## 5. Backend Deployment (Railway)

```bash
# Install Railway CLI
npm install -g @railway/cli
railway login

# Create project
railway init
railway add

# Set environment variables (copy from .env)
railway variables set NODE_ENV=production
railway variables set DATABASE_URL="..."
railway variables set REDIS_URL="..."
# ... (all other vars)

# Deploy
railway up

# Custom domain
railway domain
```

---

## 6. Frontend Deployment (Vercel)

```bash
# Install Vercel CLI
npm install -g vercel
cd frontend

# Deploy
vercel --prod

# Set env var
vercel env add VITE_API_URL
# Enter: https://api.yourdomain.com

# Custom domain in Vercel dashboard
```

---

## 7. Docker Production Deployment (VPS)

```bash
# SSH into server
ssh root@your-server-ip

# Install Docker
curl -fsSL https://get.docker.com | sh

# Clone repo
git clone https://github.com/yourorg/invoiceai.git /opt/invoiceai
cd /opt/invoiceai

# Create production env files
cp backend/.env.example backend/.env.production
# ... fill all values

# Generate SSL certificates
docker-compose run --rm certbot

# Start everything
docker-compose -f docker/docker-compose.yml up -d

# View logs
docker-compose logs -f api
```

---

## 8. CI/CD Pipeline (GitHub Actions)

```yaml
# .github/workflows/deploy.yml
name: Deploy to Production

on:
  push:
    branches: [main]

jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with: { node-version: '20' }
      - run: cd backend && npm ci && npm test
      - run: cd frontend && npm ci && npm run build

  deploy-backend:
    needs: test
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: railwayapp/railway-github-action@v1
        with:
          railway-token: ${{ secrets.RAILWAY_TOKEN }}

  deploy-frontend:
    needs: test
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: amondnet/vercel-action@v20
        with:
          vercel-token: ${{ secrets.VERCEL_TOKEN }}
          vercel-org-id: ${{ secrets.VERCEL_ORG_ID }}
          vercel-project-id: ${{ secrets.VERCEL_PROJECT_ID }}
          vercel-args: '--prod'
```

---

## 9. Production Checklist

### Security
- [ ] All JWT secrets are 64+ char random strings (use `openssl rand -hex 64`)
- [ ] COOKIE_SECRET is random and different from JWT secrets
- [ ] Database user has minimal required permissions
- [ ] S3 bucket has no public access
- [ ] SSL/HTTPS enforced (no HTTP in production)
- [ ] CORS restricted to production frontend URL
- [ ] Rate limiting configured for auth endpoints
- [ ] Helmet security headers enabled
- [ ] Prisma parameterized queries (no raw SQL unless necessary)
- [ ] Input validation on all endpoints (Zod)
- [ ] Audit logging enabled
- [ ] Logs do NOT contain secrets or PII beyond what's needed

### Performance
- [ ] Database indexes on all foreign keys and frequent query fields
- [ ] Redis caching for frequently-read data
- [ ] BullMQ workers running for async jobs
- [ ] Puppeteer PDF generation is async (not blocking API)
- [ ] Prisma connection pooling configured
- [ ] Nginx gzip compression enabled
- [ ] Frontend code-split with lazy loading

### Reliability
- [ ] Health check endpoint `/health` responds correctly
- [ ] Docker containers have restart policies (`unless-stopped`)
- [ ] Database backups scheduled (daily snapshots on Neon/RDS)
- [ ] Redis persistence enabled (`appendonly yes`)
- [ ] BullMQ retry logic configured
- [ ] Graceful shutdown handles in-flight requests
- [ ] Error monitoring (add Sentry: `npm install @sentry/node`)
- [ ] Uptime monitoring (add UptimeRobot or BetterUptime)

### Notifications
- [ ] Twilio WhatsApp sandbox upgraded to production number
- [ ] Resend domain verified for email sending
- [ ] Firebase service account configured for push notifications
- [ ] Test all notification channels end-to-end

### AI & Automation
- [ ] OpenAI API key has usage limits set in OpenAI dashboard
- [ ] Cron jobs verified running (`SELECT * FROM automation_logs`)
- [ ] BullMQ dashboard accessible at `/admin/queues` (add bull-board)
- [ ] AI rate limits respected in production

### Monitoring (add these)
```bash
# Add Sentry
npm install @sentry/node
# Add Bull Board (queue dashboard)
npm install @bull-board/express
# Add health metrics
npm install express-prometheus-middleware
```

---

## 10. Useful Commands

```bash
# View running workers
docker exec invoiceai_api node -e "
  const { Queue } = require('bullmq');
  const q = new Queue('invoices', { connection: { url: process.env.REDIS_URL }});
  q.getJobCounts().then(console.log);
"

# Prisma database studio
cd backend && DATABASE_URL="..." npx prisma studio

# Run AI risk analysis manually
curl -X POST https://api.yourdomain.com/api/clients/{id}/analyze-risk \
  -H "Authorization: Bearer YOUR_TOKEN"

# Check overdue invoices
curl https://api.yourdomain.com/api/invoices?overdue=true \
  -H "Authorization: Bearer YOUR_TOKEN"

# Tail production logs
railway logs --tail
```
