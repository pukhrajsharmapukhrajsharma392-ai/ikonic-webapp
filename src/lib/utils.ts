/**
 * Validates relative post-authentication redirect paths to prevent open redirects.
 * Rejects protocol-relative URLs (//, /\), external origins, and control characters.
 */
export function sanitizeCallbackUrl(url?: string | null): string {
  if (!url) return '/dashboard';

  const trimmed = url.trim();
  if (
    trimmed.startsWith('/') &&
    !trimmed.startsWith('//') &&
    !trimmed.startsWith('/\\') &&
    !/[\r\n\0]/.test(trimmed)
  ) {
    return trimmed;
  }

  return '/dashboard';
}
