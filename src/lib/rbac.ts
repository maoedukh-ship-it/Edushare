export type RoleCode = 'super_admin' | 'admin' | 'moderator' | 'member';

export const ROLE_RANK: Record<RoleCode, number> = {
  member: 10,
  moderator: 20,
  admin: 30,
  super_admin: 40,
};

export function getHighestRole(roles: RoleCode[]): RoleCode {
  if (roles.includes('super_admin')) return 'super_admin';
  if (roles.includes('admin')) return 'admin';
  if (roles.includes('moderator')) return 'moderator';
  return 'member';
}

export function hasMinimumRole(roles: RoleCode[], minRole: RoleCode): boolean {
  const highest = getHighestRole(roles);
  return ROLE_RANK[highest] >= ROLE_RANK[minRole];
}

export function canAccessAdminPortal(roles: RoleCode[]): boolean {
  return hasMinimumRole(roles, 'moderator');
}

export function canReviewSubmissions(roles: RoleCode[]): boolean {
  return hasMinimumRole(roles, 'moderator');
}

export function canManageDocuments(roles: RoleCode[]): boolean {
  return hasMinimumRole(roles, 'admin');
}

export function canManageTaxonomy(roles: RoleCode[]): boolean {
  return hasMinimumRole(roles, 'admin');
}

export function canManageUsers(roles: RoleCode[]): boolean {
  return hasMinimumRole(roles, 'admin');
}

export function canViewAnalytics(roles: RoleCode[]): boolean {
  return hasMinimumRole(roles, 'admin');
}

export function canManageAuditAndSettings(roles: RoleCode[]): boolean {
  return hasMinimumRole(roles, 'super_admin');
}

/**
 * Strictly prevents privilege escalation:
 * - Only Super Admin can assign or revoke 'super_admin' or 'admin' roles.
 * - Admin can assign 'moderator' or 'member' roles.
 * - Moderator and Member cannot assign any roles.
 */
export function canAssignRole(actorRoles: RoleCode[], targetRole: RoleCode): boolean {
  if (actorRoles.includes('super_admin')) return true;
  if (actorRoles.includes('admin')) {
    return targetRole === 'moderator' || targetRole === 'member';
  }
  return false;
}

export interface DocumentAccessTarget {
  publicationStatus: string;
  uploadedBy?: string | null;
}

/**
 * Members may view published documents or their own pending/draft submissions.
 * Unpublished, pending, archived, or rejected documents belonging to others are denied.
 */
export function canViewDocument(
  actorRoles: RoleCode[],
  doc: DocumentAccessTarget,
  actorId: string,
): boolean {
  if (hasMinimumRole(actorRoles, 'moderator')) return true;
  if (doc.publicationStatus === 'published') return true;
  if (doc.uploadedBy && doc.uploadedBy === actorId) return true;
  return false;
}

/**
 * Ordinary members can ONLY preview/download PUBLISHED documents.
 * Unpublished, pending, archived, and rejected documents are strictly denied for members.
 */
export function canDownloadDocument(actorRoles: RoleCode[], doc: DocumentAccessTarget): boolean {
  if (hasMinimumRole(actorRoles, 'moderator')) return true;
  return doc.publicationStatus === 'published';
}
