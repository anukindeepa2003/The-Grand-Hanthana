import { Inject, Injectable, Optional } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto';

const ALGORITHM = 'aes-256-gcm';
const IV_BYTES = 12;
const AUTH_TAG_BYTES = 16;
const HEX_REGEX = /^[0-9a-fA-F]+$/;

export interface EncryptionConfigReader {
  get(key: string): string | undefined;
}

@Injectable()
export class EncryptionService {
  constructor(
    @Optional()
    @Inject(ConfigService)
    private readonly configService?: EncryptionConfigReader,
  ) {}

  private deriveKey(): Buffer {
    const rawKey =
      this.configService?.get('ENCRYPTION_KEY') ?? process.env.ENCRYPTION_KEY;

    if (!rawKey || rawKey.trim().length === 0) {
      throw new Error('ENCRYPTION_KEY environment variable is required');
    }

    return createHash('sha256').update(rawKey, 'utf8').digest();
  }

  /**
   * Encrypts UTF-8 plaintext using AES-256-GCM with a random 12-byte IV.
   * Output format: `<iv_hex>:<auth_tag_hex>:<ciphertext_hex>`.
   */
  encrypt(plain: string): string {
    const key = this.deriveKey();
    const iv = randomBytes(IV_BYTES);
    const cipher = createCipheriv(ALGORITHM, key, iv, {
      authTagLength: AUTH_TAG_BYTES,
    });

    const encrypted = Buffer.concat([
      cipher.update(plain, 'utf8'),
      cipher.final(),
    ]);
    const authTag = cipher.getAuthTag();

    return `${iv.toString('hex')}:${authTag.toString('hex')}:${encrypted.toString('hex')}`;
  }

  /**
   * Decrypts an `<iv_hex>:<auth_tag_hex>:<ciphertext_hex>` AES-256-GCM payload.
   * Throws on malformed payloads, key mismatch, or tampered ciphertext/tag/IV.
   */
  decrypt(cipherPayload: string): string {
    const key = this.deriveKey();
    const parts = cipherPayload.split(':');
    if (parts.length !== 3) {
      throw new Error('Invalid encrypted payload format');
    }

    const [ivHex, tagHex, ciphertextHex] = parts;
    if (
      ivHex.length !== IV_BYTES * 2 ||
      !HEX_REGEX.test(ivHex) ||
      tagHex.length !== AUTH_TAG_BYTES * 2 ||
      !HEX_REGEX.test(tagHex) ||
      ciphertextHex.length % 2 !== 0 ||
      (ciphertextHex.length > 0 && !HEX_REGEX.test(ciphertextHex))
    ) {
      throw new Error('Invalid encrypted payload format');
    }

    const iv = Buffer.from(ivHex, 'hex');
    const authTag = Buffer.from(tagHex, 'hex');
    const ciphertext = Buffer.from(ciphertextHex, 'hex');

    const decipher = createDecipheriv(ALGORITHM, key, iv, {
      authTagLength: AUTH_TAG_BYTES,
    });
    decipher.setAuthTag(authTag);

    const decrypted = Buffer.concat([
      decipher.update(ciphertext),
      decipher.final(),
    ]);
    return decrypted.toString('utf8');
  }

  /**
   * Masks a secret string, exposing at most the trailing 4 characters for long secrets
   * and zero characters for short secrets (<= 8 chars).
   */
  maskSecret(plain: string): string {
    if (!plain) {
      return '';
    }
    if (plain.length <= 8) {
      return '*'.repeat(Math.max(4, plain.length));
    }
    return '*'.repeat(Math.min(12, plain.length - 4)) + plain.slice(-4);
  }
}
