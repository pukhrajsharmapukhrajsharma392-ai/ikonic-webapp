import { google } from 'googleapis';
import { recordAuditLog } from './audit';
import { dispatchNotification } from './email';
import { getGoogleWorkspaceAuth } from './google-client';
import { prisma } from './prisma';

/**
 * Lists folders visible to the connected Google Drive integration account.
 */
export async function listDriveCourseFolders() {
  const { auth, config } = await getGoogleWorkspaceAuth();
  const drive = google.drive({ version: 'v3', auth });

  const parentQuery = config?.driveRootFolderId
    ? ` and '${config.driveRootFolderId}' in parents`
    : '';

  const res = await drive.files.list({
    q: `mimeType='application/vnd.google-apps.folder' and trashed=false${parentQuery}`,
    fields: 'files(id, name, webViewLink, createdTime)',
    pageSize: 100,
    orderBy: 'name',
  });

  return res.data.files ?? [];
}

/**
 * Creates a dedicated private course folder in Google Drive and maps it strictly to one Course.
 */
export async function createCourseDriveFolder(
  courseId: string,
  folderName: string,
  actorId: string
) {
  const course = await prisma.course.findUnique({ where: { id: courseId } });
  if (!course) {
    throw new Error('Course not found');
  }

  const { auth, config } = await getGoogleWorkspaceAuth();
  const drive = google.drive({ version: 'v3', auth });

  const created = await drive.files.create({
    requestBody: {
      name: folderName.trim() || `${course.title} — Course Materials`,
      mimeType: 'application/vnd.google-apps.folder',
      ...(config?.driveRootFolderId ? { parents: [config.driveRootFolderId] } : {}),
    },
    fields: 'id, name, webViewLink',
  });

  const driveFolderId = created.data.id;
  if (!driveFolderId) {
    throw new Error('Google Drive did not return a folder ID.');
  }

  const folderRecord = await prisma.googleDriveFolder.upsert({
    where: { courseId },
    update: {
      driveFolderId,
      folderName: created.data.name || folderName,
      webViewLink: created.data.webViewLink || null,
      createdById: actorId,
    },
    create: {
      courseId,
      driveFolderId,
      folderName: created.data.name || folderName,
      webViewLink: created.data.webViewLink || null,
      createdById: actorId,
    },
  });

  await recordAuditLog({
    actorId,
    action: 'DRIVE_FOLDER_CREATED',
    targetType: 'GoogleDriveFolder',
    targetId: folderRecord.id,
    metadata: { courseId, driveFolderId, folderName: folderRecord.folderName },
  });

  return folderRecord;
}

/**
 * Maps an existing private Google Drive folder ID to a Course without altering permissions on other folders.
 */
export async function mapExistingDriveFolder(
  courseId: string,
  driveFolderId: string,
  actorId: string
) {
  const course = await prisma.course.findUnique({ where: { id: courseId } });
  if (!course) throw new Error('Course not found');

  const { auth } = await getGoogleWorkspaceAuth();
  const drive = google.drive({ version: 'v3', auth });

  const meta = await drive.files.get({
    fileId: driveFolderId.trim(),
    fields: 'id, name, mimeType, webViewLink',
  });

  if (meta.data.mimeType !== 'application/vnd.google-apps.folder') {
    throw new Error('The specified Google Drive ID is not a folder.');
  }

  const folderRecord = await prisma.googleDriveFolder.upsert({
    where: { courseId },
    update: {
      driveFolderId: meta.data.id!,
      folderName: meta.data.name || `${course.title} Folder`,
      webViewLink: meta.data.webViewLink || null,
      createdById: actorId,
    },
    create: {
      courseId,
      driveFolderId: meta.data.id!,
      folderName: meta.data.name || `${course.title} Folder`,
      webViewLink: meta.data.webViewLink || null,
      createdById: actorId,
    },
  });

  await recordAuditLog({
    actorId,
    action: 'DRIVE_FOLDER_MAPPED',
    targetType: 'GoogleDriveFolder',
    targetId: folderRecord.id,
    metadata: { courseId, driveFolderId: folderRecord.driveFolderId },
  });

  return folderRecord;
}

/**
 * Grants non-public Google Drive Viewer (reader) access to ONLY the purchased course's mapped folder.
 * Prevents duplicate permissions, logs every attempt, and notifies buyer/admin cleanly.
 */
