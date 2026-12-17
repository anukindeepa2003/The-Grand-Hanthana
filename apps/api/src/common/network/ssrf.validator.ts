import dns from 'node:dns';
import http from 'node:http';
import https from 'node:https';
import net from 'node:net';
import { Readable } from 'node:stream';
import { BadRequestException } from '@nestjs/common';

const NATIVE_FETCH = globalThis.fetch;

interface ResolvedSafeTarget {
  url: URL;
  addresses: Array<{ address: string; family: number }>;
}

const ALLOWED_PROTOCOLS = new Set(['http:', 'https:']);
const BLOCKED_HOST_SUFFIXES = [
  '.localhost',
  '.local',
  '.internal',
  '.localdomain',
];
const BLOCKED_EXACT_HOSTS = new Set([
  'localhost',
  'ip6-localhost',
  'ip6-loopback',
  'metadata.google.internal',
]);

const DEFAULT_TIMEOUT_MS = 10_000;
const DEFAULT_MAX_REDIRECTS = 3;

export interface SafeFetchOptions extends RequestInit {
  timeoutMs?: number;
  maxRedirects?: number;
}

function isPrivateIpv4Tuple(a: number, b: number, c: number, d: number): boolean {
  if (
    [a, b, c, d].some(
      (octet) => !Number.isInteger(octet) || octet < 0 || octet > 255,
    )
  ) {
    return true;
  }

  // 0.0.0.0/8 (unspecified / "this network")
  if (a === 0) return true;
  // 10.0.0.0/8 (RFC 1918)
  if (a === 10) return true;
  // 100.64.0.0/10 (CGNAT)
  if (a === 100 && b >= 64 && b <= 127) return true;
  // 127.0.0.0/8 (loopback)
  if (a === 127) return true;
  // 169.254.0.0/16 (link-local & cloud metadata)
  if (a === 169 && b === 254) return true;
  // 172.16.0.0/12 (RFC 1918)
  if (a === 172 && b >= 16 && b <= 31) return true;
  // 192.0.0.0/24 (IETF protocol assignments)
  if (a === 192 && b === 0 && c === 0) return true;
  // 192.168.0.0/16 (RFC 1918)
  if (a === 192 && b === 168) return true;
  // 198.18.0.0/15 (benchmarking / internal)
  if (a === 198 && (b === 18 || b === 19)) return true;
  // 224.0.0.0/4 (multicast, reserved & broadcast)
  if (a >= 224) return true;

  return false;
}

function parseIpv4Octets(ip: string): [number, number, number, number] | null {
  const parts = ip.split('.');
  if (parts.length !== 4) {
    return null;
  }
  const nums = parts.map((p) => (/^\d{1,3}$/.test(p) ? Number(p) : -1));
  if (nums.some((n) => n < 0 || n > 255)) {
    return null;
  }
  return [nums[0], nums[1], nums[2], nums[3]];
}

function expandIpv6Hextets(rawIpv6: string): number[] | null {
  let addr = rawIpv6;
  const lastColon = addr.lastIndexOf(':');
  if (lastColon !== -1 && addr.slice(lastColon + 1).includes('.')) {
    const tailIpv4 = parseIpv4Octets(addr.slice(lastColon + 1));
    if (!tailIpv4) {
      return null;
    }
    const hi = ((tailIpv4[0] << 8) | tailIpv4[1]).toString(16);
    const lo = ((tailIpv4[2] << 8) | tailIpv4[3]).toString(16);
    addr = `${addr.slice(0, lastColon + 1)}${hi}:${lo}`;
  }

  const doubleColonParts = addr.split('::');
  if (doubleColonParts.length > 2) {
    return null;
  }

  const parseSegment = (segment: string): number[] | null => {
    if (segment === '') {
      return [];
    }
    const pieces = segment.split(':');
    const out: number[] = [];
    for (const piece of pieces) {
      if (!/^[0-9a-fA-F]{1,4}$/.test(piece)) {
        return null;
      }
      out.push(Number.parseInt(piece, 16));
    }
    return out;
  };

  if (doubleColonParts.length === 1) {
    const groups = parseSegment(doubleColonParts[0]);
    return groups && groups.length === 8 ? groups : null;
  }

  const left = parseSegment(doubleColonParts[0]);
  const right = parseSegment(doubleColonParts[1]);
  if (!left || !right) {
    return null;
  }
  const missing = 8 - (left.length + right.length);
  if (missing < 1) {
    return null;
  }

  return [...left, ...new Array<number>(missing).fill(0), ...right];
}

