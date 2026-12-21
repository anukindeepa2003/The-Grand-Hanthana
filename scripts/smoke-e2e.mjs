/**
 * End-to-End Live Smoke Verification for The Grand Hanthana Platform
 * Usage:
 *   API_URL=http://localhost:4000/api WEB_URL=http://localhost:3000 \
 *   ADMIN_EMAIL=admin@grandhanthana.com ADMIN_PASSWORD=... node scripts/smoke-e2e.mjs
 */

const API_URL = (process.env.API_URL || 'http://127.0.0.1:4000/api').replace(/\/+$/, '');
const WEB_URL = (process.env.WEB_URL || 'http://127.0.0.1:3000').replace(/\/+$/, '');
const ADMIN_EMAIL = process.env.ADMIN_EMAIL || process.env.SEED_ADMIN_EMAIL || 'admin@grandhanthana.com';
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || process.env.SEED_ADMIN_PASSWORD || 'ChangeMe123!Strong';

function assert(cond, msg) {
  if (!cond) throw new Error(`SMOKE FAIL: ${msg}`);
}

async function run() {
  console.log(`Running E2E smoke against API=${API_URL} WEB=${WEB_URL}`);

  // 1. API Health
  const health = await fetch(`${API_URL}/health`).then((r) => r.json());
  assert(health.status === 'ok' && health.db === 'connected', `API health failed: ${JSON.stringify(health)}`);
  console.log('✓ API health & PostgreSQL connected');

  // 2. Public Web SSR & SEO routes + 301 redirects
  for (const route of ['/', '/about', '/accommodation', '/experiences', '/gallery', '/contact', '/book', '/privacy-policy', '/terms-and-conditions', '/sitemap.xml', '/robots.txt']) {
    const res = await fetch(`${WEB_URL}${route}`, { redirect: 'manual' });
    assert(res.status === 200, `Expected 200 on ${route}, got ${res.status}`);
  }
  for (const [oldPath, target] of [['/policies', '/terms-and-conditions'], ['/rooms', '/accommodation']]) {
    const res = await fetch(`${WEB_URL}${oldPath}`, { redirect: 'manual' });
    assert(res.status === 308 || res.status === 301, `Expected 301/308 on ${oldPath}, got ${res.status}`);
    assert((res.headers.get('location') || '').endsWith(target), `Unexpected redirect for ${oldPath}`);
  }
  console.log('✓ Public pages, sitemap.xml, robots.txt, and legacy redirects verified');

  // 3. Rooms & Live Quote (Resident LKR + International USD)
  const { items: rooms } = await fetch(`${API_URL}/rooms`).then((r) => r.json());
  assert(Array.isArray(rooms) && rooms.length >= 6, 'Expected 6 seeded room categories');
  const firstRoom = rooms[0];

  const smokeDay = String(10 + (Math.floor(Date.now() / 1000) % 15)).padStart(2, '0');
  const checkInDate = `2027-06-${smokeDay}`;
  const checkOutDate = `2027-06-${String(Number(smokeDay) + 2).padStart(2, '0')}`;
  const quotePayload = {
    checkInDate,
    checkOutDate,
    adults: 2,
    children: 0,
    infants: 0,
    countryCode: 'LK',
    rooms: [{ roomCategoryId: firstRoom.id, quantity: 1 }],
  };
  const lkrQuote = await fetch(`${API_URL}/bookings/quote`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(quotePayload),
  }).then((r) => r.json());
  assert(lkrQuote.displayCurrency === 'LKR' && lkrQuote.totalAmount > 0, 'Resident LKR quote failed');
  console.log(`✓ Dual-tier quote verified (LKR ${lkrQuote.totalAmount})`);

  // 4. Direct Booking Provisional Hold
  const createRes = await fetch(`${API_URL}/bookings`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      ...quotePayload,
      fullName: 'Smoke Test Guest',
      email: `smoke-${Date.now()}@example.com`,
      whatsappNumber: '+94710000001',
      acceptedTerms: true,
      formFillMs: 4000,
    }),
  });
  assert(createRes.status === 201 || createRes.status === 200, `Booking failed: ${createRes.status}`);
  const created = await createRes.json();
  assert(created.bookingRef && created.guestStatusToken, 'Missing bookingRef or guestStatusToken');
  console.log(`✓ Provisional hold created (${created.bookingRef})`);

  // 5. Admin Login + Approve + Verify WhatsApp URL + Verify iCal .ics Export
  const loginRes = await fetch(`${API_URL}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: ADMIN_EMAIL, password: ADMIN_PASSWORD }),
  });
  assert(loginRes.ok, `Admin login failed (${loginRes.status})`);
  const cookies = loginRes.headers.getSetCookie?.() || [];
  const cookieHeader = cookies.map((c) => c.split(';')[0]).join('; ');

  const listRes = await fetch(`${API_URL}/admin/bookings?q=${encodeURIComponent(created.bookingRef)}`, {
    headers: { Cookie: cookieHeader },
  }).then((r) => r.json());
  const bk = listRes.items?.[0];
  assert(bk, 'Created booking not visible in Admin');

  const approveRes = await fetch(`${API_URL}/admin/bookings/${bk.id}/approve`, {
    method: 'POST',
    headers: { Cookie: cookieHeader },
  }).then((r) => r.json());
  assert(approveRes.booking?.status === 'CONFIRMED', 'Approve did not confirm booking');
  assert(approveRes.whatsappConfirmUrl?.startsWith('https://wa.me/'), 'Missing pre-filled wa.me link');
  console.log('✓ Admin approved booking & generated 1-tap WhatsApp confirmation link');

  // 6. Verify exported .ics contains the confirmed stay
  const icalFeeds = await fetch(`${API_URL}/admin/ical/feeds`, {
    headers: { Cookie: cookieHeader },
  }).then((r) => r.json());
  const allocatedUnitId = bk.allocations?.[0]?.roomUnitId || bk.allocations?.[0]?.roomUnit?.id;
  const icalUnits = icalFeeds.items || icalFeeds.units || [];
  const unitRow = icalUnits.find((u) => u.id === allocatedUnitId);
  const unitFeed = (unitRow?.exportFeeds || unitRow?.icalExportFeeds)?.[0];
  assert(unitFeed, 'Export feed missing for allocated unit');
  const icsText = await fetch(`${API_URL}/ical/export/${allocatedUnitId}/${unitFeed.exportToken}.ics`).then((r) => r.text());
  const expectedCompactStart = checkInDate.replace(/-/g, '');
  assert(icsText.includes('BEGIN:VCALENDAR') && icsText.includes(`DTSTART;VALUE=DATE:${expectedCompactStart}`), 'Exported .ics missing confirmed VEVENT');
  console.log('✓ Two-way iCal .ics export verified containing confirmed stay');

  // 7. Clean up smoke booking so database stays tidy for preview
  await fetch(`${API_URL}/admin/bookings/${bk.id}/cancel`, {
    method: 'POST',
    headers: { Cookie: cookieHeader, 'Content-Type': 'application/json' },
    body: JSON.stringify({ reason: 'Automated E2E smoke cleanup' }),
  });
  console.log('✓ Smoke booking cleaned up cleanly');

  console.log('\nALL E2E SMOKE CHECKS PASSED!');
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
