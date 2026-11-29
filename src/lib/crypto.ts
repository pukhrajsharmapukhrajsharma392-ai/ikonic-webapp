import crypto from 'node:crypto';
import { env } from './env';

const ALGORITHM = 'aes-256-gcm';
const KEY_BUFFER = Buffer.from(env.ENCRYPTION_KEY, 'hex');
const VERSION_PREFIX = 'v1';

/**
 * Encrypts sensitive user PII (e.g. phone numbers, addresses, guardian details,
 * and private unlisted video links) using AES-256-GCM before storing at rest.
 */
export function encryptField(plaintext: string): string {
  const trimmed = plaintext.trim();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv(ALGORITHM, KEY_BUFFER, iv);
  const encrypted = Buffer.concat([cipher.update(trimmed, 'utf8'), cipher.final()]);
  const authTag = cipher.getAuthTag();

  return [
    VERSION_PREFIX,
    iv.toString('base64'),
    authTag.toString('base64'),
    encrypted.toString('base64'),
  ].join(':');
}

/**
 * Decrypts AES-256-GCM ciphertext retrieved from the database.
 */
export function decryptField(payload: string | null | undefined): string {
  if (!payload) return '';
  const parts = payload.split(':');
  if (parts.length !== 4 || parts[0] !== VERSION_PREFIX) {
    throw new Error('Unsupported or malformed encrypted payload');
  }

  const iv = Buffer.from(parts[1], 'base64');
  const authTag = Buffer.from(parts[2], 'base64');
  const ciphertext = Buffer.from(parts[3], 'base64');

  const decipher = crypto.createDecipheriv(ALGORITHM, KEY_BUFFER, iv);
  decipher.setAuthTag(authTag);

  const decrypted = Buffer.concat([decipher.update(ciphertext), decipher.final()]);
  return decrypted.toString('utf8');
}

/**
 * Masks sensitive values (e.g. phone numbers) for safe display in summary tables.
 */
export function maskSensitiveValue(value: string): string {
  if (!value) return '';
  if (value.length <= 4) return '••••';
  return `${'•'.repeat(Math.max(value.length - 4, 4))}${value.slice(-4)}`;
}
