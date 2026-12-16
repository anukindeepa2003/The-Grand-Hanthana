# The Grand Hanthana — Full-Stack Hotel Website, Direct Booking Engine, Two-Way iCal Sync & Mobile-First Admin CMS

**Date:** 2026-12-16  
**Client:** The Grand Hanthana (No 72/17, Dunumadalawa Road, Hanthana, Kandy, Sri Lanka — Attn: Mr. Kumara Ekanayake)  
**Reference Proposal:** `PP-QOT120011026.pdf` (Innovanex Solutions)  
**Status:** Draft for Builder Check & Client Approval

---

## 1. Intent & The "Why"

The Grand Hanthana's existing website (`grandhanthana.com`) is a broken single-page showcase with zero booking capability (every button simply drops visitors into a generic WhatsApp chat), conflicting facts across orphaned routes (conflicting room names, sizes, capacities, elevation, opening year, and address), offscreen modal bugs, missing legal pages, and broken technical SEO (`/robots.txt` and `/sitemap.xml` return 404).

The original proposal (`PP-QOT120011026.pdf`) proposed rebuilding the site as a Booking.com redirect funnel first, deferring direct bookings and centralized management to a paid add-on using a third-party channel manager (e.g., Beds24).

**Strategic Upgrade (User Decision):**  
Instead of pushing direct guests to pay Booking.com 15–18% commissions, we invert the core model:
1. **Direct Website Booking is Primary:** Guests check live multi-unit availability, see transparent Resident (LKR) or International (USD) pricing, and submit an inquiry-style provisional reservation (`$0 today · Book today, pay later`) with an immediate timed hold pending admin approval—modeled on the frictionless UX of `bakersreservelk.com/book`.
2. **Free Two-Way iCal (`.ics`) Sync Built In:** Each physical room unit exposes a private `.ics` export feed for Booking.com/Airbnb/Expedia and polls external OTA `.ics` feeds automatically, eliminating paid channel manager fees while preventing double bookings. The proposal's **Channel-Manager-Ready API layer** (Section 3.4) is also built in so upgrading to Beds24/Channex later requires zero rebuild.
3. **Optional Dual-Toggle OTA Links:** Booking.com/OTA links remain supported via **both an Admin toggle** (global & per-room enable/disable + automatic safety fallback) **and a User toggle** (when enabled by admin, guests may choose to view/jump to Booking.com with dates/guests pre-filled).
4. **Editorial Luxury Hospitality Design:** Built on the typographic, spatial, and motion grammar of `atheria-day.kinma.studio`, adapted to a **Hanthana Mist & Tea-Canopy** visual identity that belongs authentically to Kandy's misty hills.
5. **Phone-First Total CMS Control (Zero Hardcoding):** Every text block, room category, physical unit, rate tier, seasonal override, meal plan, extra service, photo, policy, email/WhatsApp template, and feature toggle is stored in PostgreSQL and editable from a mobile-first Admin PWA—with clear domain theory behind every rule.

---

## 2. Goals, Non-Goals & Anti-Goals

### Goals
- Deliver 100% of Core Website deliverables (Sections 3 & 6.1) and Centralized Booking Dashboard capabilities (Sections 4 & 6.2) from `PP-QOT120011026.pdf` (fully enumerated in the Traceability Matrix in Section 13—no unlisted external deliverables), upgraded to direct-first booking + two-way iCal sync.
- Support **multi-unit Room Categories** (`RoomCategory` 1→N `RoomUnit`) with concurrency-safe immediate provisional holds, turnover checkout-day handover logic, and per-unit two-way iCal synchronization.
- Support **separate Sri Lankan Resident (LKR) and International (USD) pricing tiers**, configurable meal plans, child meal discounts, seasonal rate overrides, extra services, service charges, and promo codes—computed authoritatively on the NestJS server.
- Enable **automatic email notifications** (guest + staff) paired with **1-click pre-filled WhatsApp confirmation links** (`wa.me`) directly from the Admin Panel on mobile or desktop.
- Make the **Admin Panel genuinely effortless on a smartphone** (PWA installable, thumb bottom-bar navigation, card views, bottom-sheet approval drawers, native camera/photo uploads with WebP optimization, instant live cache revalidation).
- Achieve strong technical SEO (SSR/ISR, clean URLs, unique per-page metadata, `sitemap.xml`, `robots.txt`, `Hotel`/`HotelRoom`/`FAQPage` JSON-LD, 301 redirect from legacy `/policies`, GA4 & GSC hooks).
- Deploy cleanly to any Linux VPS via Docker Compose with automatic HTTPS.

### Non-Goals
- **No Online Payment Gateway** in this phase (no Stripe/PayHere card checkout; bookings are `$0 today` provisional holds finalized via email/WhatsApp and paid at property or via bank transfer). Schema leaves clean extension fields (`paymentStatus`, `paymentReference`) so a gateway can be plugged in later without schema breakage.
- **No Automated WhatsApp Business Cloud API** integration in this phase (uses zero-friction `wa.me` deep links with editable templates instead of Meta Business verification/template approvals).
- **No Live Third-Party Channel Manager Connector Implementation** (e.g., live Beds24 API sync code)—only the full Section 3.4 **Channel-Manager-Ready Infrastructure** (API key management, encrypted credentials storage, room/rate ID mapping, connection test harness, logs, and fallback toggle), while two-way **iCal sync** is 100% live and functional.
- **No Multi-Property / Multi-Tenant SaaS** support—built cleanly for The Grand Hanthana single property (though cleanly structured so future expansion is possible).

### Anti-Goals (What Would Make This a Failure Even If It Technically Works)
- **Hardcoded domain rules or content:** Hardcoding room prices, exchange rates, check-in/out times, service charge percentages, hold hours, phone numbers, or marketing copy inside React components or NestJS services.
- **Desktop-only Admin crammed onto mobile:** Requiring staff to pinch-zoom wide HTML tables or drag tiny handles to approve a booking or swap a room photo on a phone.
- **Broken scroll/modal regressions:** Any Framer Motion `whileInView` trap that leaves text invisible on load, or CSS-transformed ancestors that break `position: fixed` modals (the exact bugs plaguing the current `grandhanthana.com`).
- **Silent double-booking race conditions:** Checking availability without row-level DB locking, or failing to release expired pending holds.

---

## 3. Constraints

- **Stack (User Decision):** Next.js (App Router, TypeScript) frontend + NestJS (TypeScript) backend + Relational Database (PostgreSQL 16) deployed on a **VPS using Docker / Docker Compose**.
- **VPS Resource Efficiency:** Must run comfortably on a modest single VPS (e.g., 2 vCPU / 2–4 GB RAM) with predictable memory usage and persistent Docker volumes for PostgreSQL data and uploaded media.
- **iCal Protocol Reality:** External OTAs (Booking.com, Airbnb, Expedia) control their own inbound `.ics` polling intervals (typically every 1–3 hours) and only transmit date occupancy + basic summaries (no rates or full guest PII). Our UI and docs must reflect this honestly and mitigate double-booking risk via frequent inbound polling (configurable, default every 10 minutes), immediate local holds, and an automatic safety fallback toggle.
- **Timezone Consistency:** Property operates in **`Asia/Colombo` (`UTC+05:30`)**. All calendar nights, check-in/check-out cutoffs, and iCal `DATE` values (`YYYYMMDD`, all-day floating dates per RFC 5545) must be computed strictly as **timezone-free calendar dates** (never UTC midnight timestamps that shift by a day across timezones).

---

## 4. Architectural Approaches Considered

| Approach | Summary | Trade-offs |
|---|---|---|
| **Approach 1: Monorepo Modular Monolith *(Selected)*** | Single repo (`apps/web`, `apps/api`, `packages/shared`) with Next.js App Router (`(public)` + `(admin)` route groups), NestJS modular API (`@nestjs/schedule` for cron jobs), PostgreSQL 16 + Prisma, and Caddy reverse proxy in `docker-compose.yml`. | Zero API type drift; transactional PostgreSQL locking (`SELECT ... FOR UPDATE`); low VPS RAM (~4 containers); clean code-splitting of Admin away from public site. *Trade-off:* Cron runs in the single API container (scaling to multiple API replicas later would add Redis locking). |
| **Approach 2: Queue-Backed Architecture (Redis + BullMQ)** | Approach 1 plus `redis` and a separate `worker` container for background jobs (iCal sync, email, image processing). | Built-in retries & horizontal worker scaling, *but* adds +2 containers, extra RAM overhead, and operational complexity unnecessary for a boutique hotel's modest job volume. |
| **Approach 3: Split Subdomain Apps (Public Next.js + Separate Admin SPA)** | Separate public Next.js app, separate Vite Admin SPA (`admin.*`), and NestJS API (`api.*`). | Hard subdomain boundary, *but* adds another container, cross-subdomain cookie/CORS friction, and duplicated design-system setup—redundant since Next.js route groups already isolate Admin bundles. |