function hextetsToIpv4(hi: number, lo: number): [number, number, number, number] {
  return [(hi >> 8) & 0xff, hi & 0xff, (lo >> 8) & 0xff, lo & 0xff];
}

export class SsrfValidator {
  static isPrivateIp(ip: string): boolean {
    const cleaned = ip.trim().replace(/^\[|\]$/g, '').split('%')[0] ?? '';
    const ipVersion = net.isIP(cleaned);
    if (ipVersion === 4) {
      const octets = parseIpv4Octets(cleaned);
      return octets ? isPrivateIpv4Tuple(...octets) : true;
    }

    if (ipVersion === 6) {
      const g = expandIpv6Hextets(cleaned);
      if (!g) {
        return true;
      }

      const allZeroPrefix =
        g[0] === 0 && g[1] === 0 && g[2] === 0 && g[3] === 0 && g[4] === 0;

      // :: (unspecified) and ::1 (loopback)
      if (allZeroPrefix && g[5] === 0 && g[6] === 0 && (g[7] === 0 || g[7] === 1)) {
        return true;
      }

      // ::ffff:0:0/96 (IPv4-mapped IPv6) & ::/96 (IPv4-compatible IPv6)
      if (allZeroPrefix && (g[5] === 0xffff || g[5] === 0)) {
        return isPrivateIpv4Tuple(...hextetsToIpv4(g[6], g[7]));
      }

      // 64:ff9b::/96 (NAT64 well-known prefix)
      if (
        g[0] === 0x0064 &&
        g[1] === 0xff9b &&
        g[2] === 0 &&
        g[3] === 0 &&
        g[4] === 0 &&
        g[5] === 0
      ) {
        return isPrivateIpv4Tuple(...hextetsToIpv4(g[6], g[7]));
      }

      // 2002::/16 (6to4 embedded IPv4)
      if (g[0] === 0x2002) {
        return isPrivateIpv4Tuple(...hextetsToIpv4(g[1], g[2]));
      }

      // fc00::/7 (Unique Local Address)
      if ((g[0] & 0xfe00) === 0xfc00) {
        return true;
      }

      // fe80::/10 (Link-local)
      if ((g[0] & 0xffc0) === 0xfe80) {
        return true;
      }

      // ff00::/8 (Multicast)
      if ((g[0] & 0xff00) === 0xff00) {
        return true;
      }

      return false;
    }

    return true;
  }

