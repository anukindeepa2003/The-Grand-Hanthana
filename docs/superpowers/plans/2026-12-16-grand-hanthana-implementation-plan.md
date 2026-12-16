# The Grand Hanthana Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build the full-stack, zero-hardcoding website, multi-unit inquiry-hold direct booking engine, two-way Hub iCal sync, Channel-Manager-Ready v1 API, and mobile-first Admin PWA for The Grand Hanthana, deployable on a Linux VPS via Docker Compose.

**Architecture:** Monorepo Modular Monolith using npm workspaces (`packages/shared`, `apps/api`, `apps/web`). Next.js 15 App Router serves both the SSR/ISR editorial public site (`(public)`) and the mobile-first Admin PWA (`(admin)`), while NestJS 11 + Prisma + PostgreSQL 16 handles transactional multi-unit room allocation, dual-tier pricing, two-way iCal sync, SMTP emails, Sharp WebP media processing, and RBAC auth behind Caddy 2 same-origin HTTPS routing.

**Tech Stack:** Node 24 / TypeScript 5, npm workspaces, Next.js 15 (App Router, Tailwind CSS 4, `Noto Serif Display` + `Manrope`), NestJS 11 (`@nestjs/schedule`, `@nestjs/throttler`, `argon2`, `sharp`, `nodemailer`, `node-ical`), PostgreSQL 16 + Prisma 6, Zod, Vitest / Jest, Caddy 2, Docker Compose.

**Spec:** [docs/superpowers/specs/2026-12-16-grand-hanthana-design.md](../../specs/2026-12-16-grand-hanthana-design.md)

## Global Constraints

- Zero hardcoded domain rules or content: room rates, exchange rates, check-in/out times (`14:00`/`11:00`), same-day cutoff (`09:00 Asia/Colombo`), hold duration (`24h`), service charge % (`10%` Resident / `0%` Intl), child rules (`0–5` free, `6–12` `50%` meal discount & extra bed), copy, photos, theme tokens, and toggles must come from PostgreSQL (`SiteSetting` / CMS tables).
- Property timezone is `Asia/Colombo` (`UTC+05:30`); all booking and iCal dates are timezone-free calendar dates (`YYYY-MM-DD` / RFC 5545 `DATE`), half-open intervals `[checkInDate, checkOutDate)`.
- Stack fixed to Next.js + NestJS + PostgreSQL 16 + Caddy 2 in Docker Compose (same-origin `/api/*` and `/uploads/*` routing so iOS Safari PWA `HttpOnly; SameSite=Lax` cookies work).
- Design system follows `atheria-day.kinma.studio` editorial grammar adapted to Hanthana Mist & Tea-Canopy tokens (`#FAF8F4`, `#FFFFFF`, `#E6ECE6`, `#1B2B22`, `#9A6F44`, `#C7A274`, `#5E6D64`, `#CFD7D1`); no fullscreen splash preloader; no `transform` on ancestors of `position: fixed` modals (use React Portals); scroll reveals must have a guaranteed visibility failsafe.
- Direct booking is `$0 today` provisional hold with immediate `SELECT ... FOR UPDATE` unit locking, automatic SMTP email + 1-click `wa.me` WhatsApp confirmation, and dual Admin + User OTA/Booking.com toggles.
- Admin Panel (`/admin`) must be genuinely mobile-first (installable PWA, `<768px` 5-tab thumb bottom bar, cards & slide-up bottom sheets, native camera/gallery photo upload, Up/Down reorder buttons, instant Next.js `revalidateTag` on save).
- Explicit RBAC: `STAFF` handles daily bookings, blocks, enquiries, media, copy, and manual iCal sync; `SUPER_ADMIN` exclusively controls pricing/rates/promos, iCal feed URLs/tokens, Channel Manager API keys/credentials, global settings/theme, staff accounts, audit logs, and hard deletes.

## Review Focus

1. **Staggered multi-unit "phantom availability"**: Unit A occupied Dec 12–14 and Unit B occupied Dec 10–12 leaves ≥1 unit free every individual night Dec 10–14, yet *no single unit* is continuously free across Dec 10–14 — calendar checkout selection and booking validation must reject Dec 10–14 (pinned in **Task 6**).
2. **Simultaneous race on the last free room unit**: Two concurrent `POST /api/bookings` requests targeting the final available unit for overlapping dates must serialize cleanly under `SELECT ... FOR UPDATE`, producing exactly one `201 Created` and one `409 Conflict` with zero double-allocation (pinned in **Task 7**).
3. **SSRF & malformed external iCal feeds**: Admin-entered `feedUrl` pointing to `http://127.0.0.1:4000`, `http://169.254.169.254`, or an `.ics` event missing `DTEND` — SSRF guard must reject private/loopback targets before any network request, and the parser must normalize missing `DTEND` to a 1-night `[DTSTART, DTSTART+1)` block (pinned in **Task 8**).
4. **Malicious or oversized media uploads from phones/web**: Uploading an SVG/HTML file renamed to `.jpg` or a `>10 MB` payload to `/api/admin/media/upload` must be rejected cleanly via magic-byte raster verification (`sharp`), stripping EXIF/GPS metadata on valid uploads without crashing the API (pinned in **Task 4**).
5. **Cross-midnight `Asia/Colombo` timezone drift**: Guest browsers in `UTC-8` or `UTC+0` requesting dates or checking same-day `09:00 Asia/Colombo` cutoff must never shift calendar dates by `±1` day in DB storage, pricing nights, or RFC 5545 `.ics` output (pinned in **Tasks 1 & 6**).

---

## File Structure Map

```text
/
├── package.json                                  # npm workspaces root + scripts
├── tsconfig.base.json                            # Shared strict TS config
├── .env.example                                  # All required env vars (no secrets committed)
├── docker-compose.yml                            # Production: postgres, api, web, caddy
├── docker-compose.dev.yml                        # Local dev: postgres only
├── docker/Caddyfile                              # Same-origin TLS proxy (/api/*, /uploads/*, /*)
├── packages/shared/
│   ├── package.json
│   └── src/
│       ├── index.ts                              # Barrel exports
│       ├── dates.ts                              # Pure YYYY-MM-DD, [start,end), Colombo cutoff helpers
│       ├── templates.ts                          # {{var}} template renderer + buildWhatsAppUrl()
│       ├── booking-com.ts                        # Pre-filled Booking.com redirect URL builder
│       ├── countries.ts                          # Curated 200+ ISO-2 countries with dial codes
│       └── schemas/                              # Zod schemas: cms.ts, booking.ts, settings.ts, rooms.ts
├── apps/api/
│   ├── Dockerfile                                # Multi-stage Node 24 Alpine + sharp + prisma
│   ├── prisma/
│   │   ├── schema.prisma                         # All 24 PostgreSQL models & enums
│   │   └── seed.ts                               # Verified Grand Hanthana initial data (idempotent)
│   └── src/
│       ├── main.ts & app.module.ts
│       ├── common/                               # PrismaService, crypto (AES-256-GCM), SSRF guard, RBAC decorators/guards, AuditLogService, RevalidateService
│       └── modules/
│           ├── auth/                             # Login, refresh rotation, logout, me, JWT strategy
│           ├── users/                            # SUPER_ADMIN staff management + audit log read
│           ├── media/                            # Sharp WebP upload (main/medium/thumb), EXIF strip
│           ├── cms/                              # SiteSetting, CmsPage/Section, Experience, Attraction, Gallery, Testimonial, Faq
│           ├── enquiries/                        # Public contact submit + admin inbox
│           ├── rooms/                            # RoomCategory, RoomUnit, RateOverride, MealPlan, ExtraService, PromoCode
│           ├── availability/                     # Continuous single-unit interval & calendar handover math
│           ├── pricing/                          # Dual-tier (LKR/USD) quote engine + child/meal delta math
│           ├── notifications/                    # Nodemailer SMTP + template dispatch + wa.me builder
│           ├── bookings/                         # Transactional FOR UPDATE holds, anti-abuse, cron expiry, guest status, admin mutations, manual blocks
│           ├── ical/                             # Hub-mode .ics export, periodic/manual import, conflict resolver, scoped unit fallback
│           ├── integrations/                     # Section 3.4 ApiKey, Encrypted Credentials, Room Mapping, Test Connection, /api/v1/cm/*
│           └── reports/                          # Overview KPIs, occupancy %, dual-currency revenue & CSV export
└── apps/web/
    ├── Dockerfile                                # Multi-stage Next.js standalone build
    ├── next.config.ts                            # standalone output, 301 redirects (/policies, /rooms), image config
    └── src/
        ├── middleware.ts                         # Protects /admin/** (except /admin/login)
        ├── lib/                                  # api.ts (SSR/client fetch), currency-context.tsx, theme.ts, seo.ts
        ├── components/
        │   ├── ui/                               # PortalModal, Reveal (failsafe), GlassHeader, DarkFooter, ScrollTopRing
        │   ├── public/                           # HeroQuickBar, RoomsStack, BentoGallery, DayTimeline, GuestBook, FaqAccordion, OtaToggle, ContactForm
        │   ├── booking/                          # BookingWizard (Steps 1-4), DualMonthCalendar, StickySummary, MobileBottomBar, FallbackBookingCard
        │   └── admin/                            # AdminShell (Phone 5-tab + Desktop Sidebar), BookingBottomSheet, UnitTimelineCalendar, MediaUploader, CmsAccordionEditor
        └── app/
            ├── api/revalidate/route.ts           # Secret-protected on-demand revalidateTag()
            ├── sitemap.ts & robots.ts            # Dynamic SEO crawl files
            ├── (public)/                         # /, /about, /accommodation, /accommodation/[slug], /experiences, /experiences/[slug], /gallery, /contact, /book, /booking/[ref], /privacy-policy, /terms-and-conditions
            └── (admin)/admin/                    # manifest.webmanifest, login, dashboard, bookings, calendar, website, rooms, pricing, media, enquiries, guests, reports, integrations, settings, staff
```