export async function grantCourseDriveAccess(params: {
  userId: string;
  courseId: string;
  googleEmail: string;
  paymentId?: string | null;
  actorId?: string | null;
}) {
  const normalizedEmail = params.googleEmail.trim().toLowerCase();
  const [course, folder] = await Promise.all([
    prisma.course.findUnique({ where: { id: params.courseId }, select: { id: true, title: true } }),
    prisma.googleDriveFolder.findUnique({ where: { courseId: params.courseId } }),
  ]);

  if (!course) {
    throw new Error('Course not found');
  }

  if (!folder) {
    const errMsg = `No Google Drive folder mapped for course "${course.title}". Map a Drive folder first.`;
    const access = await prisma.courseDriveAccess.upsert({
      where: { userId_courseId: { userId: params.userId, courseId: params.courseId } },
      update: {
        googleEmail: normalizedEmail,
        driveFolderId: 'UNMAPPED',
        status: 'FAILED',
        paymentId: params.paymentId ?? null,
        retryCount: { increment: 1 },
        lastError: errMsg,
      },
      create: {
        userId: params.userId,
        courseId: params.courseId,
        googleEmail: normalizedEmail,
        driveFolderId: 'UNMAPPED',
        status: 'FAILED',
        paymentId: params.paymentId ?? null,
        retryCount: 1,
        lastError: errMsg,
      },
    });
    return access;
  }

  const existingAccess = await prisma.courseDriveAccess.findUnique({
    where: { userId_courseId: { userId: params.userId, courseId: params.courseId } },
  });

  if (
    existingAccess &&
    existingAccess.status === 'GRANTED' &&
    existingAccess.driveFolderId === folder.driveFolderId &&
    existingAccess.googleEmail.toLowerCase() === normalizedEmail &&
    existingAccess.drivePermissionId
  ) {
    return existingAccess;
  }

  try {
    const { auth } = await getGoogleWorkspaceAuth();
    const drive = google.drive({ version: 'v3', auth });

    // Check existing permissions on this specific course folder to prevent duplicate grants
    const listRes = await drive.permissions.list({
      fileId: folder.driveFolderId,
      fields: 'permissions(id, emailAddress, role, type)',
    });

    const matchedPerm = (listRes.data.permissions ?? []).find(
      (p) =>
        p.type === 'user' &&
        (p.emailAddress || '').toLowerCase() === normalizedEmail
    );

    let permissionId = matchedPerm?.id ?? null;

    if (!permissionId) {
      const createdPerm = await drive.permissions.create({
        fileId: folder.driveFolderId,
        sendNotificationEmail: true,
        requestBody: {
          type: 'user',
          role: 'reader', // Never grant writer/owner or public link access
          emailAddress: normalizedEmail,
        },
        fields: 'id',
      });
      permissionId = createdPerm.data.id ?? null;
    }

    const updated = await prisma.courseDriveAccess.upsert({
      where: { userId_courseId: { userId: params.userId, courseId: params.courseId } },
      update: {
        googleEmail: normalizedEmail,
        driveFolderId: folder.driveFolderId,
        drivePermissionId: permissionId,
        role: 'reader',
        status: 'GRANTED',
        paymentId: params.paymentId ?? existingAccess?.paymentId ?? null,
        lastError: null,
        grantedAt: new Date(),
        revokedAt: null,
        updatedById: params.actorId ?? null,
      },
      create: {
        userId: params.userId,
        courseId: params.courseId,
        googleEmail: normalizedEmail,
        driveFolderId: folder.driveFolderId,
        drivePermissionId: permissionId,
        role: 'reader',
        status: 'GRANTED',
        paymentId: params.paymentId ?? null,
        grantedAt: new Date(),
        updatedById: params.actorId ?? null,
      },
    });

    await recordAuditLog({
      actorId: params.actorId || params.userId,
      action: 'DRIVE_ACCESS_GRANTED',
      targetType: 'CourseDriveAccess',
      targetId: updated.id,
      metadata: {
        courseId: course.id,
        driveFolderId: folder.driveFolderId,
        permissionId,
        googleEmail: normalizedEmail,
      },
    });

    await dispatchNotification({
      userId: params.userId,
      recipientEmail: normalizedEmail,
      eventType: 'DRIVE_GRANTED',
      title: `Google Drive Access Granted: ${course.title}`,
      message: `Viewer access to "${course.title}" Google Drive course materials has been granted to ${normalizedEmail}.`,
      htmlBody: `<p>Your Google Drive Viewer access for <strong>${course.title}</strong> is now active for <strong>${normalizedEmail}</strong>.</p>
        <p>${
          folder.webViewLink
            ? `<a href="${folder.webViewLink}" style="color:#163a70;font-weight:bold;">Open Google Drive Course Folder</a>`
            : 'Open your Student Dashboard -> Course Access tab to launch your Drive folder.'
        }</p>`,
      channel: 'BOTH',
    }).catch(() => undefined);

    return updated;
  } catch (err) {
    const errorMsg =
      err instanceof Error ? err.message : 'Unable to invite Google email to Drive folder.';

    const failed = await prisma.courseDriveAccess.upsert({
      where: { userId_courseId: { userId: params.userId, courseId: params.courseId } },
      update: {
        googleEmail: normalizedEmail,
        driveFolderId: folder.driveFolderId,
        status: 'FAILED',
        paymentId: params.paymentId ?? existingAccess?.paymentId ?? null,
        retryCount: { increment: 1 },
        lastError: errorMsg.slice(0, 500),
        updatedById: params.actorId ?? null,
      },
      create: {
        userId: params.userId,
        courseId: params.courseId,
        googleEmail: normalizedEmail,
        driveFolderId: folder.driveFolderId,
        status: 'FAILED',
        paymentId: params.paymentId ?? null,
        retryCount: 1,
        lastError: errorMsg.slice(0, 500),
        updatedById: params.actorId ?? null,
      },
    });

    await recordAuditLog({
      actorId: params.actorId || params.userId,
      action: 'DRIVE_ACCESS_FAILED',
      targetType: 'CourseDriveAccess',
      targetId: failed.id,
      metadata: {
        courseId: course.id,
        googleEmail: normalizedEmail,
        error: errorMsg.slice(0, 300),
      },
    }).catch(() => undefined);

    await dispatchNotification({
      userId: params.userId,
      recipientEmail: normalizedEmail,
      eventType: 'DRIVE_FAILED',
      title: `Google Drive Invitation Needs Attention (${course.title})`,
      message: `We confirmed your course enrollment, but could not automatically share the Drive folder to ${normalizedEmail}. Admin will retry shortly.`,
      channel: 'BOTH',
    }).catch(() => undefined);

    return failed;
  }
}

