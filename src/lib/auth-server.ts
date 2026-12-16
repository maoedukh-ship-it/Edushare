import { eq } from 'drizzle-orm';
import { db } from '../db/index.ts';
import { auditLogs, profiles, roles, userRoles } from '../db/schema.ts';
import { adminAuth } from './firebase-admin.ts';
import { getHighestRole, type RoleCode } from './rbac.ts';
import { verifySessionToken } from './security.ts';

export const SESSION_COOKIE_NAME = 'edushare_session';

const INITIAL_SUPER_ADMIN_EMAIL = (
  process.env['EDUSHARE_SUPER_ADMIN_EMAIL'] || 'mao.edukh@gmail.com'
).toLowerCase();

export interface AuthenticatedActor {
  id: string;
  email: string;
  fullName: string;
  preferredLocale: 'km' | 'en';
  accountStatus: 'active' | 'suspended';
  emailVerified: boolean;
  organization: string | null;
  jobTitle: string | null;
  bio: string | null;
  avatarUrl: string | null;
  roles: RoleCode[];
  primaryRole: RoleCode;
}

export function extractCookieValue(cookieHeader: string | null, name: string): string | null {
  if (!cookieHeader) return null;
  const parts = cookieHeader.split(';');
  for (const part of parts) {
    const [k, ...rest] = part.trim().split('=');
    if (k === name) {
      return decodeURIComponent(rest.join('='));
    }
  }
  return null;
}

export async function ensureRoleAssigned(
  profileId: string,
  roleCode: RoleCode,
  assignedBy?: string | null,
): Promise<void> {
  const [roleRow] = await db.select().from(roles).where(eq(roles.code, roleCode)).limit(1);
  if (!roleRow) return;
  await db
    .insert(userRoles)
    .values({
      userId: profileId,
      roleId: roleRow.id,
      assignedBy: assignedBy ?? null,
    })
    .onConflictDoNothing();
}

export async function loadActorByProfileId(profileId: string): Promise<AuthenticatedActor | null> {
  const [profile] = await db
    .select()
    .from(profiles)
    .where(eq(profiles.id, profileId))
    .limit(1);
  if (!profile) return null;

  const assigned = await db
    .select({ code: roles.code })
    .from(userRoles)
    .innerJoin(roles, eq(userRoles.roleId, roles.id))
    .where(eq(userRoles.userId, profile.id));

  let roleCodes = assigned.map((r) => r.code as RoleCode);
  if (roleCodes.length === 0) {
    const defaultRole: RoleCode =
      profile.email.toLowerCase() === INITIAL_SUPER_ADMIN_EMAIL ? 'super_admin' : 'member';
    await ensureRoleAssigned(profile.id, defaultRole);
    roleCodes = [defaultRole];
  } else if (
    profile.email.toLowerCase() === INITIAL_SUPER_ADMIN_EMAIL &&
    !roleCodes.includes('super_admin')
  ) {
    await ensureRoleAssigned(profile.id, 'super_admin');
    roleCodes.push('super_admin');
  }

  return {
    id: profile.id,
    email: profile.email,
    fullName: profile.fullName,
    preferredLocale: profile.preferredLocale === 'en' ? 'en' : 'km',
    accountStatus: profile.accountStatus === 'suspended' ? 'suspended' : 'active',
    emailVerified: profile.emailVerified,
    organization: profile.organization,
    jobTitle: profile.jobTitle,
    bio: profile.bio,
    avatarUrl: profile.avatarUrl,
    roles: roleCodes,
    primaryRole: getHighestRole(roleCodes),
  };
}

export async function syncFirebaseUserToProfile(params: {
  uid: string;
  email: string;
  fullName: string;
  avatarUrl?: string | null;
  emailVerified?: boolean;
}): Promise<AuthenticatedActor> {
  const normalizedEmail = params.email.trim().toLowerCase();
  const existingByEmail = await db
    .select()
    .from(profiles)
    .where(eq(profiles.email, normalizedEmail))
    .limit(1);

  let profileId: string;
  if (existingByEmail.length > 0) {
    const existing = existingByEmail[0];
    profileId = existing.id;
    await db
      .update(profiles)
      .set({
        firebaseUid: params.uid,
        fullName: existing.fullName || params.fullName,
        avatarUrl: params.avatarUrl || existing.avatarUrl,
        emailVerified: existing.emailVerified || Boolean(params.emailVerified),
        lastLoginAt: new Date(),
        updatedAt: new Date(),
      })
      .where(eq(profiles.id, existing.id));
  } else {
    const [created] = await db
      .insert(profiles)
      .values({
        firebaseUid: params.uid,
        email: normalizedEmail,
        fullName: params.fullName || normalizedEmail.split('@')[0],
        avatarUrl: params.avatarUrl ?? null,
        emailVerified: Boolean(params.emailVerified ?? true),
        preferredLocale: 'km',
        accountStatus: 'active',
        lastLoginAt: new Date(),
      })
      .onConflictDoUpdate({
        target: profiles.firebaseUid,
        set: {
          email: normalizedEmail,
          lastLoginAt: new Date(),
          updatedAt: new Date(),
        },
      })
      .returning();
    profileId = created.id;

    const assignedRole: RoleCode =
      normalizedEmail === INITIAL_SUPER_ADMIN_EMAIL ? 'super_admin' : 'member';
    await ensureRoleAssigned(profileId, assignedRole);
  }

  const actor = await loadActorByProfileId(profileId);
  if (!actor) {
    throw new Error('Unable to load synchronized user profile.');
  }
  return actor;
}