**Decision (User Confirmed):** **Approach 1 (Monorepo Modular Monolith)**. Background services (`IcalSyncService`, `HoldExpiryService`, `MailService`) are isolated behind clean NestJS provider interfaces so swapping to BullMQ later requires zero domain refactoring.

---

## 5. System Architecture & Docker VPS Topology

### 5.1 Monorepo Directory Structure *(Builder/Architect Call)*
```text
/
├── apps/
│   ├── web/                    # Next.js 15 (App Router, TypeScript, Tailwind CSS)
│   │   ├── src/app/(public)/   # Public SSR/ISR hospitality website + /book wizard
│   │   ├── src/app/(admin)/    # Mobile-first Admin PWA (/admin/**)
│   │   └── src/app/api/        # Thin internal endpoints (e.g., on-demand revalidate webhook)
│   └── api/                    # NestJS 11 (TypeScript, Prisma, @nestjs/schedule, Sharp, Nodemailer)
│       ├── prisma/             # schema.prisma, migrations/, seed.ts
│       └── src/modules/        # auth, cms, media, rooms, pricing, availability,
│                               # bookings, ical, integrations, enquiries, notifications, reports
├── packages/
│   └── shared/                 # Shared Zod schemas, TypeScript DTOs, date/currency/template helpers
├── docker/
│   └── Caddyfile               # Reverse proxy, automatic TLS, /uploads static caching, security headers
├── docker-compose.yml          # Production VPS orchestration
├── docker-compose.dev.yml      # Local dev (Postgres + hot reload)
└── docs/superpowers/specs/     # Design specs
```