---

### Task 1: Monorepo Workspace, Shared Domain Helpers (`packages/shared`) & Docker Compose Foundation

**Files:**
- Create: `package.json`, `tsconfig.base.json`, `.gitignore`, `.env.example`
- Create: `docker/Caddyfile`, `docker-compose.yml`, `docker-compose.dev.yml`
- Create: `packages/shared/package.json`, `packages/shared/tsconfig.json`, `packages/shared/vitest.config.ts`
- Create: `packages/shared/src/dates.ts`, `packages/shared/src/templates.ts`, `packages/shared/src/booking-com.ts`, `packages/shared/src/countries.ts`
- Create: `packages/shared/src/schemas/settings.ts`, `packages/shared/src/schemas/cms.ts`, `packages/shared/src/schemas/rooms.ts`, `packages/shared/src/schemas/booking.ts`, `packages/shared/src/index.ts`
- Test: `packages/shared/src/__tests__/dates.spec.ts`, `packages/shared/src/__tests__/templates.spec.ts`, `packages/shared/src/__tests__/schemas.spec.ts`

**Interfaces:**
- Consumes: None (foundation task).
- Produces:
  - `@hanthana/shared`:
    - `eachNight(checkIn: string, checkOut: string): string[]`
    - `addDays(isoDate: string, days: number): string`
    - `diffNights(checkIn: string, checkOut: string): number`
    - `rangesOverlap(startA: string, endA: string, startB: string, endB: string): boolean` (half-open `[start, end)`)
    - `getTodayInTimezone(tz: string, now?: Date): { date: string; hour: number }`
    - `isSameDayBookable(checkIn: string, cutoffHour: number, tz: string, now?: Date): boolean`
    - `renderTemplate(template: string, vars: Record<string, string | number>): string`
    - `buildWhatsAppUrl(phoneDigits: string, message: string): string`
    - `buildBookingComUrl(baseUrl: string, params: { checkIn?: string; checkOut?: string; adults?: number; children?: number; rooms?: number }): string`
    - `COUNTRIES: ReadonlyArray<{ code: string; name: string; dialCode: string; frequent?: boolean }>`
    - Zod schemas & inferred types: `ThemeTokensSchema`, `CmsSectionSchemas`, `QuoteRequestSchema`, `CreateBookingSchema`, `CreateEnquirySchema`, `RoomCategoryInputSchema`, `SiteSettingUpdateSchema`.