/**
 * Revokes a student's permission on a specific course Drive folder (manual revoke or payment refund/cancellation).
 */
export async function revokeCourseDriveAccess(params: {
  userId: string;
  courseId: string;
  reason: string;
  actorId: string;
}) {
  const existing = await prisma.courseDriveAccess.findUnique({
    where: { userId_courseId: { userId: params.userId, courseId: params.courseId } },
  });

  if (!existing) {
    return null;
  }

  if (existing.driveFolderId && existing.driveFolderId !== 'UNMAPPED' && existing.drivePermissionId) {
    try {
      const { auth } = await getGoogleWorkspaceAuth();
      const drive = google.drive({ version: 'v3', auth });
      await drive.permissions.delete({
        fileId: existing.driveFolderId,
        permissionId: existing.drivePermissionId,
      });
    } catch (err) {
      // If permission was already removed manually in Drive (404), still mark REVOKED locally
      const msg = err instanceof Error ? err.message : '';
      if (!msg.toLowerCase().includes('not found') && !msg.includes('404')) {
        throw err;
      }
    }
  }

  const revoked = await prisma.courseDriveAccess.update({
    where: { id: existing.id },
    data: {
      status: 'REVOKED',
      revokedAt: new Date(),
      lastError: params.reason.slice(0, 400),
      updatedById: params.actorId,
    },
  });

  await recordAuditLog({
    actorId: params.actorId,
    action: 'DRIVE_ACCESS_REVOKED',
    targetType: 'CourseDriveAccess',
    targetId: revoked.id,
    metadata: {
      userId: params.userId,
      courseId: params.courseId,
      reason: params.reason,
    },
  });

  return revoked;
}
