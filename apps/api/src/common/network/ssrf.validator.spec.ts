import dns from 'node:dns';
import { BadRequestException } from '@nestjs/common';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { SsrfValidator } from './ssrf.validator';

function mockDnsLookup(
  records: Array<{ address: string; family: number }>,
) {
  return vi
    .spyOn(dns.promises, 'lookup')
    .mockResolvedValueOnce(
      records as unknown as Awaited<ReturnType<typeof dns.promises.lookup>>,
    );
}

function mockDnsLookupPersistent(
  records: Array<{ address: string; family: number }>,
) {
  return vi
    .spyOn(dns.promises, 'lookup')
    .mockResolvedValue(
      records as unknown as Awaited<ReturnType<typeof dns.promises.lookup>>,
    );
}

describe('SsrfValidator', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('isPrivateIp', () => {
    it('identifies private, loopback, link-local, CGNAT, unspecified, and ULA IPv4/IPv6 ranges', () => {
      const blocked = [
        '127.0.0.1',
        '127.255.255.254',
        '10.0.0.1',
        '10.255.0.5',
        '172.16.0.1',
        '172.31.255.255',
        '192.168.0.1',
        '192.168.1.50',
        '169.254.169.254',
        '100.64.0.1',
        '100.127.255.254',
        '0.0.0.0',
        '0.10.20.30',
        '::1',
        '::',
        'fc00::1',
        'fd12:3456:789a::1',
        'fe80::1',
        'fe80::1%eth0',
        '::ffff:127.0.0.1',
        '::ffff:10.0.0.5',
        '::ffff:169.254.169.254',
        '::ffff:192.168.1.10',
        '::ffff:7f00:1',
        '0:0:0:0:0:ffff:127.0.0.1',
      ];

      for (const ip of blocked) {
        expect(SsrfValidator.isPrivateIp(ip), `Expected ${ip} to be private`).toBe(true);
      }
    });

    it('allows public IPv4 and IPv6 addresses', () => {
      const allowed = [
        '93.184.216.34',
        '1.1.1.1',
        '8.8.8.8',
        '172.15.255.255',
        '172.32.0.1',
        '100.63.255.255',
        '100.128.0.1',
        '2606:2800:220:1:248:1893:25c8:1946',
        '::ffff:8.8.8.8',
      ];

      for (const ip of allowed) {
        expect(SsrfValidator.isPrivateIp(ip), `Expected ${ip} to be public`).toBe(false);
      }
    });
  });

  describe('assertSafeUrl', () => {
    it('rejects private/loopback literals, localhost, .local/.internal, and non-HTTP(S) schemes', async () => {
      const lookupSpy = vi.spyOn(dns.promises, 'lookup');
      const rejectedUrls = [
        'http://127.0.0.1:4000',
        'http://localhost:5432',
        'http://sub.localhost/feed.ics',
        'http://printer.local/cal.ics',
        'http://metadata.google.internal/computeMetadata/v1/',
        'http://169.254.169.254/latest/meta-data',
        'http://10.0.0.5',
        'http://172.16.10.5',
        'http://192.168.1.10',
        'http://100.64.1.20',
        'http://0.0.0.0:8080',
        'http://[::1]:8080',
        'http://[::ffff:127.0.0.1]/feed.ics',
        'http://[fc00::1]/feed.ics',
        'http://[fe80::1]/feed.ics',
        'file:///etc/passwd',
        'ftp://example.com/feed.ics',
        'not-a-valid-url',
      ];

      for (const rawUrl of rejectedUrls) {
        await expect(
          SsrfValidator.assertSafeUrl(rawUrl),
          `Expected ${rawUrl} to be rejected`,
        ).rejects.toThrow(BadRequestException);
      }

      expect(lookupSpy).not.toHaveBeenCalled();
    });

    it('rejects hostnames that resolve via DNS to any private IP (including mixed DNS responses)', async () => {
      mockDnsLookup([
        { address: '93.184.216.34', family: 4 },
        { address: '127.0.0.1', family: 4 },
      ]);

      await expect(
        SsrfValidator.assertSafeUrl('https://rebind.example.com/calendar.ics'),
      ).rejects.toThrow(BadRequestException);

      mockDnsLookup([
        { address: '::ffff:10.0.0.8', family: 6 },
      ]);

      await expect(
        SsrfValidator.assertSafeUrl('https://v6rebind.example.com/calendar.ics'),
      ).rejects.toThrow(BadRequestException);
    });

    it('accepts a public HTTPS URL resolving strictly to public IPs', async () => {
      mockDnsLookup([{ address: '93.184.216.34', family: 4 }]);

      const parsed = await SsrfValidator.assertSafeUrl(
        'https://admin.booking.com/hotel/hanthana/export.ics',
      );

      expect(parsed).toBeInstanceOf(URL);
      expect(parsed.hostname).toBe('admin.booking.com');
      expect(parsed.protocol).toBe('https:');
    });
  });

  describe('safeFetch', () => {
    it('validates redirect targets and blocks redirects into private metadata IPs without fetching them', async () => {
      mockDnsLookupPersistent([{ address: '93.184.216.34', family: 4 }]);

      const fetchMock = vi.fn().mockResolvedValueOnce(
        new Response(null, {
          status: 302,
          headers: { location: 'http://169.254.169.254/latest/meta-data' },
        }),
      );
      vi.stubGlobal('fetch', fetchMock);

      await expect(
        SsrfValidator.safeFetch('https://calendar.example.com/redirect.ics'),
      ).rejects.toThrow(BadRequestException);

      expect(fetchMock).toHaveBeenCalledTimes(1);
      expect(fetchMock).toHaveBeenCalledWith(
        'https://calendar.example.com/redirect.ics',
        expect.objectContaining({ redirect: 'manual' }),
      );
    });

    it('follows up to 3 validated public redirects and rejects exceeding hop limit', async () => {
      mockDnsLookupPersistent([{ address: '93.184.216.34', family: 4 }]);

      const fetchMock = vi
        .fn()
        .mockResolvedValueOnce(
          new Response(null, {
            status: 302,
            headers: { location: 'https://cdn.example.com/hop1.ics' },
          }),
        )
        .mockResolvedValueOnce(new Response('BEGIN:VCALENDAR\r\nEND:VCALENDAR', { status: 200 }));
      vi.stubGlobal('fetch', fetchMock);

      const okRes = await SsrfValidator.safeFetch('https://calendar.example.com/start.ics');
      expect(okRes.status).toBe(200);
      expect(fetchMock).toHaveBeenCalledTimes(2);

      const loopFetchMock = vi.fn().mockImplementation(() =>
        Promise.resolve(
          new Response(null, {
            status: 302,
            headers: { location: 'https://calendar.example.com/next.ics' },
          }),
        ),
      );
      vi.stubGlobal('fetch', loopFetchMock);

      await expect(
        SsrfValidator.safeFetch('https://calendar.example.com/loop.ics'),
      ).rejects.toThrow(BadRequestException);
      expect(loopFetchMock).toHaveBeenCalledTimes(4);
    });
  });
});