  private static async resolveSafeTarget(
    rawUrl: string,
  ): Promise<ResolvedSafeTarget> {
    let parsed: URL;
    try {
      parsed = new URL(rawUrl.trim());
    } catch {
      throw new BadRequestException('Invalid external URL');
    }

    if (!ALLOWED_PROTOCOLS.has(parsed.protocol)) {
      throw new BadRequestException(
        `Unsupported URL protocol "${parsed.protocol}"; only http and https are allowed`,
      );
    }

    const host = parsed.hostname
      .replace(/^\[|\]$/g, '')
      .replace(/\.+$/, '')
      .toLowerCase();

    if (!host) {
      throw new BadRequestException('URL hostname is required');
    }

    if (
      BLOCKED_EXACT_HOSTS.has(host) ||
      BLOCKED_HOST_SUFFIXES.some((suffix) => host.endsWith(suffix))
    ) {
      throw new BadRequestException(
        `Hostname "${host}" is not permitted for external connections`,
      );
    }

    const bareIp = host.split('%')[0] ?? host;
    const ipVersion = net.isIP(bareIp);
    if (ipVersion !== 0) {
      if (SsrfValidator.isPrivateIp(bareIp)) {
        throw new BadRequestException(
          `IP address "${bareIp}" is in a restricted network range`,
        );
      }
      return {
        url: parsed,
        addresses: [{ address: bareIp, family: ipVersion }],
      };
    }

    let records: Array<{ address: string; family: number }>;
    try {
      records = await dns.promises.lookup(host, { all: true });
    } catch {
      throw new BadRequestException(`Unable to resolve hostname "${host}"`);
    }

    if (!Array.isArray(records) || records.length === 0) {
      throw new BadRequestException(`No DNS records found for "${host}"`);
    }

    for (const record of records) {
      if (SsrfValidator.isPrivateIp(record.address)) {
        throw new BadRequestException(
          `Hostname "${host}" resolved to a restricted IP address`,
        );
      }
    }

    return { url: parsed, addresses: records };
  }

  static async assertSafeUrl(rawUrl: string): Promise<URL> {
    const { url } = await SsrfValidator.resolveSafeTarget(rawUrl);
    return url;
  }

  private static async performPinnedRequest(
    target: ResolvedSafeTarget,
    init: {
      method: string;
      headers?: Headers;
      body?: RequestInit['body'];
      signal: AbortSignal;
    },
  ): Promise<Response> {
    const reqHeaders: Record<string, string> = {};
    init.headers?.forEach((value, key) => {
      reqHeaders[key] = value;
    });

    let bodyBuffer: Buffer | string | undefined;
    if (init.body !== undefined && init.body !== null) {
      if (typeof init.body === 'string') {
        bodyBuffer = init.body;
      } else if (init.body instanceof URLSearchParams) {
        bodyBuffer = init.body.toString();
      } else if (ArrayBuffer.isView(init.body)) {
        bodyBuffer = Buffer.from(
          init.body.buffer,
          init.body.byteOffset,
          init.body.byteLength,
        );
      } else if (init.body instanceof ArrayBuffer) {
        bodyBuffer = Buffer.from(init.body);
      } else {
        bodyBuffer = Buffer.from(await new Response(init.body).arrayBuffer());
      }
    }

    const pinnedLookup: net.LookupFunction = (_hostname, options, callback) => {
      const validRecords = target.addresses.filter(
        (record) => !SsrfValidator.isPrivateIp(record.address),
      );
      if (validRecords.length === 0) {
        callback(
          new BadRequestException(
            `No safe IP addresses available for "${target.url.hostname}"`,
          ),
          '',
          4,
        );
        return;
      }

      if (options.all) {
        const filtered =
          options.family === 4 || options.family === 6
            ? validRecords.filter((r) => r.family === options.family)
            : validRecords;
        callback(null, filtered.length > 0 ? filtered : validRecords);
        return;
      }

      const chosen =
        options.family === 4 || options.family === 6
          ? (validRecords.find((r) => r.family === options.family) ??
            validRecords[0])
          : validRecords[0];
      callback(null, chosen.address, chosen.family);
    };

    const requestFn =
      target.url.protocol === 'https:' ? https.request : http.request;

    return new Promise<Response>((resolve, reject) => {
      const req = requestFn(
        target.url,
        {
          method: init.method,
          headers: reqHeaders,
          signal: init.signal,
          lookup: pinnedLookup,
        },
        (res) => {
          const resHeaders = new Headers();
          if (Array.isArray(res.rawHeaders) && res.rawHeaders.length > 0) {
            for (let i = 0; i < res.rawHeaders.length; i += 2) {
              const name = res.rawHeaders[i];
              const value = res.rawHeaders[i + 1];
              if (name !== undefined && value !== undefined) {
                resHeaders.append(name, value);
              }
            }
          } else if (res.headers) {
            for (const [k, v] of Object.entries(res.headers)) {
              if (Array.isArray(v)) {
                for (const item of v) resHeaders.append(k, item);
              } else if (v !== undefined) {
                resHeaders.set(k, v);
              }
            }
          }

          const status = res.statusCode ?? 200;
          const isNullBodyStatus =
            status === 204 ||
            status === 205 ||
            status === 304 ||
            (status >= 100 && status < 200);
          const hasBody = !isNullBodyStatus && init.method !== 'HEAD';
          const webBody = hasBody
            ? (Readable.toWeb(res) as unknown as NonNullable<RequestInit['body']>)
            : null;
          if (!hasBody) {
            res.resume();
          }

          resolve(
            new Response(webBody, {
              status,
              statusText: res.statusMessage ?? '',
              headers: resHeaders,
            }),
          );
        },
      );

      req.on('error', reject);
      if (bodyBuffer !== undefined) {
        req.end(bodyBuffer);
      } else {
        req.end();
      }
    });
  }

