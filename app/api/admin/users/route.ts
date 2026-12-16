import { desc, eq } from 'drizzle-orm';
import { NextResponse } from 'next/server';
import { db } from '../../../../src/db/index.ts';
import { profiles, roles, userRoles } from '../../../../src/db/schema.ts';
import { ensureSeedData } from '../../../../src/db/seed.ts';
import { authenticateRequest } from '../../../../src/lib/auth-server.ts';
import { canManageUsers, getHighestRole, type RoleCode } from '../../../../src/lib/rbac.ts';

export async function GET(req: Request) {
  try {
    await ensureSeedData();
    const auth = await authenticateRequest(req);
    if (!auth.ok) {
      return NextResponse.json({ error: auth.error, code: auth.code }, { status: auth.status });
    }
    if (!canManageUsers(auth.actor.roles)) {
      return NextResponse.json({ error: 'Admin permissions required.' }, { status: 403 });
    }

    const [allProfiles, allRoleLinks] = await Promise.all([
      db
        .select({
          id: profiles.id,
          email: profiles.email,
          fullName: profiles.fullName,
          preferredLocale: profiles.preferredLocale,
          accountStatus: profiles.accountStatus,
          emailVerified: profiles.emailVerified,
          organization: profiles.organization,
          lastLoginAt: profiles.lastLoginAt,
          createdAt: profiles.createdAt,
        })
        .from(profiles)
        .orderBy(desc(profiles.createdAt)),
      db
        .select({
          userId: userRoles.userId,
          roleCode: roles.code,
        })
        .from(userRoles)
        .innerJoin(roles, eq(userRoles.roleId, roles.id)),
    ]);

    const rolesByUser = new Map<string, RoleCode[]>();
    for (const link of allRoleLinks) {
      const list = rolesByUser.get(link.userId) ?? [];
      list.push(link.roleCode as RoleCode);
      rolesByUser.set(link.userId, list);
    }

    const users = allProfiles.map((p) => {
      const assigned = rolesByUser.get(p.id) ?? ['member'];
      return {
        ...p,
        roles: assigned,
        primaryRole: getHighestRole(assigned),
      };
    });

    return NextResponse.json({ users });
  } catch (error) {
    console.error('GET /api/admin/users error:', error);
    return NextResponse.json({ error: 'Unable to load users.' }, { status: 500 });
  }
}
