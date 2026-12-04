import type { UserRole } from '@/types/next-auth';
import { prisma } from './prisma';

export const USER_ROLES: UserRole[] = [
  'ADMIN',
  'PRINCIPAL',
  'TEACHER',
  'STUDENT',
  'PARENT',
];

export type PermissionKey =
  | 'VIEW_INSTITUTE_DASHBOARD'
  | 'MANAGE_STUDENTS'
  | 'MANAGE_STAFF'
  | 'MANAGE_PARENTS'
  | 'MANAGE_COURSES'
  | 'MANAGE_BATCHES'
  | 'MARK_ATTENDANCE'
  | 'VIEW_ATTENDANCE_REPORTS'
  | 'MANAGE_TIMETABLE'
  | 'UPDATE_SYLLABUS'
  | 'MANAGE_CLASS_NOTES'
  | 'MANAGE_HOMEWORK'
  | 'SUBMIT_HOMEWORK'
  | 'MANAGE_TESTS_MARKS'
  | 'MANAGE_REPORT_CARDS'
  | 'MANAGE_FEES'
  | 'VIEW_FEE_REPORTS'
  | 'MANAGE_ENQUIRIES'
  | 'MANAGE_PTM'
  | 'MANAGE_LEAVE'
  | 'APPROVE_LEAVE'
  | 'MANAGE_ANNOUNCEMENTS'
  | 'MANAGE_WATCHLIST'
  | 'MANAGE_GOOGLE_SHEETS'
  | 'MANAGE_GOOGLE_DRIVE'
  | 'MANAGE_SECURITY'
  | 'VIEW_REPORTS';

export const ALL_PERMISSIONS: PermissionKey[] = [
  'VIEW_INSTITUTE_DASHBOARD',
  'MANAGE_STUDENTS',
  'MANAGE_STAFF',
  'MANAGE_PARENTS',
  'MANAGE_COURSES',
  'MANAGE_BATCHES',
  'MARK_ATTENDANCE',
  'VIEW_ATTENDANCE_REPORTS',
  'MANAGE_TIMETABLE',
  'UPDATE_SYLLABUS',
  'MANAGE_CLASS_NOTES',
  'MANAGE_HOMEWORK',
  'SUBMIT_HOMEWORK',
  'MANAGE_TESTS_MARKS',
  'MANAGE_REPORT_CARDS',
  'MANAGE_FEES',
  'VIEW_FEE_REPORTS',
  'MANAGE_ENQUIRIES',
  'MANAGE_PTM',
  'MANAGE_LEAVE',
  'APPROVE_LEAVE',
  'MANAGE_ANNOUNCEMENTS',
  'MANAGE_WATCHLIST',
  'MANAGE_GOOGLE_SHEETS',
  'MANAGE_GOOGLE_DRIVE',
  'MANAGE_SECURITY',
  'VIEW_REPORTS',
];

const DEFAULT_ROLE_PERMISSIONS: Record<UserRole, Set<PermissionKey>> = {
  ADMIN: new Set(ALL_PERMISSIONS),
  PRINCIPAL: new Set<PermissionKey>([
    'VIEW_INSTITUTE_DASHBOARD',
    'VIEW_ATTENDANCE_REPORTS',
    'VIEW_FEE_REPORTS',
    'APPROVE_LEAVE',
    'MANAGE_ANNOUNCEMENTS',
    'MANAGE_PTM',
    'MANAGE_WATCHLIST',
    'VIEW_REPORTS',
    'MANAGE_REPORT_CARDS',
  ]),
  TEACHER: new Set<PermissionKey>([
    'MARK_ATTENDANCE',
    'VIEW_ATTENDANCE_REPORTS',
    'UPDATE_SYLLABUS',
    'MANAGE_CLASS_NOTES',
    'MANAGE_HOMEWORK',
    'MANAGE_TESTS_MARKS',
    'MANAGE_REPORT_CARDS',
    'MANAGE_PTM',
    'MANAGE_LEAVE',
    'MANAGE_WATCHLIST',
  ]),
  STUDENT: new Set<PermissionKey>(['SUBMIT_HOMEWORK']),
  PARENT: new Set<PermissionKey>(['MANAGE_PTM']),
};

export function normalizeRole(rawRole: string | null | undefined): UserRole {
  const upper = (rawRole || '').toUpperCase();
  if (USER_ROLES.includes(upper as UserRole)) {
    return upper as UserRole;
  }
  return 'STUDENT';
}

export function getDashboardPathForRole(role: UserRole): string {
  switch (role) {
    case 'ADMIN':
      return '/admin/dashboard';
    case 'PRINCIPAL':
      return '/principal/dashboard';
    case 'TEACHER':
      return '/teacher/dashboard';
    case 'PARENT':
      return '/parent/dashboard';
    case 'STUDENT':
    default:
      return '/student/dashboard';
  }
}

export async function getEffectivePermissions(role: UserRole): Promise<Set<PermissionKey>> {
  const base = new Set(DEFAULT_ROLE_PERMISSIONS[role] ?? []);
  if (role === 'ADMIN') {
    return new Set(ALL_PERMISSIONS);
  }

  const overrides = await prisma.rolePermission.findMany({
    where: { role },
    select: { permission: true, allowed: true },
  });

  for (const row of overrides) {
    const key = row.permission as PermissionKey;
    if (ALL_PERMISSIONS.includes(key)) {
      if (row.allowed) base.add(key);
      else base.delete(key);
    }
  }

  return base;
}

export async function hasPermission(
  role: UserRole,
  permission: PermissionKey
): Promise<boolean> {
  if (role === 'ADMIN') return true;

  const override = await prisma.rolePermission.findUnique({
    where: { role_permission: { role, permission } },
    select: { allowed: true },
  });

  if (override !== null) {
    return override.allowed;
  }

  return DEFAULT_ROLE_PERMISSIONS[role]?.has(permission) ?? false;
}
