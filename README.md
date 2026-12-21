# The Grand Hanthana — Full-Stack Hotel Website, Direct Booking Engine & Two-Way iCal Platform

Modern hospitality platform for **The Grand Hanthana** (No 72/17, Dunumadalawa Road, Hanthana, Kandy, Sri Lanka), built as a zero-hardcoding monorepo combining:

- **Editorial Public Website (`apps/web`, Next.js 15 App Router):** Hanthana Mist & Tea-Canopy design system with floating frosted-glass header, sticky overlapping room cards, 5-photo bento galleries, "A Day at Hanthana" timeline, Guest Book carousel, FAQ accordions, and full Technical SEO (`sitemap.xml`, `robots.txt`, `Hotel`/`HotelRoom`/`FAQPage` JSON-LD, 301 legacy redirects).
- **4-Step Direct Booking Engine (`/book`):** Inquiry-style provisional holds (`$0 today · Book today, pay later`), continuous single-unit availability with 11:00 AM checkout → 2:00 PM check-in handover, multi-room selection, separate **Sri Lankan Resident (LKR)** and **International (USD)** pricing tiers, meal plans, optional extras, promo codes, dual Admin + User Booking.com toggles, and signed read-only guest status links (`/booking/[ref]?token=...`).
- **Two-Way Hub iCal Sync & Channel-Manager-Ready v1 API (`apps/api`, NestJS 11 + PostgreSQL 16 + Prisma):**
  - Per-unit Hub-mode `.ics` export feeds (excluding each channel's own imports to eliminate echo loops)
  - Automated + on-demand SSRF-hardened `.ics` import polling with sibling-unit conflict auto-reassignment and scoped unit safety fallback
  - Proposal Section 3.4 Channel-Manager-Ready API keys (view-once SHA-256), AES-256-GCM credential vault, room/rate ID mapping, and `/api/v1/cm/*` endpoints
- **Mobile-First Admin PWA (`/admin`):** Installable on iOS & Android (`Add to Home Screen`), 5-tab thumb navigation, slide-up approval bottom sheets with automatic SMTP email + 1-tap pre-filled WhatsApp confirmation (`wa.me`), phone camera WebP photo uploads, full CMS editing with instant on-demand Next.js cache revalidation, and explicit `SUPER_ADMIN` / `STAFF` RBAC.

---

## Quick Start (Local Development)

1. **Copy environment template:**
   ```bash
   cp .env.example .env
   ```
   Fill in strong secrets (`JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, `ENCRYPTION_KEY`, `REVALIDATE_SECRET`, `SEED_ADMIN_EMAIL`, `SEED_ADMIN_PASSWORD`, and optional `SMTP_*`). Keep `POSTGRES_PASSWORD` alphanumeric/URL-safe.

2. **Start PostgreSQL 16 via Docker:**
   ```bash
   docker compose -f docker-compose.dev.yml up -d
   ```

3. **Install dependencies, run Prisma migrations & seed verified Grand Hanthana data:**
   ```bash
   npm install
   npm --workspace @hanthana/shared run build
   npm --workspace @hanthana/api run prisma:generate
   npx --workspace @hanthana/api prisma db push
   npm --workspace @hanthana/api run prisma:seed
   ```

4. **Run NestJS API (`:4000`) and Next.js Web (`:3000`):**
   ```bash
   npm --workspace @hanthana/api run dev
   npm --workspace @hanthana/web run dev
   ```

---

## VPS Production Deployment (Docker Compose + Automatic HTTPS)

1. Point your domain DNS `A` records (`grandhanthana.com` and `www.grandhanthana.com`) to your Linux VPS IPv4 address.
2. Clone the repository on the VPS, create `.env` from `.env.example`, and set `DOMAIN=grandhanthana.com` and `PUBLIC_SITE_URL=https://grandhanthana.com`.
3. Launch the 4-container stack (`postgres`, `api`, `web`, `caddy`):
   ```bash
   docker compose up -d --build
   ```
4. Seed initial data on first boot (idempotent):
   ```bash
   docker compose exec api sh -c "cd /app/apps/api && npm run prisma:seed"
   ```
5. Verify end-to-end health:
   ```bash
   API_URL=https://grandhanthana.com/api WEB_URL=https://grandhanthana.com node scripts/smoke-e2e.mjs
   ```
6. **Schedule daily PostgreSQL backups** (`crontab -e`):
   ```cron
   0 2 * * * /bin/bash /opt/grand-hanthana/scripts/backup-postgres.sh >> /var/log/hanthana-backup.log 2>&1
   ```

---

## Connecting Booking.com / Airbnb / Expedia via Two-Way iCal

1. Open **`https://grandhanthana.com/admin/integrations`** (or install the Admin PWA on your phone via **Add to Home Screen**).
2. For each physical room unit (e.g., `DLX-101`):
   - Tap **Copy .ics Link** and paste it into Booking.com Extranet → *Rates & Availability → Sync Calendars → Add Calendar Connection* (Import).
   - Copy Booking.com's **Export Calendar `.ics` URL**, paste it into our **Connect Import Feed** form for that same unit, and tap **Sync All iCal Feeds Now**.
3. Our backend polls external feeds every 10 minutes (configurable in Admin Settings) and automatically exports local confirmed bookings, manual blocks, and (optionally) pending holds.

---

## Verification Commands

```bash
npm --workspace @hanthana/shared test
npm --workspace @hanthana/api test
npm --workspace @hanthana/web test
npm --workspace @hanthana/shared run build
npm --workspace @hanthana/api run build
npm --workspace @hanthana/web run build
```