export type AuthResult =
  | { ok: true; actor: AuthenticatedActor }
  | { ok: false; status: 401 | 403; error: string; code: 'UNAUTHENTICATED' | 'SUSPENDED' | 'UNVERIFIED' };

/**
 * Verifies request authentication from either:
 * 1) Authorization: Bearer <EduShare Session Token | Firebase Google ID Token>
 * 2) HttpOnly Session Cookie (edushare_session)
 * Also enforces account suspension and returns server-resolved RBAC roles.
 */
export async function authenticateRequest(
  req: Request,
  options: { allowUnverified?: boolean } = {},
): Promise<AuthResult> {
  let token: string | null = null;
  let fromCookie = false;

  const authHeader = req.headers.get('authorization');
  if (authHeader && authHeader.startsWith('Bearer ')) {
    token = authHeader.slice('Bearer '.length).trim();
  }

  if (!token) {
    token = extractCookieValue(req.headers.get('cookie'), SESSION_COOKIE_NAME);
    fromCookie = Boolean(token);
  }

  if (!token) {
    return {
      ok: false,
      status: 401,
      error: 'Authentication required. Please sign in to continue.',
      code: 'UNAUTHENTICATED',
    };
  }

  // CSRF check for cookie-authenticated state-changing requests
  const method = req.method.toUpperCase();
  if (fromCookie && !['GET', 'HEAD', 'OPTIONS'].includes(method)) {
    const requestedWith = req.headers.get('x-requested-with');
    const origin = req.headers.get('origin');
    const host = req.headers.get('x-forwarded-host') || req.headers.get('host');
    const originMatches =
      origin && host ? origin.replace(/^https?:\/\//, '') === host : false;
    if (requestedWith !== 'EduShare' && !originMatches) {
      return {
        ok: false,
        status: 403,
        error: 'Invalid request origin.',
        code: 'UNAUTHENTICATED',
      };
    }
  }

  // 1. Try EduShare signed session token first (fast local HMAC check)
  const sessionPayload = verifySessionToken(token);
  if (sessionPayload) {
    const actor = await loadActorByProfileId(sessionPayload.sub);
    if (!actor) {
      return {
        ok: false,
        status: 401,
        error: 'Session is no longer valid.',
        code: 'UNAUTHENTICATED',
      };
    }
    if (actor.accountStatus === 'suspended') {
      return {
        ok: false,
        status: 403,
        error: 'Your account has been suspended. Please contact an administrator.',
        code: 'SUSPENDED',
      };
    }
    if (!options.allowUnverified && !actor.emailVerified) {
      return {
        ok: false,
        status: 403,
        error: 'Please verify your email address before accessing the library.',
        code: 'UNVERIFIED',
      };
    }
    return { ok: true, actor };
  }

  // 2. Try Firebase ID token (Google Sign-In)
  try {
    const decoded = await adminAuth.verifyIdToken(token);
    const email = decoded.email;
    if (!email) {
      return {
        ok: false,
        status: 401,
        error: 'Google account must provide a verified email address.',
        code: 'UNAUTHENTICATED',
      };
    }
    const actor = await syncFirebaseUserToProfile({
      uid: decoded.uid,
      email,
      fullName: decoded.name || email.split('@')[0],
      avatarUrl: decoded.picture ?? null,
      emailVerified: Boolean(decoded.email_verified ?? true),
    });
    if (actor.accountStatus === 'suspended') {
      return {
        ok: false,
        status: 403,
        error: 'Your account has been suspended. Please contact an administrator.',
        code: 'SUSPENDED',
      };
    }
    return { ok: true, actor };
  } catch {
    return {
      ok: false,
      status: 401,
      error: 'Invalid or expired authentication token.',
      code: 'UNAUTHENTICATED',
    };
  }
}

export function buildSessionCookieHeader(token: string, clear = false): string {
  if (clear) {
    return `${SESSION_COOKIE_NAME}=; Path=/; HttpOnly; Secure; SameSite=None; Partitioned; Max-Age=0`;
  }
  return `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}; Path=/; HttpOnly; Secure; SameSite=None; Partitioned; Max-Age=${60 * 60 * 12}`;
}

export async function recordAuditLog(params: {
  actorId?: string | null;
  actorEmail?: string | null;
  action: string;
  entityType: string;
  entityId?: string | null;
  metadata?: Record<string, unknown>;
}): Promise<void> {
  try {
    await db.insert(auditLogs).values({
      actorId: params.actorId ?? null,
      actorEmail: params.actorEmail ?? null,
      action: params.action,
      entityType: params.entityType,
      entityId: params.entityId ?? null,
      metadataJson: params.metadata ?? {},
    });
  } catch (error) {
    console.error('Failed to write audit log:', error);
  }
}
