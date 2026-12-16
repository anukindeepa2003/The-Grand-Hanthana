import { describe, expect, it } from 'vitest';
import { EncryptionService } from './encryption.service';

const TEST_KEY = '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef';
const ALT_KEY = 'fedcba9876543210fedcba9876543210fedcba9876543210fedcba9876543210';

describe('EncryptionService', () => {
  it('encrypts and decrypts plaintext via AES-256-GCM in iv:tag:ciphertext hex format', () => {
    const service = new EncryptionService({
      get: (key: string) => (key === 'ENCRYPTION_KEY' ? TEST_KEY : undefined),
    });

    const secret = JSON.stringify({ apiKey: 'beds24_live_abc123', propId: 42 });
    const encrypted = service.encrypt(secret);

    const parts = encrypted.split(':');
    expect(parts).toHaveLength(3);
    const [ivHex, tagHex, cipherHex] = parts;
    expect(ivHex).toMatch(/^[0-9a-f]{24}$/);
    expect(tagHex).toMatch(/^[0-9a-f]{32}$/);
    expect(cipherHex).toMatch(/^[0-9a-f]+$/);
    expect(cipherHex.length % 2).toBe(0);

    expect(service.decrypt(encrypted)).toBe(secret);
  });

  it('handles empty strings and unicode text cleanly', () => {
    const service = new EncryptionService({
      get: () => 'hanthana-passphrase-for-aes-gcm',
    });

    const emptyEncrypted = service.encrypt('');
    expect(service.decrypt(emptyEncrypted)).toBe('');

    const unicode = 'Ayubowan · මහනුවර · 2,500 ft';
    expect(service.decrypt(service.encrypt(unicode))).toBe(unicode);
  });

  it('generates a distinct random 12-byte IV on each encrypt call', () => {
    const service = new EncryptionService({
      get: () => TEST_KEY,
    });

    const first = service.encrypt('same-secret-value');
    const second = service.encrypt('same-secret-value');

    expect(first).not.toBe(second);
    expect(first.split(':')[0]).not.toBe(second.split(':')[0]);
  });

  it('throws when ciphertext, auth tag, or IV is tampered with', () => {
    const service = new EncryptionService({
      get: () => TEST_KEY,
    });

    const encrypted = service.encrypt('sensitive-channel-token');
    const [ivHex, tagHex, cipherHex] = encrypted.split(':');

    const flippedTag = (tagHex[0] === 'a' ? 'b' : 'a') + tagHex.slice(1);
    expect(() => service.decrypt(`${ivHex}:${flippedTag}:${cipherHex}`)).toThrow();

    const flippedCipher =
      (cipherHex[0] === 'a' ? 'b' : 'a') + cipherHex.slice(1);
    expect(() => service.decrypt(`${ivHex}:${tagHex}:${flippedCipher}`)).toThrow();

    const flippedIv = (ivHex[0] === 'a' ? 'b' : 'a') + ivHex.slice(1);
    expect(() => service.decrypt(`${flippedIv}:${tagHex}:${cipherHex}`)).toThrow();
  });

  it('throws on malformed payloads or mismatched decryption key', () => {
    const encService = new EncryptionService({ get: () => TEST_KEY });
    const otherService = new EncryptionService({ get: () => ALT_KEY });

    const encrypted = encService.encrypt('top-secret');
    expect(() => otherService.decrypt(encrypted)).toThrow();

    expect(() => encService.decrypt('not-valid-format')).toThrow();
    expect(() => encService.decrypt('abcd:ef01:1234')).toThrow();
    expect(() =>
      encService.decrypt(`${'00'.repeat(12)}:${'00'.repeat(16)}:zzzz`),
    ).toThrow();
  });

  it('throws if ENCRYPTION_KEY is missing or blank', () => {
    const missing = new EncryptionService({ get: () => undefined });
    const blank = new EncryptionService({ get: () => '   ' });

    expect(() => missing.encrypt('hello')).toThrow(/ENCRYPTION_KEY/);
    expect(() => blank.decrypt('00:00:00')).toThrow(/ENCRYPTION_KEY/);
  });

  it('masks secrets safely without leaking more than the last 4 characters', () => {
    const service = new EncryptionService({ get: () => TEST_KEY });

    expect(service.maskSecret('')).toBe('');
    expect(service.maskSecret('abc')).toBe('****');
    expect(service.maskSecret('secret12')).toBe('********');

    const maskedLong = service.maskSecret('sk_live_hanthana_9876');
    expect(maskedLong.endsWith('9876')).toBe(true);
    expect(maskedLong).not.toContain('sk_live');
    expect(maskedLong).not.toContain('hanthana');
    expect(maskedLong).toMatch(/^\*+9876$/);
  });
});
