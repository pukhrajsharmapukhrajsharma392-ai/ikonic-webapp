import path from 'node:path';
import { del, get, put } from '@vercel/blob';
import { isBlobConfigured } from './env';

export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024; // 10 MB

export const ALLOWED_UPLOAD_MIME_TYPES = new Set([
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-powerpoint',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  'image/png',
  'image/jpeg',
  'image/webp',
  'text/plain',
]);

export function sanitizeFileName(rawName: string): string {
  const base = path.basename(rawName || 'document')
    .replace(/[^a-zA-Z0-9._-]/g, '_')
    .replace(/_+/g, '_')
    .slice(0, 100);
  return base || 'document';
}

function hasValidMagicBytes(buffer: Buffer, mimeType: string): boolean {
  if (mimeType === 'application/pdf') {
    return buffer.subarray(0, 5).toString('ascii') === '%PDF-';
  }
  if (mimeType === 'image/png') {
    return (
      buffer.length >= 8 &&
      buffer[0] === 0x89 &&
      buffer[1] === 0x50 &&
      buffer[2] === 0x4e &&
      buffer[3] === 0x47
    );
  }
  if (mimeType === 'image/jpeg') {
    return (
      buffer.length >= 3 &&
      buffer[0] === 0xff &&
      buffer[1] === 0xd8 &&
      buffer[2] === 0xff
    );
  }
  if (mimeType === 'image/webp') {
    return (
      buffer.length >= 12 &&
      buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
      buffer.subarray(8, 12).toString('ascii') === 'WEBP'
    );
  }
  if (
    mimeType.includes('openxmlformats-officedocument')
  ) {
    // DOCX / PPTX are ZIP archives starting with PK
    return buffer.length >= 2 && buffer[0] === 0x50 && buffer[1] === 0x4b;
  }
  if (mimeType === 'text/plain') {
    // Reject obvious binary NUL bytes
    return !buffer.subarray(0, 512).includes(0);
  }
  return true;
}

export interface ValidatedUploadFile {
  safeName: string;
  mimeType: string;
  sizeBytes: number;
  buffer: Buffer;
}

export async function validateUploadedFile(file: File): Promise<ValidatedUploadFile> {
  if (!(file instanceof File)) {
    throw new Error('No valid file uploaded.');
  }
  if (file.size <= 0) {
    throw new Error('Uploaded file cannot be empty.');
  }
  if (file.size > MAX_UPLOAD_BYTES) {
    throw new Error('File exceeds maximum allowed limit of 10 MB.');
  }

  const mimeType = (file.type || 'application/octet-stream').toLowerCase();
  if (!ALLOWED_UPLOAD_MIME_TYPES.has(mimeType)) {
    throw new Error(
      `Unsupported file format (${mimeType}). Allowed: PDF, Word, PowerPoint, PNG, JPEG, WEBP, TXT.`
    );
  }

  const arrayBuffer = await file.arrayBuffer();
  const buffer = Buffer.from(arrayBuffer);

  if (!hasValidMagicBytes(buffer, mimeType)) {
    throw new Error('File header signature does not match declared file type.');
  }

  return {
    safeName: sanitizeFileName(file.name),
    mimeType,
    sizeBytes: buffer.length,
    buffer,
  };
}

/**
 * Uploads validated academic documents strictly to the Private Vercel Blob store.
 */
export async function uploadPrivateDocument(
  folderPrefix: 'notes' | 'homework' | 'submissions',
  validated: ValidatedUploadFile
) {
  if (!isBlobConfigured()) {
    throw new Error('Private file storage (BLOB_READ_WRITE_TOKEN) is not configured.');
  }

  const pathname = `ikonic-ims/${folderPrefix}/${Date.now()}-${validated.safeName}`;
  const blob = await put(pathname, validated.buffer, {
    access: 'private',
    contentType: validated.mimeType,
    addRandomSuffix: true,
  });

  return {
    blobUrl: blob.url,
    blobPathname: blob.pathname,
  };
}

export async function getPrivateDocumentStream(blobPathname: string) {
  if (!isBlobConfigured()) {
    throw new Error('Private file storage (BLOB_READ_WRITE_TOKEN) is not configured.');
  }
  return get(blobPathname, { access: 'private' });
}

export async function deletePrivateDocument(blobPathname: string | null | undefined) {
  if (!blobPathname || !isBlobConfigured()) return;
  await del(blobPathname).catch(() => undefined);
}