- [ ] **Step 1: Initialize git repo and workspace scaffolding**
  Run `git init` (if not already a git repo), create root `package.json` (`workspaces: ["packages/*", "apps/*"]`), `tsconfig.base.json`, `.gitignore`, `.env.example` (including `DATABASE_URL`, `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, `ENCRYPTION_KEY`, `REVALIDATE_SECRET`, `SMTP_HOST/PORT/USER/PASS/FROM`, `SEED_ADMIN_EMAIL`, `SEED_ADMIN_PASSWORD`, `PUBLIC_SITE_URL`, `DOMAIN`), and `packages/shared/package.json` with `zod`, `vitest`, `typescript`.
- [ ] **Step 2: Write failing tests for date math, Colombo timezone cutoff, templates & Booking.com URL builder**
  In `packages/shared/src/__tests__/dates.spec.ts` & `templates.spec.ts`, assert:
  - `rangesOverlap('2026-12-18', '2026-12-20', '2026-12-20', '2026-12-22') === false` (checkout-day handover)
  - `rangesOverlap('2026-12-18', '2026-12-21', '2026-12-20', '2026-12-22') === true`
  - `eachNight('2026-12-30', '2027-01-02')` equals `['2026-12-30', '2026-12-31', '2027-01-01']` (year boundary, zero UTC drift)
  - `isSameDayBookable('2026-12-16', 9, 'Asia/Colombo', new Date('2026-12-16T03:29:00Z')) === true` (`08:59` Colombo) and `new Date('2026-12-16T03:30:00Z') === false` (`09:00` Colombo — Review Focus #5!)
  - `renderTemplate('Ref {{bookingRef}} - {{guestName}}', { bookingRef: 'GH-2026-0001', guestName: 'Amal' })` replaces tokens and strips unknown tokens safely
  - `buildWhatsAppUrl('+94 71 023 2344', 'Hello')` produces `'https://wa.me/94710232344?text=Hello'`
  - `buildBookingComUrl('https://www.booking.com/hotel/lk/the-grand-hanthana.html', { checkIn: '2026-12-20', checkOut: '2026-12-22', adults: 2, children: 1, rooms: 1 })` appends `checkin`, `checkout`, `group_adults`, `group_children`, `no_rooms`.
- [ ] **Step 3: Run tests to verify they fail**
  Run: `npm --workspace @hanthana/shared test`
  Expected: FAIL (missing source modules).
- [ ] **Step 4: Implement `dates.ts`, `templates.ts`, `booking-com.ts`, `countries.ts`, Zod schemas & Docker Compose / Caddyfile**
  - Implement pure UTC-calendar-safe `dates.ts` using `Intl.DateTimeFormat('en-CA', { timeZone })` for `getTodayInTimezone` and integer `Date.UTC(y, m-1, d)` arithmetic (never local system timezone).
  - Implement all Zod schemas in `packages/shared/src/schemas/*` matching every field in Spec Section 7.
  - Author `docker/Caddyfile` (reverse proxy `/api/*` → `api:4000`, `/uploads/*` → `file_server /srv/uploads`, `/*` → `web:3000`, `www.` → apex 301), `docker-compose.yml` (4 containers + `pg_data`, `media_data`, `caddy_data` volumes + healthchecks), and `docker-compose.dev.yml` (PostgreSQL 16 on port `5432`).
- [ ] **Step 5: Run tests and TypeScript check to verify pass**
  Run: `npm --workspace @hanthana/shared test` and `npm --workspace @hanthana/shared run typecheck`
  Expected: All unit tests PASS, 0 TS errors.
- [ ] **Step 6: Commit**
  ```bash
  git add .
  git commit -m "chore: scaffold monorepo, shared domain contracts, and Docker VPS topology"
  ```

---

### Task 2: NestJS Core, Prisma Schema (PostgreSQL 16) & Verified Seed Data

**Files:**
- Create: `apps/api/package.json`, `apps/api/tsconfig.json`, `apps/api/nest-cli.json`, `apps/api/Dockerfile`, `apps/api/vitest.config.ts`
- Create: `apps/api/prisma/schema.prisma`, `apps/api/prisma/seed.ts`
- Create: `apps/api/src/main.ts`, `apps/api/src/app.module.ts`, `apps/api/src/common/prisma/prisma.service.ts`, `apps/api/src/common/prisma/prisma.module.ts`, `apps/api/src/common/crypto/encryption.service.ts`, `apps/api/src/modules/health/health.controller.ts`
- Test: `apps/api/src/common/crypto/encryption.service.spec.ts`, `apps/api/prisma/seed.spec.ts`

**Interfaces:**
- Consumes: `@hanthana/shared` (`ThemeTokensSchema`, default constants).
- Produces:
  - Complete Prisma Client generated from all 24 models in Spec Section 7 (`User`, `RefreshToken`, `AuditLog`, `SiteSetting`, `CmsPage`, `CmsSection`, `Experience`, `Attraction`, `GalleryItem`, `Testimonial`, `FaqItem`, `MediaAsset`, `RoomCategory`, `RoomUnit`, `IcalExportFeed`, `RateOverride`, `MealPlan`, `ExtraService`, `PromoCode`, `Guest`, `Booking`, `BookingRoomAllocation`, `BookingExtra`, `RoomBlock`, `IcalImportFeed`, `IcalSyncLog`, `ApiKey`, `ChannelManagerCredential`, `ChannelRoomMapping`, `ChannelConnectionLog`, `Enquiry`).
  - `PrismaService` (extends `PrismaClient` with clean shutdown hook).
  - `EncryptionService`: `encrypt(plain: string): string`, `decrypt(cipher: string): string`, `maskSecret(plain: string): string` (AES-256-GCM using `ENCRYPTION_KEY`).
  - `GET /api/health` returning `{ status: 'ok', db: 'connected', timestamp }`.

- [ ] **Step 1: Scaffold `apps/api` NestJS 11 project & Prisma schema**
  Author `apps/api/prisma/schema.prisma` matching every model, `@db.Date` calendar column, decimal precision (`@db.Decimal(12, 2)`), enum, relation, and index from Spec Section 7 (including `IcalExportFeed`, `Booking.linkedRoomBlockId`, `Booking.hasSyncConflict`, `Booking.guestStatusToken`, `Booking.manualPriceOverrideAmount`, `RoomUnit.directBookingPaused`).
- [ ] **Step 2: Write failing tests for `EncryptionService` and seed builder logic**
  Test AES-256-GCM round-trip, tamper detection (modified auth tag throws), `maskSecret` never leaks more than last 4 chars, and seed data factory produces all 6 Room Categories, 6 Room Units, 6 default `IcalExportFeed`s, 4 Meal Plans (`RO`, `BB`, `HB`, `FB`), 4 Extra Services, 5 Experiences, 8 Attractions, 3 Testimonials, FAQs, Legal pages, and Hanthana Mist & Tea-Canopy `SiteSetting`.
- [ ] **Step 3: Run tests to verify failure**
  Run: `npm --workspace @hanthana/api test`
  Expected: FAIL (missing `EncryptionService` / seed module).
- [ ] **Step 4: Implement `PrismaService`, `EncryptionService`, `HealthController`, `seed.ts` & `apps/api/Dockerfile`**
  - `seed.ts` must be 100% idempotent (`upsert` by unique slug/code/key) and read `SEED_ADMIN_EMAIL` / `SEED_ADMIN_PASSWORD` from env (hashing with `argon2`).
  - Run `npx prisma validate` and `npx prisma generate`.
- [ ] **Step 5: Run tests & Prisma validation to verify pass**
  Run: `npm --workspace @hanthana/api run prisma:validate`, `npm --workspace @hanthana/api test`
  Expected: Schema valid, Prisma client generated, unit tests PASS.
- [ ] **Step 6: Commit**
  ```bash
  git add apps/api
  git commit -m "feat(api): add NestJS core, complete Prisma schema, AES encryption, and verified seed"
  ```

---

### Task 3: Authentication, Argon2id, Rotating JWT Cookies, RBAC Guards & Audit Logging

**Files:**
- Create: `apps/api/src/common/audit/audit-log.service.ts`, `apps/api/src/common/audit/audit-log.module.ts`
- Create: `apps/api/src/common/auth/roles.decorator.ts`, `apps/api/src/common/auth/roles.guard.ts`, `apps/api/src/common/auth/jwt-auth.guard.ts`, `apps/api/src/common/auth/current-user.decorator.ts`
- Create: `apps/api/src/modules/auth/auth.service.ts`, `apps/api/src/modules/auth/auth.controller.ts`, `apps/api/src/modules/auth/auth.module.ts`
- Create: `apps/api/src/modules/users/users.service.ts`, `apps/api/src/modules/users/users.controller.ts`, `apps/api/src/modules/users/users.module.ts`
- Test: `apps/api/src/modules/auth/auth.service.spec.ts`, `apps/api/src/common/auth/roles.guard.spec.ts`

**Interfaces:**
- Consumes: `PrismaService`, `argon2`, `@nestjs/jwt`.
- Produces:
  - `@UseGuards(JwtAuthGuard, RolesGuard)` + `@Roles('SUPER_ADMIN')` / `@Roles('SUPER_ADMIN', 'STAFF')` + `@CurrentUser()`.
  - `AuditLogService.record(params: { userId?: string; action: string; entityType: string; entityId: string; before?: unknown; after?: unknown; ipAddress?: string }): Promise<void>`.
  - Auth endpoints: `POST /api/auth/login` (sets `HttpOnly; SameSite=Lax; Path=/` cookies `gh_access` 15m + `gh_refresh` 7d), `POST /api/auth/refresh` (rotates token & revokes old hash), `POST /api/auth/logout`, `GET /api/auth/me`.
  - Users endpoints (`SUPER_ADMIN` only): `GET /api/admin/users`, `POST /api/admin/users`, `PATCH /api/admin/users/:id`, `DELETE /api/admin/users/:id` (prevents deleting last active `SUPER_ADMIN`), `GET /api/admin/audit-logs`.

- [ ] **Step 1: Write failing tests for Auth rotation, invalid password, and RBAC `RolesGuard`**
  Assert: valid login returns user & creates hashed `RefreshToken`; refreshing revokes old token and issues a new one; reusing a revoked refresh token fails with `401 Unauthorized`; `RolesGuard` allows `SUPER_ADMIN` everywhere, allows `STAFF` on `@Roles('SUPER_ADMIN', 'STAFF')`, and rejects `STAFF` with `403` on `@Roles('SUPER_ADMIN')`.
- [ ] **Step 2: Run tests to verify failure**
  Run: `npm --workspace @hanthana/api test -- auth`
  Expected: FAIL.
- [ ] **Step 3: Implement `AuditLogService`, `JwtAuthGuard`, `RolesGuard`, `AuthModule`, and `UsersModule`**
  Configure `cookie-parser` in `main.ts`; set `Secure` cookie flag automatically when `NODE_ENV === 'production'`.
- [ ] **Step 4: Run tests to verify pass**
  Run: `npm --workspace @hanthana/api test -- auth`
  Expected: PASS.
- [ ] **Step 5: Commit**
  ```bash
  git add apps/api/src/common/audit apps/api/src/common/auth apps/api/src/modules/auth apps/api/src/modules/users apps/api/src/app.module.ts apps/api/src/main.ts
  git commit -m "feat(api): add JWT cookie auth with rotation, RBAC guards, staff users, and audit logs"
  ```

---

### Task 4: Media Pipeline (Sharp WebP), Full CMS API, Site Settings, Enquiries & Revalidation

**Files:**
- Create: `apps/api/src/common/revalidate/revalidate.service.ts`, `apps/api/src/common/revalidate/revalidate.module.ts`
- Create: `apps/api/src/modules/media/media.service.ts`, `apps/api/src/modules/media/media.controller.ts`, `apps/api/src/modules/media/media.module.ts`
- Create: `apps/api/src/modules/cms/cms.service.ts`, `apps/api/src/modules/cms/cms.controller.ts`, `apps/api/src/modules/cms/cms.module.ts`
- Create: `apps/api/src/modules/enquiries/enquiries.service.ts`, `apps/api/src/modules/enquiries/enquiries.controller.ts`, `apps/api/src/modules/enquiries/enquiries.module.ts`
- Test: `apps/api/src/modules/media/media.service.spec.ts`, `apps/api/src/modules/cms/cms.service.spec.ts`

**Interfaces:**
- Consumes: `PrismaService`, `AuditLogService`, `EncryptionService`, `JwtAuthGuard`, `RolesGuard`, `@hanthana/shared` (`CmsSectionSchemas`, `SiteSettingUpdateSchema`, `CreateEnquirySchema`).
- Produces:
  - `RevalidateService.revalidateTags(tags: string[]): Promise<void>` (POSTs `{ secret, tags }` to `${INTERNAL_WEB_URL}/api/revalidate` with 3s timeout, logs warning without failing mutations if web is unreachable).
  - Media endpoints: `POST /api/admin/media/upload` (`STAFF | SUPER_ADMIN`, multipart max 10 MB, Sharp verifies raster image magic bytes, strips EXIF/GPS, writes main `1920w` + `1200w` medium + `480w` thumb `.webp` files to `UPLOAD_DIR`), `GET /api/admin/media`, `PATCH /api/admin/media/:id` (altText), `DELETE /api/admin/media/:id` (`SUPER_ADMIN`).
  - Public CMS endpoints: `GET /api/cms/bootstrap` (public `SiteSetting` minus secrets + nav summary + theme tokens), `GET /api/cms/pages/:slug`, `GET /api/cms/experiences`, `GET /api/cms/experiences/:slug`, `GET /api/cms/attractions`, `GET /api/cms/gallery`, `GET /api/cms/testimonials`, `GET /api/cms/faqs`.
  - Admin CMS endpoints: `PATCH /api/admin/settings` (`SUPER_ADMIN`, validates & encrypts `turnstileSecret`), `PATCH /api/admin/pages/:slug` & `PUT /api/admin/pages/:slug/sections/:sectionKey` (`STAFF | SUPER_ADMIN`, Zod-validated per sectionKey), CRUD for Experiences, Attractions, GalleryItems (including reorder endpoint), Testimonials, FaqItems — every write calls `revalidateTags(...)`.
  - Enquiries: Public `POST /api/enquiries` (honeypot + throttled), Admin `GET /api/admin/enquiries`, `PATCH /api/admin/enquiries/:id`.

- [ ] **Step 1: Write failing tests for `MediaService` (including Review Focus #4!) and `CmsService`**
  Assert:
  - Uploading a real PNG/JPEG buffer creates `main`, `medium`, and `thumb` `.webp` files with dimensions recorded and EXIF stripped.
  - Uploading an SVG `<svg><script>...</script></svg>` renamed to `evil.jpg` throws `BadRequestException` (`400`) and writes zero files to disk (**Review Focus #4**).
  - Uploading a buffer `> 10 * 1024 * 1024` throws `PayloadTooLargeException` (`413`) (**Review Focus #4**).
  - `CmsService.updateSection` rejects invalid section JSON via Zod and triggers `RevalidateService.revalidateTags(['cms', 'page:home'])` on valid save.
- [ ] **Step 2: Run tests to verify failure**
  Run: `npm --workspace @hanthana/api test -- media cms`
  Expected: FAIL.
- [ ] **Step 3: Implement `RevalidateService`, `MediaModule`, `CmsModule`, and `EnquiriesModule`**
  Ensure `GET /api/cms/bootstrap` explicitly strips `turnstileSecretEncrypted` and any internal secrets.
- [ ] **Step 4: Run tests to verify pass**
  Run: `npm --workspace @hanthana/api test -- media cms`
  Expected: PASS.
- [ ] **Step 5: Commit**
  ```bash
  git add apps/api/src/common/revalidate apps/api/src/modules/media apps/api/src/modules/cms apps/api/src/modules/enquiries apps/api/src/app.module.ts
  git commit -m "feat(api): add Sharp WebP media pipeline, full CMS/settings API, enquiries, and revalidation"
  ```

---

### Task 5: Rooms, Multi-Unit Inventory, Rate Overrides, Meal Plans, Extras & Promo Codes

**Files:**
- Create: `apps/api/src/modules/rooms/rooms.service.ts`, `apps/api/src/modules/rooms/rooms.controller.ts`, `apps/api/src/modules/rooms/pricing-config.controller.ts`, `apps/api/src/modules/rooms/rooms.module.ts`
- Test: `apps/api/src/modules/rooms/rooms.service.spec.ts`

**Interfaces:**
- Consumes: `PrismaService`, `AuditLogService`, `RevalidateService`, `JwtAuthGuard`, `RolesGuard`.
- Produces:
  - Public endpoints: `GET /api/rooms` (published categories with active unit count & media), `GET /api/rooms/:slug`, `GET /api/pricing-config` (active `MealPlan`s & `ExtraService`s).
  - Admin Room Category & Unit endpoints:
    - `GET /api/admin/rooms`, `POST /api/admin/rooms` (`SUPER_ADMIN`), `PATCH /api/admin/rooms/:id/content` (`STAFF | SUPER_ADMIN` — description, amenities, photos, sortOrder), `PATCH /api/admin/rooms/:id/rates` (`SUPER_ADMIN` — rates, capacities, default meal plans, Booking.com URL, `otaToggleEnabled`), `DELETE /api/admin/rooms/:id` (`SUPER_ADMIN`).
    - `POST /api/admin/rooms/:categoryId/units` (`SUPER_ADMIN` — auto-creates default `IcalExportFeed` with cryptographically random 32-byte hex `exportToken`), `PATCH /api/admin/units/:id`, `DELETE /api/admin/units/:id` (`SUPER_ADMIN`).
  - Admin Pricing Rules endpoints (`SUPER_ADMIN` only): CRUD for `/api/admin/rate-overrides`, `/api/admin/meal-plans`, `/api/admin/extras`, `/api/admin/promo-codes`.

- [ ] **Step 1: Write failing tests for `RoomsService`**
  Assert: creating a `RoomUnit` automatically creates a linked `IcalExportFeed` with a 64-char hex `exportToken`; updating room content calls `revalidateTags(['rooms'])`; `STAFF` role is blocked from rate-override/promo-code endpoints (tested at controller metadata/guard level).
- [ ] **Step 2: Run tests to verify failure**
  Run: `npm --workspace @hanthana/api test -- rooms`
  Expected: FAIL.
- [ ] **Step 3: Implement `RoomsModule` (`rooms.service.ts`, `rooms.controller.ts`, `pricing-config.controller.ts`)**
  Wire `RevalidateService` on every category/unit/meal/extra mutation and `AuditLogService` on rate/unit/promo edits.
- [ ] **Step 4: Run tests to verify pass**
  Run: `npm --workspace @hanthana/api test -- rooms`
  Expected: PASS.
- [ ] **Step 5: Commit**
  ```bash
  git add apps/api/src/modules/rooms apps/api/src/app.module.ts
  git commit -m "feat(api): add multi-unit rooms, rate overrides, meal plans, extras, and promo codes"
  ```

---

### Task 6: Continuous Single-Unit Availability Engine & Server-Side Dual-Tier Pricing Engine

**Files:**
- Create: `apps/api/src/modules/availability/availability.service.ts`, `apps/api/src/modules/availability/availability.controller.ts`, `apps/api/src/modules/availability/availability.module.ts`
- Create: `apps/api/src/modules/pricing/pricing.service.ts`, `apps/api/src/modules/pricing/pricing.controller.ts`, `apps/api/src/modules/pricing/pricing.module.ts`
- Test: `apps/api/src/modules/availability/availability.service.spec.ts`, `apps/api/src/modules/pricing/pricing.service.spec.ts`

**Interfaces:**
- Consumes: `PrismaService`, `@hanthana/shared` (`eachNight`, `rangesOverlap`, `isSameDayBookable`, `QuoteRequestSchema`).
- Produces:
  - `AvailabilityService`:
    - `getOccupiedIntervalsByUnit(unitIds: string[], from: string, to: string, now?: Date): Promise<Map<string, Array<{ start: string; end: string; source: string }>>>` (excludes `RoomBlock` already linked to an active `Booking.linkedRoomBlockId`, excludes expired `PENDING` holds).
    - `findContinuouslyFreeUnits(categoryId: string, checkIn: string, checkOut: string, tx?: Prisma.TransactionClient): Promise<RoomUnit[]>` (Tetris-pack sorted by tightest adjacent gap!).
    - `getCalendarAvailability(params: { from: string; to: string; categoryId?: string }): Promise<CalendarAvailabilityResponse>` (returns per-day status, `occupiedUnits`/`totalActiveUnits`, AND per-unit occupied intervals so Step 1 calendar computes continuous single-unit checkout handover accurately!).
  - `PricingService`:
    - `calculateQuote(input: QuoteRequest): Promise<BookingQuote>` (authoritative server-side quote supporting Resident LKR vs International USD, priority `RateOverride`, infant `0..freeChildMaxAge` free, child `6..childMealDiscountMaxAge` extra bed & meal discount, `max(0, selected - included)` mixed-category meal delta, promo code validation, service charge %, optional extras with `isReturnTrip`, dual-currency totals).
  - Public endpoints: `GET /api/availability/calendar`, `GET /api/availability/units`, `POST /api/bookings/quote`.

- [ ] **Step 1: Write failing tests covering Review Focus #1, #5 & all Dual-Tier Pricing math**
  - In `availability.service.spec.ts`:
    - **Staggered multi-unit phantom availability (Review Focus #1):** Unit A booked `2026-12-12..2026-12-14`, Unit B booked `2026-12-10..2026-12-12` → `findContinuouslyFreeUnits(cat, '2026-12-10', '2026-12-14')` returns `[]` (empty!), while `'2026-12-10'..'2026-12-12'` returns `[Unit A]` and `'2026-12-12'..'2026-12-14'` returns `[Unit B]`.
    - **Turnover handover:** Unit A booked `2026-12-18..2026-12-20` → `'2026-12-20'..'2026-12-22'` returns `[Unit A]`.
    - **Expired hold ignored:** `PENDING` booking with `holdExpiresAt < now` does NOT block the unit.
    - **Promoted block deduplication:** `RoomBlock` linked via `Booking.linkedRoomBlockId` is not double-counted.
  - In `pricing.service.spec.ts`:
    - **Resident (LK) quote:** 2 adults + 1 child (age 8) + 1 infant (age 3), 3 nights, `HB` meal plan, `10%` service charge, 1 return airport transfer (`applyServiceCharge=false`) → verifies exact LKR & USD totals, infant free, child 50% meal discount, service charge excludes transport.
    - **International (GB) quote with mixed categories:** Category A includes `BB` (`$10`), Category B is `RO` (`$0`), guest picks `HB` (`$22`) → Category A pays `$12/adult/night` delta, Category B pays `$22/adult/night`.
    - **Rate override priority:** Overlapping overrides on Dec 24 pick highest `priority`.
    - **Promo code validation:** Expired or `usedCount >= maxUses` throws `BadRequestException`.
- [ ] **Step 2: Run tests to verify failure**
  Run: `npm --workspace @hanthana/api test -- availability pricing`
  Expected: FAIL.
- [ ] **Step 3: Implement `AvailabilityModule` and `PricingModule`**
  Implement exact algorithms from Spec Sections 8.1 and 8.4 (using `Decimal` arithmetic / integer minor units to prevent floating-point rounding bugs).
- [ ] **Step 4: Run tests to verify pass**
  Run: `npm --workspace @hanthana/api test -- availability pricing`
  Expected: PASS.
- [ ] **Step 5: Commit**
  ```bash
  git add apps/api/src/modules/availability apps/api/src/modules/pricing apps/api/src/app.module.ts
  git commit -m "feat(api): add continuous single-unit availability and dual-tier pricing engines"
  ```

---

### Task 7: Concurrency-Safe Bookings, Anti-Abuse, Hold Expiry Cron, Notifications & Guest Lookup

**Files:**
- Create: `apps/api/src/modules/notifications/notifications.service.ts`, `apps/api/src/modules/notifications/notifications.module.ts`
- Create: `apps/api/src/modules/bookings/bookings.service.ts`, `apps/api/src/modules/bookings/hold-expiry.service.ts`, `apps/api/src/modules/bookings/bookings.controller.ts`, `apps/api/src/modules/bookings/admin-bookings.controller.ts`, `apps/api/src/modules/bookings/bookings.module.ts`
- Test: `apps/api/src/modules/bookings/bookings.service.spec.ts`, `apps/api/src/modules/bookings/hold-expiry.service.spec.ts`, `apps/api/src/modules/bookings/bookings.concurrency.spec.ts`

**Interfaces:**
- Consumes: `PrismaService`, `AvailabilityService`, `PricingService`, `AuditLogService`, `EncryptionService`, `@hanthana/shared` (`renderTemplate`, `buildWhatsAppUrl`, `CreateBookingSchema`).
- Produces:
  - `NotificationsService`:
    - `sendBookingEmail(type: 'RECEIVED_GUEST' | 'RECEIVED_STAFF' | 'APPROVED' | 'DECLINED' | 'EXPIRED' | 'CONFLICT_ALERT' | 'FALLBACK_ALERT', context: Record<string, unknown>): Promise<{ sent: boolean; error?: string }>`
    - `buildBookingWhatsAppLink(booking, templateKey: 'confirm' | 'decline' | 'guestInquiry'): Promise<string>`
  - Public endpoints:
    - `POST /api/bookings` (anti-abuse: honeypot + min-fill-time + IP throttle `5/hr` + `maxActivePendingPerGuest` cap + optional Turnstile + `503` when `directBookingEnabled = false` + `SELECT ... FOR UPDATE` ordered by `RoomUnit.id` + Tetris-pack unit assignment).
    - `GET /api/bookings/status/:bookingRef?token=...` (timing-safe `guestStatusToken` check; returns read-only status, hold countdown, itemized summary, hotel WhatsApp link).
  - Admin endpoints (`STAFF | SUPER_ADMIN`):
    - `GET /api/admin/bookings`, `GET /api/admin/bookings/:id`, `POST /api/admin/bookings/manual` (walk-in/phone booking with optional negotiated price override + reason), `POST /api/admin/bookings/:id/approve` (returns `{ booking, emailResult, whatsappConfirmUrl }`), `POST /api/admin/bookings/:id/decline` (returns `{ booking, emailResult, whatsappDeclineUrl }`), `POST /api/admin/bookings/:id/cancel`, `PATCH /api/admin/bookings/:id` (transactional edit/reassign/re-approve expired if unit free), `POST /api/admin/blocks` & `DELETE /api/admin/blocks/:id` (manual blocks), `POST /api/admin/blocks/:id/promote` (promotes imported OTA `RoomBlock` into a linked `Booking`), `GET /api/admin/guests`, `GET /api/admin/guests/:id`.
  - Cron: `HoldExpiryService` (`@Cron('*/5 * * * *')` with mutex guard) expiring stale `PENDING` holds & decrementing `PromoCode.usedCount`.

- [ ] **Step 1: Write failing tests (including Review Focus #2 concurrency race!)**
  - `bookings.service.spec.ts`: rejects honeypot, rejects `> maxActivePendingPerGuest` active holds (`429`), rejects when `directBookingEnabled = false` (`503`), approves `PENDING` booking → clears `holdExpiresAt`, sends email, returns valid `wa.me` link containing `bookingRef`, dates, and total; rejects invalid `guestStatusToken` (`404`).
  - `hold-expiry.service.spec.ts`: expires past-due `PENDING` holds, decrements `PromoCode.usedCount`, leaves future holds untouched.
  - `bookings.concurrency.spec.ts`: integration test against local Postgres (skipped gracefully if `DATABASE_URL` unavailable, run in CI/Docker) firing two simultaneous `Promise.all([createBooking(...), createBooking(...)])` for the single remaining unit → asserts **1 resolves (`PENDING`) and 1 rejects with `ConflictException` (`409`)** (**Review Focus #2**).
- [ ] **Step 2: Run tests to verify failure**
  Run: `npm --workspace @hanthana/api test -- bookings`
  Expected: FAIL.
- [ ] **Step 3: Implement `NotificationsModule` and `BookingsModule`**
  Use `prisma.$transaction` with `await tx.$queryRaw` `SELECT id FROM "RoomUnit" WHERE "categoryId" = ANY(...) AND "isActive" = true AND "directBookingPaused" = false ORDER BY id FOR UPDATE`.
- [ ] **Step 4: Run tests to verify pass**
  Run: `npm --workspace @hanthana/api test -- bookings`
  Expected: PASS.
- [ ] **Step 5: Commit**
  ```bash
  git add apps/api/src/modules/notifications apps/api/src/modules/bookings apps/api/src/app.module.ts
  git commit -m "feat(api): add concurrency-safe bookings, anti-abuse, hold expiry cron, and notifications"
  ```

---

### Task 8: Two-Way Hub iCal Sync, Conflict Resolution, Scoped Safety Fallback, Channel-Manager-Ready v1 API & Reports

**Files:**
- Create: `apps/api/src/common/network/ssrf.validator.ts`
- Create: `apps/api/src/modules/ical/ical.export.service.ts`, `apps/api/src/modules/ical/ical.sync.service.ts`, `apps/api/src/modules/ical/ical.controller.ts`, `apps/api/src/modules/ical/ical.module.ts`
- Create: `apps/api/src/modules/integrations/api-key.guard.ts`, `apps/api/src/modules/integrations/integrations.service.ts`, `apps/api/src/modules/integrations/integrations.controller.ts`, `apps/api/src/modules/integrations/cm-v1.controller.ts`, `apps/api/src/modules/integrations/integrations.module.ts`
- Create: `apps/api/src/modules/reports/reports.service.ts`, `apps/api/src/modules/reports/reports.controller.ts`, `apps/api/src/modules/reports/reports.module.ts`
- Test: `apps/api/src/common/network/ssrf.validator.spec.ts`, `apps/api/src/modules/ical/ical.spec.ts`, `apps/api/src/modules/integrations/integrations.spec.ts`, `apps/api/src/modules/reports/reports.service.spec.ts`

**Interfaces:**
- Consumes: `PrismaService`, `AvailabilityService`, `NotificationsService`, `AuditLogService`, `EncryptionService`, `RolesGuard`.
- Produces:
  - `SsrfValidator.assertSafeUrl(rawUrl: string): Promise<URL>` (resolves DNS, rejects `http:`/`https:` non-standard protocols, loopback `127.0.0.0/8`, `::1`, RFC1918 `10/8`, `172.16/12`, `192.168/16`, link-local `169.254/16`).
  - Public iCal Export: `GET /api/ical/export/:unitId/:token.ics` (RFC 5545 `text/calendar; charset=utf-8`, `DTSTART;VALUE=DATE:YYYYMMDD`, `DTEND;VALUE=DATE:YYYYMMDD`, Hub-mode excluding `excludeImportFeedId`, respects `includePendingInIcalExport`).
  - Admin iCal endpoints: Export feeds CRUD + rotate token (`SUPER_ADMIN`), Import feeds CRUD (`SUPER_ADMIN`), `POST /api/admin/ical/sync` (`STAFF | SUPER_ADMIN`, manual "Sync Now" for one feed or all), `GET /api/admin/ical/logs`.
  - Cron: `IcalSyncService` polling active feeds on schedule (`@Cron('* * * * *')` checking `SiteSetting.icalPollIntervalMinutes` elapsed since `lastSyncedAt` so interval changes in Admin take effect without restart!).
  - Proposal Section 3.4 Integrations (`SUPER_ADMIN`): `/api/admin/integrations/api-keys` (view-once secret returned only on create/regenerate, SHA-256 stored), `/api/admin/integrations/credentials` (AES-256-GCM encrypted, masked preview only), `/api/admin/integrations/mappings`, `POST /api/admin/integrations/credentials/:id/test` (SSRF-safe HTTP probe + `ChannelConnectionLog`), `GET /api/admin/integrations/logs`.
  - External Channel-Manager-Ready v1 API (`ApiKeyGuard`): `GET /api/v1/cm/ping`, `GET /api/v1/cm/rooms`, `GET /api/v1/cm/availability`.
  - Reports (`STAFF | SUPER_ADMIN`): `GET /api/admin/reports/overview`, `GET /api/admin/reports/summary?from=...&to=...`, `GET /api/admin/reports/export.csv?from=...&to=...` (dual-currency LKR/USD + normalized totals; occupancy excludes `MANUAL_ADMIN` maintenance nights from denominator and keeps `PENDING` separate as Provisional Pipeline).

- [ ] **Step 1: Write failing tests (including Review Focus #3!)**
  - `ssrf.validator.spec.ts`: rejects `http://127.0.0.1:4000/api`, `http://localhost:5432`, `http://169.254.169.254/latest/meta-data`, `file:///etc/passwd`; accepts public `https://admin.booking.com/...` (**Review Focus #3**).
  - `ical.spec.ts`:
    - Hub export for Channel A includes local `CONFIRMED` booking, includes Channel B's imported `RoomBlock`, and **excludes** Channel A's own `excludeImportFeedId` (zero echo loops).
    - Parser normalizes an `.ics` `VEVENT` with missing `DTEND` into `[DTSTART, DTSTART+1)` (**Review Focus #3**).
    - Reconcile deletes a previously imported `RoomBlock` when its `UID` disappears from the new feed (OTA cancellation).
    - Inbound overlap conflict auto-reassigns local booking to a free sibling `RoomUnit` when available; when none is free, keeps both, sets `Booking.hasSyncConflict = true`, and fires `CONFLICT_ALERT` email.
    - 5 consecutive sync errors pause **only** that unit (`RoomUnit.directBookingPaused = true`) and send `FALLBACK_ALERT` email.
  - `integrations.spec.ts`: API key returned once on creation, subsequent list returns `keyPrefix` only, `ApiKeyGuard` accepts valid key & rejects revoked key.
  - `reports.service.spec.ts`: mixed LKR + USD bookings compute separate currency totals + normalized totals using snapshotted `exchangeRateUsed`, and occupancy % excludes maintenance blocks & pending holds.
- [ ] **Step 2: Run tests to verify failure**
  Run: `npm --workspace @hanthana/api test -- ssrf ical integrations reports`
  Expected: FAIL.
- [ ] **Step 3: Implement `SsrfValidator`, `IcalModule`, `IntegrationsModule`, and `ReportsModule`**
  Wire into `AppModule`.
- [ ] **Step 4: Run tests to verify pass**
  Run: `npm --workspace @hanthana/api test -- ssrf ical integrations reports`
  Expected: PASS.
- [ ] **Step 5: Commit**
  ```bash
  git add apps/api/src/common/network apps/api/src/modules/ical apps/api/src/modules/integrations apps/api/src/modules/reports apps/api/src/app.module.ts
  git commit -m "feat(api): add Hub iCal sync, conflict handling, CM-ready v1 API, and dual-currency reports"
  ```

---

### Task 9: Next.js Public Design System ("Hanthana Mist & Tea-Canopy") & All Editorial Pages

**Files:**
- Create: `apps/web/package.json`, `apps/web/tsconfig.json`, `apps/web/next.config.ts`, `apps/web/Dockerfile`, `apps/web/vitest.config.ts`
- Create: `apps/web/src/app/layout.tsx`, `apps/web/src/app/globals.css`, `apps/web/src/app/api/revalidate/route.ts`
- Create: `apps/web/src/lib/api.ts`, `apps/web/src/lib/theme.ts`, `apps/web/src/lib/currency-context.tsx`, `apps/web/src/lib/seo.ts`
- Create: `apps/web/src/components/ui/PortalModal.tsx`, `apps/web/src/components/ui/Reveal.tsx`, `apps/web/src/components/ui/GlassHeader.tsx`, `apps/web/src/components/ui/DarkFooter.tsx`, `apps/web/src/components/ui/ScrollTopRing.tsx`
- Create: `apps/web/src/components/public/HeroQuickBar.tsx`, `apps/web/src/components/public/RoomsStack.tsx`, `apps/web/src/components/public/BentoGallery.tsx`, `apps/web/src/components/public/DayTimeline.tsx`, `apps/web/src/components/public/GuestBook.tsx`, `apps/web/src/components/public/FaqAccordion.tsx`, `apps/web/src/components/public/OtaToggleCard.tsx`, `apps/web/src/components/public/ContactForm.tsx`
- Create: `apps/web/src/app/(public)/layout.tsx`, `apps/web/src/app/(public)/page.tsx`, `apps/web/src/app/(public)/about/page.tsx`, `apps/web/src/app/(public)/accommodation/page.tsx`, `apps/web/src/app/(public)/accommodation/[slug]/page.tsx`, `apps/web/src/app/(public)/experiences/page.tsx`, `apps/web/src/app/(public)/experiences/[slug]/page.tsx`, `apps/web/src/app/(public)/gallery/page.tsx`, `apps/web/src/app/(public)/contact/page.tsx`, `apps/web/src/app/(public)/privacy-policy/page.tsx`, `apps/web/src/app/(public)/terms-and-conditions/page.tsx`, `apps/web/src/app/(public)/booking/[ref]/page.tsx`
- Test: `apps/web/src/components/public/__tests__/ota-toggle-and-currency.spec.tsx`

**Interfaces:**
- Consumes: NestJS public APIs (`/api/cms/*`, `/api/rooms/*`, `/api/enquiries`, `/api/bookings/status/:ref`), `@hanthana/shared`.
- Produces:
  - `POST /api/revalidate` (validates `REVALIDATE_SECRET`, calls `revalidateTag` for every supplied tag).
  - `CurrencyProvider` (`tier: 'RESIDENT' | 'INTERNATIONAL'`, `setTier`, `formatDualPrice(usd, lkr, exchangeRate)` — persisted in `localStorage`, ISR-safe!).
  - Full Hanthana Mist & Tea-Canopy editorial site implementing all 10 Atheria-choreographed homepage sections + all proposal pages + read-only `/booking/[ref]?token=...` status page + `301` redirects (`/policies` → `/terms-and-conditions`, `/rooms` → `/accommodation`).

- [ ] **Step 1: Scaffold `apps/web` (Next.js 15 + Tailwind CSS + Vitest + React Testing Library) and configure `next.config.ts`**
  Include `output: 'standalone'`, `301` redirects for `/policies` and `/rooms`, `Noto Serif Display` & `Manrope` via `next/font/google`, and Hanthana CSS tokens in `globals.css` overridable via inline `<style>` from `SiteSetting.themeTokensJson`.
- [ ] **Step 2: Write failing component tests for `OtaToggleCard` and `CurrencyProvider`**
  Assert:
  - When `otaLinksAdminEnabled = false` OR `room.otaToggleEnabled = false`, `OtaToggleCard` renders `null` (completely hidden).
  - When both are `true` and `bookingComUrl` exists, user can toggle *"Prefer Booking.com?"* to reveal the pre-filled external Booking.com CTA link.
  - `CurrencyProvider` switches displayed room starting price cleanly between `LKR` (Resident) and `USD` (International) without refetching SSR HTML.
- [ ] **Step 3: Run tests to verify failure**
  Run: `npm --workspace @hanthana/web test`
  Expected: FAIL.
- [ ] **Step 4: Implement UI primitives (`PortalModal`, failsafe `Reveal`, `GlassHeader`, `DarkFooter`, `ScrollTopRing`), all public section components, `/api/revalidate`, and all `(public)` pages**
  - Every `fetch` from Server Components uses `next: { tags: ['cms', ...], revalidate: 300 }` so on-demand revalidation refreshes pages within 1 second.
  - Strictly render zero modals inside CSS-transformed ancestors (`PortalModal` uses `createPortal(..., document.body)`).
- [ ] **Step 5: Run tests & TypeScript build check**
  Run: `npm --workspace @hanthana/web test` and `npm --workspace @hanthana/web run typecheck`
  Expected: Tests PASS, 0 TS errors.
- [ ] **Step 6: Commit**
  ```bash
  git add apps/web
  git commit -m "feat(web): build Hanthana Mist & Tea-Canopy editorial design system and public pages"
  ```

---

### Task 10: Interactive 4-Step Direct Booking Wizard (`/book`)

**Files:**
- Create: `apps/web/src/components/booking/DualMonthCalendar.tsx`
- Create: `apps/web/src/components/booking/StepDatesGuests.tsx`
- Create: `apps/web/src/components/booking/StepRoomSelection.tsx`
- Create: `apps/web/src/components/booking/StepExtras.tsx`
- Create: `apps/web/src/components/booking/StepGuestDetails.tsx`
- Create: `apps/web/src/components/booking/StickyQuoteSummary.tsx`
- Create: `apps/web/src/components/booking/BookingConfirmation.tsx`
- Create: `apps/web/src/components/booking/FallbackBookingCard.tsx`
- Create: `apps/web/src/components/booking/BookingWizard.tsx`
- Create: `apps/web/src/app/(public)/book/page.tsx`
- Test: `apps/web/src/components/booking/__tests__/DualMonthCalendar.spec.tsx`, `apps/web/src/components/booking/__tests__/BookingWizard.spec.tsx`

**Interfaces:**
- Consumes: `GET /api/availability/calendar`, `POST /api/bookings/quote`, `POST /api/bookings`, `GET /api/rooms`, `GET /api/pricing-config`, `GET /api/cms/pages/booking-terms`, `@hanthana/shared` (`COUNTRIES`, `buildBookingComUrl`, `buildWhatsAppUrl`).
- Produces: Complete `/book` interactive 4-step wizard inspired by `bakersreservelk.com/book` inside the Hanthana Mist & Tea-Canopy design language, with desktop sticky `Your Request` sidebar and mobile fixed sticky bottom action bar (`Step X of 4 · $0 today`).

- [ ] **Step 1: Write failing tests for `DualMonthCalendar` and `BookingWizard`**
  Assert:
  - Selecting a check-in date turns the immediately following booked night into clickable `CHECKOUT_ONLY` (*"Available for 11:00 AM check-out"*) and disables dates beyond the furthest continuously available single unit (**mirrors Review Focus #1 in UI**).
  - Pre-populating `/book?room=grand-deluxe-family-suite&adults=3` selects the room & guest count.
  - Selecting Country `Sri Lanka (LK)` auto-prefills `+94` in WhatsApp field and requests a `RESIDENT` quote; switching to `GB` auto-prefills `+44` and requests an `INTERNATIONAL` quote.
  - Selecting fewer room capacity than `adults + children` displays a clear capacity warning and disables advancing until an additional room or larger category is selected.
  - When `directBookingEnabled = false`, `BookingWizard` renders `FallbackBookingCard` routing to pre-filled Booking.com (or WhatsApp when unconfigured).
- [ ] **Step 2: Run tests to verify failure**
  Run: `npm --workspace @hanthana/web test -- booking`
  Expected: FAIL.
- [ ] **Step 3: Implement all booking wizard components and `/book/page.tsx`**
  Include scrollable CMS Booking Terms modal (in `PortalModal`), honeypot field, optional Cloudflare Turnstile widget (rendered only when `turnstileSiteKey` is set), and rich post-submit confirmation view with 24h countdown, status lookup link, and 1-click WhatsApp button.
- [ ] **Step 4: Run tests & typecheck**
  Run: `npm --workspace @hanthana/web test -- booking` and `npm --workspace @hanthana/web run typecheck`
  Expected: PASS, 0 TS errors.
- [ ] **Step 5: Commit**
  ```bash
  git add apps/web/src/components/booking apps/web/src/app/\(public\)/book
  git commit -m "feat(web): build 4-step direct booking wizard with continuous availability calendar"
  ```

---

### Task 11: Mobile-First Admin PWA (`/admin`) — Operations, Calendar, Full CMS, iCal & Integrations

**Files:**
- Create: `apps/web/src/middleware.ts`
- Create: `apps/web/src/app/(admin)/admin/manifest.webmanifest/route.ts`, `apps/web/src/app/(admin)/admin/layout.tsx`, `apps/web/src/app/(admin)/admin/login/page.tsx`
- Create: `apps/web/src/components/admin/AdminShell.tsx`, `apps/web/src/components/admin/BookingBottomSheet.tsx`, `apps/web/src/components/admin/UnitTimelineCalendar.tsx`, `apps/web/src/components/admin/MediaUploader.tsx`, `apps/web/src/components/admin/CmsSectionEditor.tsx`
- Create: `apps/web/src/app/(admin)/admin/page.tsx` (Overview & Pending Queue)
- Create: `apps/web/src/app/(admin)/admin/bookings/page.tsx` (Bookings + Manual Walk-in + Approve/Decline + 1-Tap WhatsApp)
- Create: `apps/web/src/app/(admin)/admin/calendar/page.tsx` (Visual Unit Timeline + Mobile Tap-to-Block + Promote iCal Block)
- Create: `apps/web/src/app/(admin)/admin/website/page.tsx` (CMS Hub: Home, About, Experiences, Attractions, Gallery, Testimonials, FAQs, Policies)
- Create: `apps/web/src/app/(admin)/admin/rooms/page.tsx` (Room Categories + Physical RoomUnits + Per-Unit iCal Export Copy)
- Create: `apps/web/src/app/(admin)/admin/pricing/page.tsx` (`SUPER_ADMIN`: Rate Overrides, Meal Plans, Extras, Promo Codes, Currency & Service Charge)
- Create: `apps/web/src/app/(admin)/admin/enquiries/page.tsx` & `apps/web/src/app/(admin)/admin/guests/page.tsx`
- Create: `apps/web/src/app/(admin)/admin/reports/page.tsx` (Dual-Currency KPIs & CSV Download)
- Create: `apps/web/src/app/(admin)/admin/integrations/page.tsx` (Two-Way iCal Hub + Sync Now + Logs + Section 3.4 API Keys view-once modal, Encrypted Credentials, Room Mapping, Test Connection)
- Create: `apps/web/src/app/(admin)/admin/settings/page.tsx` (`SUPER_ADMIN`: Global Identity, Toggles, Templates, Theme Tokens, Staff Users, Audit Logs)
- Test: `apps/web/src/components/admin/__tests__/BookingBottomSheet.spec.tsx`, `apps/web/src/components/admin/__tests__/AdminShell.spec.tsx`

**Interfaces:**
- Consumes: All `/api/auth/*` and `/api/admin/*` endpoints.
- Produces: Complete installable mobile-first Admin PWA (`<768px` 5-tab fixed bottom bar `Home | Bookings | Calendar | Website | More` + bottom sheets + native camera upload + Up/Down reorder; `>=1024px` sidebar + tables + multi-unit timeline calendar).

- [ ] **Step 1: Write failing tests for `BookingBottomSheet` and `AdminShell` RBAC gating**
  Assert:
  - Clicking **Approve** in `BookingBottomSheet` calls `POST /api/admin/bookings/:id/approve`, displays `Email sent` badge, and renders the 1-tap `Send WhatsApp Confirmation` anchor pointing to the returned `https://wa.me/...` URL.
  - `AdminShell` hides `SUPER_ADMIN`-only links (`Pricing`, `Staff`, `Global Settings`, `API Keys`) when logged-in user has role `STAFF`, while keeping `Bookings`, `Calendar`, `Website`, `Enquiries`, `Guests`, `Reports`, and `Sync Now` accessible.
- [ ] **Step 2: Run tests to verify failure**
  Run: `npm --workspace @hanthana/web test -- admin`
  Expected: FAIL.
- [ ] **Step 3: Implement Next.js auth middleware, PWA manifest, `AdminShell`, shared admin components, and all `/admin/*` pages**
  Ensure every phone button/nav target is `>=48px` height, photo reordering uses Up/Down buttons (no desktop-only drag-and-drop), and `ApiKey` creation shows the raw secret exactly once in a copyable modal.
- [ ] **Step 4: Run tests & production Next.js build check**
  Run: `npm --workspace @hanthana/web test -- admin` and `npm --workspace @hanthana/web run typecheck`
  Expected: PASS, 0 TS errors.
- [ ] **Step 5: Commit**
  ```bash
  git add apps/web/src/middleware.ts apps/web/src/components/admin apps/web/src/app/\(admin\)
  git commit -m "feat(web): build mobile-first Admin PWA with booking approvals, calendar, CMS, and iCal UI"
  ```

---

### Task 12: Technical SEO (`sitemap.ts`, `robots.ts`, JSON-LD), Docker Production Verification & VPS Handover Docs

**Files:**
- Create: `apps/web/src/app/sitemap.ts`, `apps/web/src/app/robots.ts`
- Modify: `apps/web/src/app/(public)/layout.tsx` (conditional GA4 & GSC meta from `SiteSetting`), `apps/web/src/app/(public)/page.tsx` (`Hotel` JSON-LD), `apps/web/src/app/(public)/accommodation/[slug]/page.tsx` (`HotelRoom` JSON-LD)
- Create: `scripts/smoke-e2e.mjs`, `scripts/backup-postgres.sh`, `README.md` (VPS Docker deployment, DNS/Caddy TLS, daily backup cron, Booking.com/Airbnb iCal setup guide, admin PWA install guide)
- Test: `apps/web/src/lib/__tests__/seo.spec.ts`

**Interfaces:**
- Consumes: Complete `apps/api`, `apps/web`, `docker-compose.yml`, `docker/Caddyfile`.
- Produces: Production-verified Docker Compose stack passing all unit, integration, build, SEO, and live end-to-end smoke checks.

- [ ] **Step 1: Write failing unit tests for JSON-LD builders (`buildHotelJsonLd`, `buildRoomJsonLd`, `buildFaqJsonLd`)**
  Assert valid `@context: "https://schema.org"`, exact property geo coordinates (`7.2804565, 80.6276856`), `Offer` price & currency on `HotelRoom`, and zero `undefined` required fields.
- [ ] **Step 2: Run tests to verify failure**
  Run: `npm --workspace @hanthana/web test -- seo`
  Expected: FAIL.
- [ ] **Step 3: Implement `sitemap.ts`, `robots.ts`, JSON-LD injection, GA4/GSC hooks, `scripts/smoke-e2e.mjs`, `scripts/backup-postgres.sh`, and `README.md`**
- [ ] **Step 4: Run full workspace unit test suites and production builds**
  Run:
  - `npm --workspace @hanthana/shared test`
  - `npm --workspace @hanthana/api test`
  - `npm --workspace @hanthana/api run build`
  - `npm --workspace @hanthana/web test`
  - `npm --workspace @hanthana/web run build`
  Expected: 100% PASS, clean production builds for both NestJS and Next.js.
- [ ] **Step 5: Run full live verification (Postgres + Prisma migrate/seed + API + Web + E2E smoke script)**
  Verify:
  - All public routes return `200`, `/policies` & `/rooms` return `301`, `/sitemap.xml` & `/robots.txt` return `200`
  - Live `/api/bookings/quote` returns accurate Resident & International quotes
  - `POST /api/bookings` creates `PENDING` hold → Admin logs in → Approves → returns `wa.me` URL → `GET /api/ical/export/:unitId/:token.ics` contains `VEVENT` for the booked dates
  - Concurrent race test passes (`1 × 201`, `1 × 409`)
  - CMS edit triggers live revalidation on public SSR page.
- [ ] **Step 6: Commit**
  ```bash
  git add .
  git commit -m "feat: add technical SEO, E2E verification suite, and Docker VPS deployment docs"
  ```

---

## Self-Review Checklist (Completed)

1. **Spec Coverage:** All 13 sections of `docs/superpowers/specs/2026-12-16-grand-hanthana-design.md` (including Proposal Traceability Matrix Sections 3.1–3.6, 4.1–4.2, 6.1–6.2, multi-unit `RoomCategory→RoomUnit`, Hub iCal sync, conflict resolution, scoped fallback, Channel-Manager-Ready v1 API, dual-tier LKR/USD pricing, mobile-first Admin PWA, and Caddy Docker Compose) map directly to Tasks 1–12.
2. **Review Focus Coverage:** All 5 high-risk failure modes have explicit failing-test steps pinned to their owning tasks (Tasks 1, 4, 6, 7, 8, 10).
3. **Type & Interface Consistency:** `@hanthana/shared` contracts, Prisma model names (`IcalExportFeed`, `Booking.linkedRoomBlockId`, `Booking.guestStatusToken`, `RoomUnit.directBookingPaused`), and REST paths (`/api/v1/cm/*`, `/api/ical/export/:unitId/:token.ics`, `/api/bookings/quote`, `/api/revalidate`) match cleanly across all 12 tasks.
4. **Proportion:** Concise signatures, assertions, and verification commands without bloating the plan into full source transcripts.