  static async safeFetch(
    rawUrl: string,
    options: SafeFetchOptions = {},
  ): Promise<Response> {
    const maxRedirects = options.maxRedirects ?? DEFAULT_MAX_REDIRECTS;
    const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
    const {
      timeoutMs: _ignoredTimeout,
      maxRedirects: _ignoredRedirects,
      redirect: _ignoredRedirect,
      signal: callerSignal,
      headers: initialHeaders,
      ...restInit
    } = options;

    let currentUrl = rawUrl;
    let currentMethod = (restInit.method ?? 'GET').toUpperCase();
    let currentBody = restInit.body;
    let currentHeaders = initialHeaders ? new Headers(initialHeaders) : undefined;

    for (let hop = 0; hop <= maxRedirects; hop += 1) {
      // Resolve and validate DNS once per hop, then pin those validated IPs on the socket
      // (when using Node http/https) to prevent DNS rebinding (TOCTOU) between lookup and connect.
      const target = await SsrfValidator.resolveSafeTarget(currentUrl);
      const safeUrl = target.url;
      const signal = callerSignal ?? AbortSignal.timeout(timeoutMs);
      const response =
        globalThis.fetch !== NATIVE_FETCH
          ? await fetch(safeUrl.toString(), {
              ...restInit,
              headers: currentHeaders,
              method: currentMethod,
              body: currentBody,
              redirect: 'manual',
              signal,
            })
          : await SsrfValidator.performPinnedRequest(target, {
              method: currentMethod,
              headers: currentHeaders,
              body: currentBody,
              signal,
            });

      if (response.status >= 300 && response.status < 400) {
        const location = response.headers.get('location');
        if (!location) {
          return response;
        }

        await response.body?.cancel().catch(() => undefined);

        if (hop >= maxRedirects) {
          throw new BadRequestException(
            `Exceeded maximum redirect limit (${maxRedirects})`,
          );
        }

        let nextUrl: URL;
        try {
          nextUrl = new URL(location, safeUrl);
        } catch {
          throw new BadRequestException('Invalid redirect Location header');
        }

        if (nextUrl.origin !== safeUrl.origin && currentHeaders) {
          currentHeaders = new Headers(currentHeaders);
          currentHeaders.delete('authorization');
          currentHeaders.delete('cookie');
          currentHeaders.delete('proxy-authorization');
        }

        currentUrl = nextUrl.toString();
        if (
          response.status === 303 ||
          ((response.status === 301 || response.status === 302) &&
            currentMethod === 'POST')
        ) {
          currentMethod = 'GET';
          currentBody = undefined;
        }
        continue;
      }

      return response;
    }

    throw new BadRequestException('Failed to complete external request');
  }
}
