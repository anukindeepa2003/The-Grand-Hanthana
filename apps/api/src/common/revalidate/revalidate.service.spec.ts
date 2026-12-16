import { afterEach, describe, expect, it, vi } from 'vitest';
import { RevalidateService } from './revalidate.service';

describe('RevalidateService', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('POSTs { secret, tags } to INTERNAL_WEB_URL/api/revalidate with AbortSignal timeout', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
    });
    vi.stubGlobal('fetch', fetchMock);

    const service = new RevalidateService({
      get: (key: string) => {
        if (key === 'REVALIDATE_SECRET') return 'super-secret-token';
        if (key === 'INTERNAL_WEB_URL') return 'http://web:3000/';
        return undefined;
      },
    });

    await service.revalidateTags(['cms', 'page:home', 'cms', '']);

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('http://web:3000/api/revalidate');
    expect(init.method).toBe('POST');
    expect(JSON.parse(String(init.body))).toEqual({
      secret: 'super-secret-token',
      tags: ['cms', 'page:home'],
    });
    expect(init.signal).toBeInstanceOf(AbortSignal);
  });

  it('degrades gracefully without throwing when REVALIDATE_SECRET is missing or web is unreachable', async () => {
    const fetchMock = vi.fn().mockRejectedValue(new Error('ECONNREFUSED'));
    vi.stubGlobal('fetch', fetchMock);

    const noSecretService = new RevalidateService({
      get: () => undefined,
    });
    const originalSecret = process.env.REVALIDATE_SECRET;
    delete process.env.REVALIDATE_SECRET;

    try {
      await expect(noSecretService.revalidateTags(['cms'])).resolves.toBeUndefined();
      expect(fetchMock).not.toHaveBeenCalled();

      const unreachableService = new RevalidateService({
        get: (key: string) =>
          key === 'REVALIDATE_SECRET' ? 'secret' : 'http://web:3000',
      });
      await expect(
        unreachableService.revalidateTags(['cms']),
      ).resolves.toBeUndefined();
      expect(fetchMock).toHaveBeenCalledTimes(1);
    } finally {
      if (originalSecret !== undefined) {
        process.env.REVALIDATE_SECRET = originalSecret;
      }
    }
  });
});