### 5.2 Docker Compose Production Topology *(Architect Call)*
Four lean containers on a shared private Docker network (`hanthana-net`):
1. **`caddy` (Caddy 2):** Terminates HTTPS automatically (Let's Encrypt) for `grandhanthana.com` & `www.grandhanthana.com` (301 redirect `www` → apex). Routes:
   - `/api/*` → `api:4000`
   - `/uploads/*` → serves static optimized media directly from shared `media_data` volume with `Cache-Control: public, max-age=31536000, immutable`
   - `/*` → `web:3000`
2. **`web` (Next.js standalone output):** Port `3000` internal. Calls `api:4000` internally over Docker network for SSR/ISR data fetching; browser clients call `/api/*` via Caddy (same-origin! Zero CORS issues, seamless `SameSite=Lax` HTTP-only auth cookies!).
3. **`api` (NestJS):** Port `4000` internal. Mounts `media_data` volume at `/app/uploads` to write WebP images/thumbnails. Connects to `postgres:5432`. Runs scheduled tasks via `@nestjs/schedule` (with in-process mutex guard so overlapping runs never collide).
4. **`postgres` (PostgreSQL 16 Alpine):** Port `5432` internal only (never exposed publicly). Persistent volume `pg_data` + automated daily `pg_dump` backup script documented for VPS cron.

**Same-Origin Routing Rationale:** Routing both Next.js (`/`) and NestJS (`/api/*`) through Caddy under the exact same origin (`https://grandhanthana.com`) eliminates third-party cookie blocking on iOS Safari (critical for phone Admin PWA login!) and removes CORS complexity completely.

---

## 6. Visual Design System — "Hanthana Mist & Tea-Canopy"

Built on the exact editorial architecture of `atheria-day.kinma.studio`, re-tokenized for Kandy's Hanthana hills. **Every palette token lives as a CSS custom property loaded from the CMS `SiteSetting` theme object** (with the Hanthana defaults below so the site renders identically even before customization, and admin can fine-tune tokens without touching code).

### 6.1 Color Tokens (Hanthana Mist & Tea-Canopy Defaults)
| Semantic Token | Default Hex | Role |
|---|---|---|
| `--surface-canvas` | `#FAF8F4` | Warm Alabaster — primary light page background & inverse text on dark |
| `--surface-raised` | `#FFFFFF` | Crisp elevated cards (Rooms Stack cards, form cards, amenity cards) |
| `--surface-tint` | `#E6ECE6` | Soft Mist Sage — form inputs, FAQ accordion pills, amenity group container |
| `--surface-inverse` | `#1B2B22` | Deep Tea-Canopy Forest — primary ink on light, dark showcase sections, footer, primary dark CTA pill |
| `--accent-primary` | `#9A6F44` | Burnished Ceylon Brass — primary solid CTA fill (`Check availability`, `Send Booking Request`), active ring |
| `--accent-primary-hover` | `#805B36` | Hover state for primary brass CTAs |
| `--accent-primary-pressed` | `#6B4B2C` | Active/pressed state |
| `--accent-on-dark` | `#C7A274` | Warm Gold Mist — accent links & focus rings on `#1B2B22` dark surfaces |
| `--ink-muted` | `#5E6D64` | Muted Pine Slate — second tonal half of two-tone display headlines & secondary body text |
| `--ink-inverse-muted` | `#A9B7AE` | Misty Sage — secondary text & muted headline half on dark surfaces |
| `--border-subtle` | `#CFD7D1` | Light `1px` architectural hairlines |
| `--border-strong` | `#7E8E84` | Stronger hairlines & input focus outlines |
| `--status-available` | `#2E6F4E` | Calendar available day indicator |
| `--status-partial` | `#B87D2B` | Calendar partial occupancy / pending hold indicator |
| `--status-unavailable` | `#A8443C` | Calendar fully booked / blocked indicator |

### 6.2 Typography System
- **Display / Headings:** `Noto Serif Display` (variable via `next/font/google`, weights `400` and `450`—refined thin editorial serifs, never heavy bold).
- **Body / UI / Eyebrows:** `Manrope` (variable via `next/font/google`, weights `400`–`700`).
- **Fluid Type Scale (matching Atheria Day's exact optical proportions):**
  - Display XL (Hero): `clamp(3.0rem, 2.0rem + 4.8vw, 6.5rem)` | weight `400` | line-height `0.90` | tracking `-0.026em`
  - H1 (Page Title): `clamp(2.5rem, 1.8rem + 3.6vw, 5.0rem)` | weight `400` | line-height `0.94` | tracking `-0.022em`
  - H2 (Section Lead): `clamp(2.0rem, 1.45rem + 2.5vw, 3.75rem)` | weight `400` | line-height `0.98` | tracking `-0.018em`
  - H3 (Cards): `clamp(1.625rem, 1.3rem + 1.4vw, 2.5rem)` | weight `450` | line-height `1.06` | tracking `-0.012em`
  - Eyebrow: `clamp(0.75rem, 0.71rem + 0.18vw, 0.875rem)` | weight `600` | uppercase | tracking `0.18em`
- **Two-Tone Editorial Headlines:** Every major heading supports `headlinePrimary` (`#1B2B22`) + `headlineMuted` (`#5E6D64`) fields in the CMS so editorial contrast works automatically (e.g., *"Above the mist,"* + *"tea hills and Kandy below"*).

### 6.3 Structural & Motion Grammar (Zero Regression Guarantee)
- **Radii:** Hero bleed image `rounded-bl-[32px]`, inset dark footer `rounded-[28px]`, nav drawer `rounded-[20px]`, floating frosted header pill `rounded-[18px]`, cards/bento `rounded-[16px]`, inputs `rounded-[10px]`, CTA pills & FAQ rows `rounded-full`.
- **Safe Motion Rules (Solving Old Site Bugs):**
  - Every scroll-reveal element uses `IntersectionObserver` with a **guaranteed visibility failsafe** (never stuck at `opacity: 0` if JS lags or user scrolls fast) and respects `prefers-reduced-motion`.
  - **No `transform` on ancestors of `position: fixed` modals/lightboxes** — all modals and drawers render via React Portal directly onto `document.body`.
  - **No fullscreen splash preloader** blocking First Contentful Paint or duplicating `<h1>`.

### 6.4 Public Pages Map (100% Aligned With Proposal Section 3.2)
1. **`/` (Home):**
   - Floating glass header (inline nav on top → morphs to detached frosted pill `[ = ] THE GRAND HANTHANA [ Book Now ]` on scroll & mobile).
   - 50/50 Asymmetric Hero with inline **Quick Availability Bar** (Check-in, Check-out, Guests → deep-links to `/book?checkIn=...&checkOut=...&guests=...`).
   - Sticky overlapping **Rooms Stack** (pulls published `RoomCategory` records from DB).
   - Dark `#1B2B22` **Outside Bento** (3 highlights + full-bleed architectural photo grid).
   - **Dining & Ceylon Tea Table** split section.
   - **"A Day at Hanthana"** floating card vertical timeline with scroll-progress spine.
   - **Heritage Story** editorial section with framed photo cutouts.
   - Dark **Guest Book** testimonial carousel with fanned circular thumbnails.
   - **Before You Book** FAQ pill accordions + **Arrival / Getting Here** split section.
   - **Pre-Footer CTA** (`Find your room.`) → Inset `28px`-rounded dark Footer with quick links, newsletter/contact, social icons (Instagram, Facebook, TikTok, TripAdvisor, Booking.com—CMS-driven), subtle giant serif **"The Grand Hanthana"** watermark, and circular scroll-progress back-to-top button.
2. **`/accommodation`:** Dark split hero + full sticky **Rooms Stack** with live starting rates (Resident LKR / International USD aware) and quick filter by guests.
3. **`/accommodation/[slug]`:** Editorial header (`Check Availability →`) + **5-Photo Bento Gallery** (clickable Portal lightbox) + narrative & hairline spec table (Size, Capacity, Bed, Base Rate, Included Amenities, Physical Units count) + soft-sage **In the Room** icon card grid + **Live Monthly Availability Preview** + **Direct Book CTA** + **Optional User OTA Toggle** (when enabled by Admin & room has an OTA URL, guest can toggle *"Or check on Booking.com"* with pre-filled dates/guests) + Related Rooms.
4. **`/about`:** Property story, hospitality concept, core values, `"A Morning in Hanthana"` timeline strip, Guest Book.
5. **`/experiences` & `/experiences/[slug]`:** Dark hero + numbered editorial list (`01`–`08`) of **Facilities & Experiences** + **Nearby Kandy Attractions** with exact km distances; detail page features floating `"Back to All Experiences"` pill + thumbnail switcher dock.
6. **`/gallery`:** Category filter pills (`All`, `Rooms`, `Property`, `Dining`, `Surroundings`) + responsive architectural photo grid + Portal fullscreen lightbox with keyboard/swipe navigation.
7. **`/contact`:** Photo-backdrop atmospheric hero card + Contact Details + DB-backed **Enquiry Form** (saved to Admin Enquiries inbox + triggers staff email notification) + interactive Google Maps iframe + Arrival Directions + Nearby Attractions + FAQ.
8. **`/book`:** Full 4-Step Interactive Direct Booking Engine (detailed in Section 8).
9. **`/privacy-policy` & `/terms-and-conditions`:** Full CMS-editable legal pages (plus HTTP `301` redirect from `/policies` → `/terms-and-conditions` and `/rooms` → `/accommodation`).

---

## 7. Database Schema & Data Model (PostgreSQL 16 + Prisma)

Every single configurable item, room unit, pricing rule, booking snapshot, iCal feed, and CMS section lives in PostgreSQL.

### 7.1 Identity, Security & Audit
- **`User`**: `id` (UUID), `email` (unique), `passwordHash` (Argon2id), `name`, `role` (`SUPER_ADMIN | STAFF`), `isActive`, `lastLoginAt`, `createdAt`, `updatedAt`.
- **`RefreshToken`**: `id`, `userId` (FK), `tokenHash`, `userAgent`, `expiresAt`, `revokedAt`, `createdAt`.
- **`AuditLog`**: `id`, `userId` (FK nullable), `action` (e.g. `BOOKING_APPROVED`, `PRICE_UPDATED`, `ICAL_SYNCED`, `API_KEY_CREATED`), `entityType`, `entityId`, `beforeJson`, `afterJson`, `ipAddress`, `createdAt`.

### 7.2 Global Settings & CMS (Zero Hardcoding)
- **`SiteSetting`** (key-value typed store or singleton structured config table with versioned JSON columns + typed top-level columns for hot paths):
  - *Identity:* `propertyName`, `tagline`, `address`, `elevationLabel`, `establishedYear`, `phoneLandline`, `phoneMobile`, `whatsappNumber`, `email`, `googleMapsEmbedUrl`, `latitude`, `longitude`, `socialLinksJson` (`facebook`, `instagram`, `tiktok`, `tripadvisor`, `bookingComPropertyUrl`, `airbnbUrl`, `expediaUrl`).
  - *Operations & Booking Rules:* `timezone` (default `Asia/Colombo`), `checkInTime` (default `14:00`), `checkOutTime` (default `11:00`), `sameDayCutoffHour` (default `9`), `minNights` (default `1`), `maxNights` (default `30`), `pendingHoldHours` (default `24`), `maxActivePendingPerGuest` (int, default `2`), `includePendingInIcalExport` (boolean, default `true`), `icalPollIntervalMinutes` (default `10`), `turnstileSiteKey` (nullable), `turnstileSecretEncrypted` (nullable).
  - *Dual-Toggle Controls:* `directBookingEnabled` (boolean, default `true` — proposal Section 3.4 master switch), `otaLinksAdminEnabled` (boolean, default `true` — admin master switch for showing optional OTA/Booking.com toggle to guests), `otaFallbackEnabled` (boolean, default `true`), `otaFallbackFailureThreshold` (int, default `5` consecutive sync failures).
  - *Pricing, Child & Currency Rules:* `enableResidentTier` (boolean, default `true`), `usdToLkrRate` (Decimal, e.g. `320.00`), `residentServiceChargePct` (Decimal, default `10.00`), `internationalServiceChargePct` (Decimal, default `0.00`), `freeChildMaxAge` (int, default `5` — stays free in existing bedding, does not trigger extra-guest room charge), `childMealDiscountMaxAge` (int, default `12`), `childMealDiscountPct` (Decimal, default `50.00`), `extraChildBedRateUsd` (Decimal, default `15.00`), `extraChildBedRateLkr` (Decimal, default `4500.00`).
  - *Templates:* `whatsappConfirmTemplate`, `whatsappDeclineTemplate`, `whatsappGuestInquiryTemplate`, `emailBookingReceivedSubject/Body`, `emailBookingApprovedSubject/Body`, `emailBookingDeclinedSubject/Body`.
  - *Theme & SEO:* `themeTokensJson` (Hanthana Mist & Tea-Canopy defaults), `defaultMetaTitle`, `defaultMetaDescription`, `defaultOgImageId` (FK `MediaAsset`), `ga4MeasurementId`, `gscVerificationToken`.
- **`CmsPage`**: `id`, `slug` (unique: `home`, `about`, `accommodation`, `experiences`, `gallery`, `contact`, `book`, `privacy-policy`, `terms-and-conditions`, `booking-terms`), `metaTitle`, `metaDescription`, `ogImageId`, `updatedAt`.
- **`CmsSection`**: `id`, `pageId` (FK), `sectionKey` (e.g. `hero`, `outside_bento`, `dining`, `day_timeline`, `heritage_story`, `arrival`, `pre_footer`, `legal_body`), `sortOrder`, `isVisible`, `contentJson` (strictly validated per `sectionKey` via Zod schemas in `packages/shared`), `updatedAt`.
- **`Experience`**: `id`, `slug` (unique), `title`, `subtitle`, `category` (`FACILITY | EXPERIENCE`), `summary`, `descriptionMarkdown`, `durationLabel`, `priceNote`, `heroImageId`, `galleryImageIds` (UUID[]), `sortOrder`, `isPublished`, `metaTitle`, `metaDescription`.
- **`Attraction`**: `id`, `name`, `distanceKm` (Decimal), `driveTimeLabel`, `description`, `imageId`, `sortOrder`, `isPublished`.
- **`GalleryItem`**: `id`, `mediaAssetId` (FK), `category` (`PROPERTY | ROOMS | DINING | SURROUNDINGS`), `caption`, `sortOrder`, `isFeatured`, `isPublished`.
- **`Testimonial`**: `id`, `guestName`, `originCountry`, `sourceLabel` (e.g. `Direct`, `Booking.com`, `TripAdvisor`, `Facebook`), `roomLabel`, `rating` (1–5), `quote`, `avatarMediaId`, `sortOrder`, `isPublished`.
- **`FaqItem`**: `id`, `pageScope` (`HOME | BOOKING | CONTACT`), `question`, `answer`, `sortOrder`, `isPublished`.
- **`MediaAsset`**: `id`, `originalFilename`, `storagePath` (WebP main), `thumbPath` (WebP 480w), `mediumPath` (WebP 1200w), `mimeType`, `width`, `height`, `sizeBytes`, `altText`, `uploadedById`, `createdAt`.

### 7.3 Rooms, Multi-Unit Inventory & Pricing
- **`RoomCategory`**:
  - `id`, `slug` (unique), `name`, `badgeLabel` (e.g. `SUITE`, `ROOM`), `shortDescription`, `fullDescription`, `sizeSqm`, `bedConfig`, `viewLabel`, `amenitiesJson` (array of `{ iconKey, label }`), `includedPerksJson` (e.g. `Welcome Drinks`, `Breakfast`, `WiFi`).
  - **International (USD) Tier Fields:** `intlBaseRateUsd` (Decimal), `intlBaseGuests` (int), `intlMaxGuests` (int), `intlExtraGuestRateUsd` (Decimal), `intlDefaultMealPlanId` (FK `MealPlan` nullable — e.g., BB included).
  - **Sri Lankan Resident (LKR) Tier Fields:** `localBaseRateLkr` (Decimal), `localBaseGuests` (int), `localMaxGuests` (int), `localExtraGuestRateLkr` (Decimal), `localDefaultMealPlanId` (FK `MealPlan` nullable — e.g., Room Only).
  - **OTA & Visibility:** `bookingComUrl` (nullable), `otaToggleEnabled` (boolean, default `true`), `featuredImageId`, `galleryImageIds` (UUID[]), `sortOrder`, `isPublished`, `metaTitle`, `metaDescription`.
- **`RoomUnit`** (Individual physical rooms inside a category):
  - `id`, `categoryId` (FK `RoomCategory`), `unitCode` (e.g. `DLX-101`), `displayName` (e.g. `Deluxe Double #1`), `floorLabel`, `notes`, `isActive` (boolean — inactive rooms are excluded from public inventory), `directBookingPaused` (boolean, default `false` — per-unit safety fallback isolation if its iCal feed repeatedly fails), `createdAt`.
- **`IcalExportFeed`** (Supports both Spoke and Hub-mode export per `RoomUnit` with zero echo loops):
  - `id`, `roomUnitId` (FK `RoomUnit`), `channelLabel` (e.g. `Default`, `Booking.com`, `Airbnb`, `Expedia`), `exportToken` (cryptographically random 32-byte hex, rotatable in Admin), `excludeImportFeedId` (FK `IcalImportFeed` nullable — when set, exports local bookings/holds/manual blocks PLUS *other* channels' imported blocks, excluding only this channel's own imports so OTAs stay synced with each other without infinite echo loops!), `includeOtherOtaBlocks` (boolean, default `true`), `isActive`, `lastPolledAt`, `createdAt`.
- **`RateOverride`** (Seasonal / weekend / holiday pricing rules):
  - `id`, `categoryId` (FK `RoomCategory`), `name` (e.g. `Esala Perahera Peak`), `startDate` (`DATE`), `endDate` (`DATE`), `tier` (`INTERNATIONAL | RESIDENT`), `nightlyRate` (Decimal), `extraGuestRate` (Decimal nullable), `minNights` (int nullable), `priority` (int), `isActive`.
- **`MealPlan`**:
  - `id`, `code` (`RO | BB | HB | FB`), `name`, `description`, `applicableTier` (`BOTH | RESIDENT | INTERNATIONAL`), `pricePerAdultPerNightUsd` (Decimal), `pricePerAdultPerNightLkr` (Decimal), `childDiscountPct` (Decimal, default `50`), `isActive`, `sortOrder`.
- **`ExtraService`** (Step 3 optional add-ons):
  - `id`, `slug`, `name`, `category` (`ACTIVITY | TRANSPORT | ROOM_EXTRA`), `description`, `pricingMode` (`PER_STAY | PER_NIGHT | PER_GUEST | PER_GUEST_PER_NIGHT`), `priceUsd` (Decimal), `priceLkr` (Decimal), `applyServiceCharge` (boolean, default `false`), `requiresNotes` (boolean — e.g. flight/pickup location), `supportsReturnOption` (boolean — e.g. return transfer doubles fare), `imageId`, `isActive`, `sortOrder`.
- **`PromoCode`**:
  - `id`, `code` (unique, case-insensitive), `description`, `discountType` (`PERCENT | FIXED_USD | FIXED_LKR`), `discountValue` (Decimal), `applicableTier` (`BOTH | RESIDENT | INTERNATIONAL`), `validFrom` (`DATE`), `validTo` (`DATE`), `minNights` (int nullable), `maxUses` (int nullable), `usedCount` (int, default `0`), `isActive`.

### 7.4 Guests, Bookings, Blocks & Enquiries
- **`Guest`**: `id`, `fullName`, `email` (indexed), `countryCode` (ISO-2, e.g. `LK`, `GB`), `whatsappNumber`, `notes`, `createdAt`, `updatedAt`.
- **`Booking`**:
  - `id`, `bookingRef` (unique human-readable e.g. `GH-2026-0042`), `guestStatusToken` (HMAC/random token for read-only guest booking lookup URL `/booking/[ref]?token=...`), `guestId` (FK `Guest`), `source` (`DIRECT_WEBSITE | MANUAL_ADMIN | BOOKING_COM | AIRBNB | EXPEDIA | OTHER`), `externalRef` (nullable), `linkedRoomBlockId` (FK `RoomBlock` unique nullable — set when staff promotes an imported OTA iCal `RoomBlock` into a full `Booking` record so future iCal syncs never duplicate or collide with it).
  - `status`: `PENDING | CONFIRMED | DECLINED | CANCELLED | EXPIRED | CHECKED_IN | CHECKED_OUT`.
  - `hasSyncConflict` (boolean, default `false` — flagged if an inbound iCal block overlaps and no sibling unit is free).
  - `checkInDate` (`DATE`), `checkOutDate` (`DATE`), `nights` (int), `adults` (int), `children` (int — ages `freeChildMaxAge+1..childMealDiscountMaxAge`), `infants` (int — ages `0..freeChildMaxAge`, free in existing bedding), `countryCode` (ISO-2), `pricingTier` (`RESIDENT | INTERNATIONAL`), `displayCurrency` (`LKR | USD`).
  - `mealPlanId` (FK nullable), `promoCodeId` (FK nullable), `specialRequests`, `arrivalTimeNote`.
  - **Immutable Quote Snapshot + Explicit Admin Override Support:** `subtotalRooms`, `subtotalExtraGuests`, `subtotalMeals`, `subtotalExtras`, `discountAmount`, `serviceChargeAmount`, `totalAmount`, `exchangeRateUsed`, `priceBreakdownJson` (exact line-item breakdown preserved forever), `manualPriceOverrideAmount` (Decimal nullable — for negotiated walk-in/phone rates), `manualPriceOverrideReason` (nullable, logged to `AuditLog`).
  - **Hold & Lifecycle Timestamps:** `holdExpiresAt` (Timestamp nullable — set on `PENDING`, cleared on `CONFIRMED`/`DECLINED`/`CANCELLED`), `approvedById`, `approvedAt`, `cancelledAt`, `cancellationReason`, `adminInternalNotes`, `createdAt`, `updatedAt`.
- **`BookingRoomAllocation`** (Supports multi-room bookings in a single reservation!):
  - `id`, `bookingId` (FK `Booking`), `roomCategoryId` (FK `RoomCategory`), `roomUnitId` (FK `RoomUnit`), `assignedAdults` (int), `assignedChildren` (int), `assignedInfants` (int), `nightlyBreakdownJson`, `lineTotal`.
  - *Constraint/Index:* Index on `(roomUnitId, bookingId)` for fast overlap scans.
- **`BookingExtra`**: `id`, `bookingId` (FK `Booking`), `extraServiceId` (FK `ExtraService`), `quantity`, `isReturnTrip` (boolean), `scheduledDate` (`DATE` nullable), `notes`, `unitPriceSnapshot`, `lineTotal`.
- **`RoomBlock`** (Unified non-booking blocks: both Manual Admin Blocks and Imported iCal OTA Events):
  - `id`, `roomUnitId` (FK `RoomUnit`), `source` (`MANUAL_ADMIN | ICAL_IMPORT`), `icalFeedId` (FK `IcalImportFeed` nullable), `externalUid` (nullable — iCal `UID` for idempotent upsert/reconciliation), `channelName` (e.g. `Booking.com`, `Airbnb`, `Maintenance`), `summary`, `startDate` (`DATE`), `endDate` (`DATE`, exclusive checkout date per RFC 5545), `createdById` (nullable), `createdAt`, `updatedAt`.
  - *Unique Index:* `(icalFeedId, externalUid)` when `icalFeedId IS NOT NULL`.
- **`Enquiry`** (Contact page enquiries): `id`, `fullName`, `email`, `phone`, `subject`, `message`, `status` (`NEW | REPLIED | ARCHIVED`), `adminNotes`, `createdAt`.

### 7.5 iCal Sync & Channel-Manager-Ready Integrations (Proposal Section 3.4)
- **`IcalImportFeed`**: `id`, `roomUnitId` (FK `RoomUnit`), `channelName` (`BOOKING_COM | AIRBNB | EXPEDIA | AGODA | OTHER`), `label`, `feedUrl`, `isActive`, `lastSyncedAt`, `lastSyncStatus` (`OK | ERROR`), `lastErrorMessage`, `consecutiveFailures` (int, default `0`), `createdAt`.
- **`IcalSyncLog`**: `id`, `icalFeedId` (FK nullable), `roomUnitId` (FK nullable), `trigger` (`CRON | MANUAL`), `status` (`SUCCESS | PARTIAL | ERROR`), `eventsFound`, `blocksCreated`, `blocksUpdated`, `blocksRemoved`, `durationMs`, `errorMessage`, `createdAt`.
- **`ApiKey`** (Proposal Section 3.4 — secure view-once API keys for future channel manager): `id`, `name`, `keyPrefix` (first 8 chars for display), `keyHash` (SHA-256), `scopesJson`, `lastUsedAt`, `revokedAt`, `createdById`, `createdAt`.
- **`ChannelManagerCredential`**: `id`, `providerName` (e.g. `Beds24`), `apiEndpoint`, `encryptedPayload` (AES-256-GCM encrypted using `ENCRYPTION_KEY` env secret; never returned unmasked), `maskedPreview`, `isActive`, `lastTestedAt`, `lastTestStatus`, `updatedAt`.
- **`ChannelRoomMapping`**: `id`, `credentialId` (FK), `roomCategoryId` (FK), `roomUnitId` (FK nullable), `externalRoomId`, `externalRatePlanId`, `isActive`.
- **`ChannelConnectionLog`**: `id`, `credentialId` (FK nullable), `action` (`TEST_CONNECTION | SYNC_ATTEMPT | FALLBACK_TRIGGERED`), `status` (`SUCCESS | FAILURE`), `httpStatus`, `message`, `createdAt`.

---

## 8. Core Domain Algorithms & Business Logic

### 8.0 `/book` 4-Step Wizard UX & Browse-Page Rate Tier Detection
- **Exact 4-Step Wizard Flow** (desktop 2-column form + sticky `Your Request` sidebar; mobile single column + fixed sticky bottom progress/CTA bar `Step X of 4 · $0 today`):
  1. **Step 1 — `Dates, Guests & Country`:** URL query params (`/book?room=<slug>&checkIn=...&checkOut=...&adults=...&children=...&infants=...`) pre-populate selections. Guests pick `adults`, `children` (ages `freeChildMaxAge+1..childMealDiscountMaxAge`), `infants` (`0..freeChildMaxAge`), `Country of residence` (searchable list with dial codes), and dates on the dual-month availability calendar (with expandable per-room unavailable nights list).
  2. **Step 2 — `Rooms & Meal Plan` (+ Optional User OTA Toggle):** Shows all `RoomCategory` cards with live continuous-stay available unit counts (`2 of 3 units available`), capacity checks, multi-room quantity selection (`0..availableUnits`), Meal Plan selector (`RO`/`BB`/`HB`/`FB`), and Promo Code input. When `otaLinksAdminEnabled = true` and a room has `otaToggleEnabled = true` + `bookingComUrl`, displays a clean User Toggle (*"Prefer Booking.com?"*) linking out with pre-filled dates & guest counts.
  3. **Step 3 — `Optional Extras`:** Expandable sections for Activities, Airport/Station Transfers (with return-trip checkbox & flight/pickup notes), and Room Extras—plus a clear **"Skip extras & continue"** button.
  4. **Step 4 — `Your Details & Hold Request`:** Full Name, Country (pre-filled), WhatsApp Number (auto-prefilled country dial code), Email, Arrival Time, Special Requests, scrollable CMS **Booking Terms & Conditions** acceptance → **`Send Booking Request · $0 today`**.
  5. **Post-Submit Confirmation + Read-Only Guest Lookup:** Shows `bookingRef`, 24-hour provisional hold countdown, itemized summary, email sent confirmation, a 1-click **"Message Hotel on WhatsApp"** button, and a signed lookup link (`/booking/[bookingRef]?token=<guestStatusToken>`) also sent in their email so they can check live status (`Pending`/`Confirmed`/`Expired`) anytime.
- **Public Browse-Page Rate Tier Switcher (ISR-Safe):** To preserve 100% static/ISR cacheability on `/`, `/accommodation`, and `/accommodation/[slug]`, Next.js renders both `intlBaseRateUsd` and `localBaseRateLkr` data in the cached payload and provides a lightweight **client-side Resident (LKR) / International (USD) toggle** persisted in `localStorage` (defaulting client-side to Resident if browser timezone is `Asia/Colombo`, otherwise International—with zero GeoIP server overhead).
- **Behavior When `directBookingEnabled = false`:**
  - `POST /api/bookings` rejects submissions with `503 Service Unavailable`.
  - Hero Quick Availability Bar and `/book` stay usable for selecting dates/guests, then route guests cleanly to the room's `bookingComUrl` (or `bookingComPropertyUrl`) with pre-filled parameters (`checkin`, `checkout`, `group_adults`, `group_children`, `no_rooms`). If no Booking.com URL is configured, renders a clean **"Book via WhatsApp / Direct Enquiry"** fallback card so guests never hit a dead end.

### 8.1 Availability, Continuous-Unit & Turnover Handover Math
A night $d$ is occupied for a given active `RoomUnit` $u$ (`isActive = true` AND `directBookingPaused = false`) if and only if there exists either:
1. A `BookingRoomAllocation` for $u$ whose `Booking` has status in `{CONFIRMED, CHECKED_IN}` (or `PENDING` with `holdExpiresAt > NOW()`) AND `checkInDate <= d < checkOutDate`, **OR**
2. A `RoomBlock` for $u$ with `startDate <= d < endDate` (excluding any `RoomBlock` already linked via `Booking.linkedRoomBlockId` so promoted blocks are never double-counted).

Notice the **half-open interval `[start, end)`**:
- Because checkout is `11:00 AM` and check-in is `2:00 PM`, Guest B checking in on Guest A's `checkOutDate` produces **zero overlap** (`[Dec 18, Dec 20)` and `[Dec 20, Dec 22)` do not overlap!).
- **No Mid-Stay Room Switches (Continuous Single-Unit Rule):** A stay `[checkInDate, checkOutDate)` is bookable for $k$ rooms of a category **if and only if** there exist at least $k$ distinct `RoomUnit`s that are **each continuously free** for every single night $d \in [\text{checkInDate}, \text{checkOutDate})$.
- **Dual-Month Calendar Day States (Step 1 of `/book`):**
  - **Past date** or **Today after `sameDayCutoffHour` (`Asia/Colombo`)**: `DISABLED`.
  - **Check-In Selection Mode:** A night $d$ is `AVAILABLE` if at least 1 active `RoomUnit` is free on night $d$; shows partial occupancy badge (`2 left` / `1/3 booked`) when $0 < \text{occupiedUnits}(d) < \text{totalActiveUnits}$; `FULLY_BOOKED` when all active units are occupied.
  - **Dynamic Check-Out Handover Mode:** Once `checkInDate` is selected, for each candidate `checkOutDate` $> \text{checkInDate}$, the calendar checks continuous single-unit availability across `[checkInDate, checkOutDate)` (using the pre-fetched unit interval matrix from `GET /api/availability/calendar`). Let $d_{\max}$ be the **furthest continuous check-out date** achievable by at least one unit (which naturally includes the night a unit becomes occupied at 2:00 PM, turning that date green as **`CHECKOUT_ONLY`** — *"Available for 11:00 AM check-out"*). All dates $> d_{\max}$ are disabled, completely preventing unbookable staggered-unit gaps!

### 8.2 Concurrency-Safe Immediate Hold Allocation & Anti-Abuse Protection
When `POST /api/bookings` is submitted:
1. **Anti-Abuse & Inventory Lockout Guards (Zero-Friction):**
   - Reject if hidden honeypot field is filled or form submitted in `< 2s`.
   - NestJS Throttler enforces max `5` booking attempts per IP per hour.
   - If `turnstileSiteKey` + `turnstileSecretEncrypted` are configured in Admin Settings, verify Cloudflare Turnstile token server-side (inactive when unconfigured so local/Docker setup works out of the box).
   - Enforce **Active Pending Hold Cap**: reject with `429 Too Many Requests` if the guest's `email` or `whatsappNumber` already has `>= SiteSetting.maxActivePendingPerGuest` (default `2`) unexpired `PENDING` holds.
2. Validate payload (dates, min/max nights, capacity across selected rooms, promo code, extras) and recompute authoritative quote on server.
3. Open a **PostgreSQL Transaction** (`READ COMMITTED` + explicit row locking):
   - Lock all active, non-paused `RoomUnit` rows for the requested `RoomCategory` IDs (`SELECT id FROM "RoomUnit" WHERE "categoryId" IN (...) AND "isActive" = true AND "directBookingPaused" = false ORDER BY id FOR UPDATE` — consistent `ORDER BY id` prevents deadlocks!).
   - Re-verify continuous single-unit availability across `[checkInDate, checkOutDate)` inside the lock (including unexpired `PENDING` holds and `RoomBlock` rows).
   - Pick the best free `RoomUnit` per requested room (using **Tetris-pack heuristic**: prefer the unit whose adjacent gap is tightest to minimize calendar fragmentation!).
   - Auto-distribute `adults`, `children`, and `infants` across selected rooms (filling each room's `baseGuests` before extra-guest slots), or honor guest's explicit per-room assignment if provided.
   - If insufficient units remain, roll back cleanly and return `409 Conflict` with updated availability so the UI gently asks the guest to pick another room or dates.
   - Insert `Guest` (upsert by email), `Booking` (`status = PENDING`, `holdExpiresAt = NOW() + pendingHoldHours`, generated `guestStatusToken`), `BookingRoomAllocation` rows, and `BookingExtra` rows; increment `PromoCode.usedCount` if applied.
4. Commit transaction.
5. Outside the transaction: fire **Guest Inquiry Received Email** (including signed status link) + **Staff New Pending Booking Alert Email** asynchronously (failures logged without breaking booking creation), and return `{ bookingRef, guestStatusToken, holdExpiresAt, summary, guestWhatsappLink }`.

### 8.3 Automated Hold Expiry & Admin Mutation Rules
- **Hold Expiry Cron:** Every 5 minutes, NestJS `HoldExpiryService` transitions `PENDING` bookings where `holdExpiresAt <= NOW()` to `EXPIRED`, logs an `AuditLog` entry, decrements `PromoCode.usedCount` if used, and notifies staff/guest via email.
- **Admin Booking Mutations:**
  - Staff may edit `PENDING`/`CONFIRMED` bookings (dates, rooms, guests, assigned `RoomUnit`, extras) inside the same row-locked transaction; the system re-verifies continuous unit availability, updates the price breakdown (or accepts an explicit `manualPriceOverrideAmount` + `manualPriceOverrideReason` for negotiated walk-in/phone stays), and writes `beforeJson`/`afterJson` to `AuditLog`.
  - An `EXPIRED` booking can be re-approved by staff inside the row-locked transaction **only if** its original (or another) `RoomUnit` in that category is still continuously free for those dates.

### 8.4 Server-Side Dual-Tier Pricing Engine (`POST /api/bookings/quote`)
1. Determine `pricingTier`: if `enableResidentTier` is `true` and `countryCode === 'LK'`, use `RESIDENT` (primary currency `LKR`, secondary display `USD` via `usdToLkrRate`); otherwise `INTERNATIONAL` (primary `USD`, secondary `LKR`).
2. **Occupancy & Child Math:**
   - Paying occupants per room = `assignedAdults + assignedChildren` (must be `<= maxGuests`). `assignedInfants` (`0..freeChildMaxAge`) stay free in existing bedding and do not incur extra-guest room fees.
   - For each night $d \in [\text{checkInDate}, \text{checkOutDate})$: check highest-priority active `RateOverride` matching `(categoryId, tier, d)`; fallback to `localBaseRateLkr` or `intlBaseRateUsd`.
   - Extra occupants above `baseGuests`: allocate adults first into `baseGuests`, then children; any overflow adults pay `extraGuestRate` and any overflow children pay `extraChildBedRateUsd`/`Lkr` (configurable in `SiteSetting`).
3. **Meal Plan Delta Math (Handles Mixed-Category Multi-Room Bookings Cleanly):**
   - Each `MealPlan` stores its **full** per-adult-per-night price (`RO = 0`, `BB`, `HB`, `FB`).
   - For each allocated room, look up its category's default included meal plan for the active tier (`intlDefaultMealPlanId` or `localDefaultMealPlanId`, defaulting to `RO`).
   - Chargeable adult meal rate per night for that room = `max(0, selectedMealPlanPrice - includedMealPlanPrice)`. Chargeable child meal rate = `adultMealDelta × (1 - childMealDiscountPct / 100)`. Infants (`0..freeChildMaxAge`) eat free. Selecting `RO` on an International `BB`-included room simply yields `0` meal delta (included breakfast remains included at no surcharge).
4. Apply **Promo Code** discount (validated against `validFrom`, `validTo`, `minNights`, `applicableTier`, `usedCount < maxUses`).
5. Compute **Service Charge** (`residentServiceChargePct` or `internationalServiceChargePct`) on `(Rooms + Extra Guests + Meals - Promo)` (plus any `ExtraService` where `applyServiceCharge = true`).
6. Add **Optional Extras** (`PER_STAY`, `PER_NIGHT`, `PER_GUEST`, `PER_GUEST_PER_NIGHT`, multiplied by `2` if `isReturnTrip = true`).
7. Return exact itemized JSON in both primary and secondary currency.

### 8.5 Two-Way iCal Sync Engine (Hub/Spoke), Conflict Handling & Channel-Manager-Ready API
1. **Per-Channel Export (`GET /api/ical/export/:unitId/:token.ics`):**
   - Looks up active `IcalExportFeed` matching `(roomUnitId, exportToken)` with timing-safe comparison (`404` on mismatch) and updates `lastPolledAt`.
   - Exports all `CONFIRMED`, `CHECKED_IN`, and `MANUAL_ADMIN` blocks—plus `PENDING` holds if `SiteSetting.includePendingInIcalExport === true`—AND if `includeOtherOtaBlocks = true`, re-exports `ICAL_IMPORT` blocks from **other** feeds while **strictly excluding** `excludeImportFeedId` (enabling true **Hub-mode** cross-OTA sync with zero echo loops!).
   - Streams RFC 5545 `text/calendar; charset=utf-8` with `DTSTART;VALUE=DATE:YYYYMMDD`, `DTEND;VALUE=DATE:YYYYMMDD`, stable `UID`, `SUMMARY:Reserved - The Grand Hanthana`, and `Cache-Control: no-cache, no-store`.
2. **Import (`IcalSyncService` — Cron every `icalPollIntervalMinutes` + Manual "Sync Now"):**
   - Fetches each active `IcalImportFeed.feedUrl` (15s timeout, SSRF guard blocking loopback/RFC1918/link-local IPs).
   - Parses `VEVENT` entries, normalizes `DTSTART`/`DTEND` to `YYYY-MM-DD`, ignores historical events ending before yesterday, and reconciles in a transaction: upserts `RoomBlock` by `(icalFeedId, externalUid)` and deletes cancelled `RoomBlock` rows whose `externalUid` disappeared (also flagging any promoted `Booking.linkedRoomBlockId` for staff cancellation review).
   - **Inbound Overlap Conflict Policy:** If a newly imported OTA block overlaps an existing local `CONFIRMED` or `PENDING` booking on `RoomUnit u`:
     1. First attempt automatic reassignment of the local booking to another 100%-free active `RoomUnit` in the same `RoomCategory` (logged to `AuditLog`).
     2. If no free sibling unit exists, **never silently cancel the guest's booking**—store the `RoomBlock`, set `Booking.hasSyncConflict = true`, display a prominent conflict alert banner in Admin, and send an immediate urgent email to `SUPER_ADMIN` + `STAFF`.
   - Records `IcalSyncLog` with counts and duration.
   - **Scoped Automatic Safety Fallback (Proposal Section 4.1.F):** If a feed hits `consecutiveFailures >= otaFallbackFailureThreshold`, emails `SUPER_ADMIN`, logs `FALLBACK_TRIGGERED`, and—if `otaFallbackEnabled = true`—sets `RoomUnit.directBookingPaused = true` on **that affected unit only** (isolating the failure instead of shutting down healthy rooms across the hotel!), until staff resolves/disables the broken feed and passes a manual sync test (or `SUPER_ADMIN` overrides).
3. **Channel-Manager-Ready v1 API Scope (Proposal Section 3.4):**
   - `ApiKey`s authenticate a clean, versioned **Channel-Manager-Ready v1 API scaffold**: `GET /api/v1/cm/ping`, `GET /api/v1/cm/rooms` (returns mapped categories/units), and `GET /api/v1/cm/availability?from=...&to=...` (returns live unit availability), guarded by `ApiKeyGuard` (SHA-256 hash check, scope check, `lastUsedAt` update).
   - `TEST_CONNECTION` in Admin performs an SSRF-safe HTTP `GET`/`HEAD` reachability + auth header probe against the stored `ChannelManagerCredential.apiEndpoint` (10s timeout) and logs HTTP status + latency to `ChannelConnectionLog`. Provider-specific live write adapters (e.g., Beds24 push/pull webhooks) remain cleanly deferred until a provider subscription is activated.

---

## 9. Mobile-First Admin PWA & CMS Editing Flow

### 9.1 Authentication, Explicit RBAC Matrix & Security
- `POST /api/auth/login` verifies Argon2id hash, issues short-lived **Access JWT (15 min)** + rotating **Refresh JWT (7 days)** in `HttpOnly; Secure; SameSite=Lax` cookies.
- Next.js Middleware protects all `/admin/**` routes (except `/admin/login`).
- **Explicit RBAC Boundaries:**
  - **`STAFF` Permitted:** View Dashboard/Overview & Reports; view/approve/decline/cancel/edit bookings (including manual negotiated walk-in price with logged reason); reassign `RoomUnit`; promote imported `RoomBlock` to `Booking`; create manual bookings & manual blocks; reply to contact enquiries; upload/organize media; edit room descriptions/photos, galleries, experiences, attractions, FAQs, testimonials, and CMS copy; trigger manual iCal **"Sync Now"**.
  - **`SUPER_ADMIN` Exclusive:** Edit room base rates, `RateOverride`s, `MealPlan` prices, `ExtraService` prices, `PromoCode`s, service charges, and USD↔LKR exchange rates; add/delete `IcalImportFeed`s & rotate `IcalExportFeed` tokens; manage `ApiKey`s, `ChannelManagerCredential`s, and `ChannelRoomMapping`s; modify global `SiteSetting` toggles & theme tokens; manage `User` staff accounts; inspect `AuditLog`; permanently delete rooms/units.

### 9.2 Phone-First UX Architecture (`apps/web/src/app/(admin)/admin/**`)
- **PWA Manifest (`/admin/manifest.webmanifest`):** Enables 1-tap **"Add to Home Screen"** on iOS/Android with The Grand Hanthana icon and standalone viewport.
- **Navigation:**
  - **Mobile (`< 768px`):** Sticky compact top header + **5-tab Fixed Bottom Bar** (`Home`, `Bookings`, `Calendar`, `Website`, `More`) with `>=48px` tap targets.
  - **Desktop (`>= 1024px`):** Collapsible left sidebar + spacious tables + horizontal multi-unit timeline calendar.
- **Key Workflows on a Phone:**
  1. **Approve / Decline Booking:** Tapping a pending card opens a slide-up **Bottom Sheet** showing full guest/pricing details, assigned `RoomUnit` (re-assignable to another free unit if needed!), hold countdown, and big **`Approve`** / **`Decline`** buttons.
  2. **Post-Approval Dual Confirmation:** Tapping **Approve** immediately updates PostgreSQL, triggers the **automatic confirmation email**, and morphs the bottom sheet to show `✓ Email sent` + a prominent green **`Send WhatsApp Confirmation`** button (`https://wa.me/<digits>?text=<encodedRenderedTemplate>`), opening WhatsApp natively on their phone.
  3. **Quick Walk-in / Manual Block:** Tap `+` on Calendar → pick Room Unit, Date Range, Type (`Manual Booking` or `Maintenance Block`) → Save (immediately reflected in website availability & `.ics` export).
  4. **Edit Any Website Content / Photo:** Open `Website` tab → pick a page (`Home`, `Rooms`, `About`, `Experiences`, `Gallery`, `Contact`, `Policies`, `Settings`) → clean accordion sections with native phone photo upload (`<input type="file" accept="image/*" multiple>`) → NestJS converts uploads via `sharp` into main + medium + thumb WebP files → Up/Down reorder buttons → **Save** → triggers `POST /api/revalidate` on Next.js (`revalidateTag`) so live pages refresh within 1 second.
  5. **Centralized Dashboard Modules (Proposal Section 4.1.C):**
     - *Overview:* Today's arrivals/departures, pending holds count, 30-day occupancy %, source split.
     - *Reservations:* Filter by status/source/date, search by ref or guest, edit/approve/cancel/reassign unit.
     - *Room & Availability Calendar:* Multi-unit visual timeline + manual bookings & blocks.
     - *Guests:* Searchable guest profiles + complete reservation history.
     - *Reports & KPI Semantics:* Date-range CSV-exportable reservation, booking-source, arrivals/departures, occupancy, and revenue summaries.
       - **Multi-Currency Reporting:** Always display **separate LKR and USD totals** alongside a **Normalized Total (in USD and LKR)** computed from each booking's snapshotted `exchangeRateUsed` (never adding LKR and USD blindly).
       - **Occupancy % Formula:** `(CONFIRMED + CHECKED_IN + CHECKED_OUT + non-promoted ICAL_IMPORT room-nights) / (Total Active Unit Nights − MANUAL_ADMIN maintenance block nights)`. Unconfirmed `PENDING` holds are reported separately as *"Provisional Pipeline"* so unapproved inquiries never distort occupancy KPIs.
     - *Integrations & Sync Monitor:* Per-unit 1-tap copy `.ics` Export URL + Rotate Token, OTA `.ics` Import Feeds + "Sync Now" + Logs, plus Proposal Section 3.4 **Channel-Manager-Ready API Keys / Encrypted Credentials / Room Mapping / Test Connection**.

---

## 10. Technical SEO, Analytics & Legacy Migration (Proposal Section 3.6)

- **Dynamic Server Metadata:** Every route generates unique `<title>`, `<meta name="description">`, canonical URL, OpenGraph (`og:title`, `og:description`, `og:image`), and Twitter cards directly from `CmsPage` / `RoomCategory` / `Experience` DB records.
- **Structured Data (JSON-LD):**
  - `Hotel` / `LodgingBusiness` schema on Home & Contact (address, geo coordinates, telephone, priceRange, check-in/out, amenities, sameAs social profiles).
  - `HotelRoom` + `Offer` schema on each `/accommodation/[slug]` page.
  - `FAQPage` schema on FAQ sections.
- **Dynamic Crawl Files:** Next.js App Router `sitemap.ts` (dynamically queries all published pages, rooms, and experiences from NestJS) and `robots.ts` (allows public routes, disallows `/admin` and `/api`).
- **Legacy Redirects (`next.config.ts`):**
  - `301` `/policies` → `/terms-and-conditions`
  - `301` `/rooms` → `/accommodation`
- **Analytics:** Conditional GA4 (`G-XXXX`) script + Google Search Console `<meta name="google-site-verification">` loaded dynamically from `SiteSetting` (zero hardcoded IDs).

---

## 11. Initial Seed Data Strategy (Resolving Live Site Contradictions)

Because the existing `grandhanthana.com` contains conflicting room details and property facts, `apps/api/prisma/seed.ts` will populate clean, realistic initial records based on the verified proposal & homepage data—**100% editable in Admin from day one**:
- Verified Property Address: `No 72/17, Dunumadalawa Road, Hanthana, Kandy, Sri Lanka`, Landline `+94 81 450 5385`, Mobile/WhatsApp `+94 71 023 2344`, Email `info@grandhanthana.com`, Google Maps coords `7.2804565, 80.6276856`.
- **6 Room Categories** seeded with 1 initial physical `RoomUnit` each (and staff can add Unit #2, #3, etc. inside any category in 2 taps in Admin!):
  1. Grand Deluxe Family Suite (`55 sqm`, Intl `\$130`, Local `LKR 35,000`)
  2. Deluxe Double Room (`35 sqm`, Intl `\$75`, Local `LKR 22,000`)
  3. Superior Double Room (`26 sqm`, Intl `\$60`, Local `LKR 17,000`)
  4. Standard Family Room (`40 sqm`, Intl `\$85`, Local `LKR 25,000`)
  5. Twin Brown Room (`32 sqm`, Intl `\$70`, Local `LKR 20,000`)
  6. Twin Non-View Room (`28 sqm`, Intl `\$65`, Local `LKR 18,000`)
- Seeded Meal Plans (`RO`, `BB`, `HB`, `FB`), sample Extra Services (BIA Airport Transfer, Kandy Station Pickup, Guided Hanthana Peak Hike, Extra Bed), 5 Facilities/Experiences, 8 Nearby Kandy Attractions, 3 Testimonials, FAQs, complete Privacy Policy, Terms & Conditions, and Booking Terms.
- Default `SUPER_ADMIN` seeded from `SEED_ADMIN_EMAIL` / `SEED_ADMIN_PASSWORD` environment variables (never hardcoded weak passwords in production).

---

## 12. Decisions Made vs. Left to the Builder

### Decided by Client
- Direct website booking as primary flow (inquiry/provisional hold, no payment gateway) + immediate hold on pending bookings.
- Automatic email confirmation + 1-click pre-filled WhatsApp confirmation (`wa.me`).
- Two-way iCal (`.ics`) calendar sync + multi-unit room categories (`RoomCategory` → multiple `RoomUnit`s).
- Dual Admin toggle + User toggle for optional Booking.com/OTA links.
- Stack: Next.js frontend + NestJS backend + Database deployed on VPS with Docker (Approach 1: Monorepo Modular Monolith).
- Design system: `atheria-day.kinma.studio` visual grammar adapted to a **Hanthana Mist & Tea-Canopy** palette.
- Booking UX: `bakersreservelk.com/book` 4-step flow + separate Sri Lankan Resident (LKR) vs. International (USD) pricing tiers.
- Full mobile-first Admin Panel capable of editing anything on the site from a phone.

### Architect Calls (Flagged for Your Review)
- **PostgreSQL 16 + Prisma ORM** chosen as the relational DB for row-level `FOR UPDATE` locking and strict schema migrations.
- **Caddy 2** chosen over manual Nginx + Certbot because Caddy provides zero-config automatic Let's Encrypt HTTPS and clean same-origin routing (`/api/*` + `/uploads/*` + `/*`).
- **Same-origin routing** for Next.js and NestJS so iOS Safari PWA admin cookies work reliably without third-party cookie restrictions.
- **Next.js Route Groups (`(public)` + `(admin)`)** + **PWA manifest** + **on-demand `revalidateTag`** + **client-side Resident/International switcher on public browse pages** (preserving 100% ISR caching with zero GeoIP complexity).
- **Per-Channel `IcalExportFeed` (Hub-Mode Sync):** Enables cross-OTA calendar propagation without echo loops; inbound OTA conflicts try sibling-unit auto-reassignment first and otherwise flag a prominent Admin conflict alert without ever silently cancelling a guest's booking; staff can promote an imported `RoomBlock` into a `Booking` record without sync duplication.
- **Continuous Single-Unit Availability:** Disallows mid-stay room switches on the booking calendar so staggered multi-unit bookings never create unbookable phantom dates.
- **Child & Meal Plan Math:** Children `0..5` stay/eat free; `6..12` use configurable extra-bed & 50% meal discount rules; `MealPlan` stores full prices and server computes upgrade delta (`max(0, selected - included)`) per room so mixed-category bookings work cleanly.
- **Anti-Abuse on `$0 Today` Holds:** Honeypot + IP throttling + max `2` active pending holds per email/phone + optional Cloudflare Turnstile keys in Admin Settings.
- **Scoped Safety Fallback:** Repeated iCal sync failures pause direct booking only on the affected `RoomUnit` (never shutting down healthy rooms across the hotel); when `directBookingEnabled = false`, flows gracefully to Booking.com (or WhatsApp fallback if unconfigured).
- **Read-Only Guest Status Page:** Signed lookup URL (`/booking/[ref]?token=...`) in guest emails so guests can view status & tap WhatsApp without an account.
- **Argon2id** password hashing + **AES-256-GCM** encryption for stored Channel Manager credentials + **SSRF guard** on iCal URL fetching + **explicit `STAFF` vs `SUPER_ADMIN` RBAC** + **dual-currency normalized reporting**.
- **Default 24-hour pending hold** + **default 10-minute iCal poll** + **default `Include Pending Holds in iCal Export = true`** (all configurable in Admin Settings) + initial seeded LKR rates editable in Admin.

### Left to the Builder (Implementation Phase)
- Exact NestJS controller route parameter validation pipes, DTO class structures, and Prisma migration filenames.
- Component decomposition inside `apps/web/src/components` and exact CSS/Tailwind utility implementation of the design tokens.
- Unit, integration, and E2E verification test file structure (must verify concurrency locking, continuous single-unit + turnover checkout-day availability, dual-tier pricing math, iCal hub export/import round-trip & conflict flagging, auth/RBAC, and responsive mobile layout).

---

## 13. Proposal Traceability Matrix (`PP-QOT120011026.pdf`)

Every deliverable from `PP-QOT120011026.pdf` is explicitly accounted for inside this specification (zero unlisted external requirements):

| Proposal Section | Requirement | Where Addressed in This Spec |
|---|---|---|
| **3.1 & 3.2** | Premium responsive design, 7 main pages, individual room URLs, Privacy Policy & Terms | Sections 6.1–6.4 (`/`, `/about`, `/accommodation`, `/accommodation/[slug]`, `/experiences`, `/gallery`, `/contact`, `/book`, `/privacy-policy`, `/terms-and-conditions`) |
| **3.3** | Booking calendar on Home, Accommodation, Room pages & Book Now + configurable Booking.com links | Sections 6.4 & 8.0 (Upgraded to direct booking primary + dual Admin & User Booking.com toggle with pre-filled params) |
| **3.4** | Channel-manager-ready structure, Integrations page, view-once API keys, encrypted credentials, room/rate mapping, connection test/logs, booking toggle | Sections 7.5 & 8.5 (`ApiKey`, `ChannelManagerCredential`, `ChannelRoomMapping`, `ChannelConnectionLog`, `/api/v1/cm/*` scaffold, `directBookingEnabled`) |
| **3.5** | Non-technical responsive Admin Panel (desktop/tablet/mobile) for content, rooms, photos, gallery, facilities, links | Section 9 (Mobile-first Admin PWA + full CMS + WebP media uploads + instant ISR revalidation) |
| **3.6** | Technical SEO, URLs, meta, image alt, sitemap, robots, canonicals, JSON-LD, redirects, GA4, GSC | Section 10 |
| **4.1–4.2 & 6.2** | Direct website booking, OTA sync, 6-module centralized dashboard, email notifications, activation & safety fallback | Sections 7.3–7.5, 8.0–8.5, 9.2 (Direct booking + two-way Hub iCal sync + 6 dashboard modules + email + 1-click WhatsApp + scoped safety fallback) |
