import { eq } from 'drizzle-orm';
import { NextResponse } from 'next/server';
import { db } from '../../../../../src/db/index.ts';
import { profiles, roles, userRoles } from '../../../../../src/db/schema.ts';
import { ensureSeedData } from '../../../../../src/db/seed.ts';
import {
  authenticateRequest,
  loadActorByProfileId,
  recordAuditLog,
} from '../../../../../src/lib/auth-server.ts';
import { canAssignRole, canManageUsers, type RoleCode } from '../../../../../src/lib/rbac.ts';
import { userRoleSchema, userStatusSchema } from '../../../../../src/lib/validation.ts';

export async function PATCH(req: Request, context: { params: Promise<{ id: string }> }) {
  try {
    await ensureSeedData();
    const auth = await authenticateRequest(req);
    if (!auth.ok) {
      return NextResponse.json({ error: auth.error, code: auth.code }, { status: auth.status });
    }
    if (!canManageUsers(auth.actor.roles)) {
      return NextResponse.json({ error: 'Admin permissions required.' }, { status: 403 });
    }

    const { id } = await context.params;
    const body = (await req.json()) as { accountStatus?: string; roleCode?: string };
    const target = await loadActorByProfileId(id);
    if (!target) {
      return NextResponse.json({ error: 'User not found.' }, { status: 404 });
    }

    // Prevent non-super-admins from altering super_admin or admin accounts
    if (
      (target.roles.includes('super_admin') || target.roles.includes('admin')) &&
      !auth.actor.roles.includes('super_admin')
    ) {
      return NextResponse.json(
        { error: 'Only a Super Admin can modify administrator accounts.' },
        { status: 403 },
      );
    }

    if (body.accountStatus !== undefined) {
      const parsed = userStatusSchema.safeParse({ accountStatus: body.accountStatus });
      if (!parsed.success) {
        return NextResponse.json({ error: 'Invalid account status.' }, { status: 400 });
      }
      if (id === auth.actor.id && parsed.data.accountStatus === 'suspended') {
        return NextResponse.json(
          { error: 'You cannot suspend your own account.' },
          { status: 400 },
        );
      }
      await db
        .update(profiles)
        .set({ accountStatus: parsed.data.accountStatus, updatedAt: new Date() })
        .where(eq(profiles.id, id));

      await recordAuditLog({
        actorId: auth.actor.id,
        actorEmail: auth.actor.email,
        action:
          parsed.data.accountStatus === 'suspended' ? 'USER_SUSPENDED' : 'USER_REACTIVATED',
        entityType: 'profile',
        entityId: id,
        metadata: { targetEmail: target.email },
      });
    }

    if (body.roleCode !== undefined) {
      const parsed = userRoleSchema.safeParse({ roleCode: body.roleCode });
      if (!parsed.success) {
        return NextResponse.json({ error: 'Invalid role code.' }, { status: 400 });
      }
      const nextRole = parsed.data.roleCode as RoleCode;
      if (!canAssignRole(auth.actor.roles, nextRole)) {
        return NextResponse.json(
          { error: 'Only a Super Admin can assign Admin or Super Admin roles.' },
          { status: 403 },
        );
      }
      if (id === auth.actor.id && nextRole !== 'super_admin' && auth.actor.roles.includes('super_admin')) {
        return NextResponse.json(
          { error: 'Super Admin cannot demote their own primary role.' },
          { status: 400 },
        );
      }

      const [roleRow] = await db.select().from(roles).where(eq(roles.code, nextRole)).limit(1);
      if (!roleRow) {
        return NextResponse.json({ error: 'Role not found.' }, { status: 404 });
      }

      await db.delete(userRoles).where(eq(userRoles.userId, id));
      await db.insert(userRoles).values({
        userId: id,
        roleId: roleRow.id,
        assignedBy: auth.actor.id,
      });

      await recordAuditLog({
        actorId: auth.actor.id,
        actorEmail: auth.actor.email,
        action: 'USER_ROLE_CHANGED',
        entityType: 'user_roles',
        entityId: id,
        metadata: { targetEmail: target.email, previousRole: target.primaryRole, newRole: nextRole },
      });
    }

    const updated = await loadActorByProfileId(id);
    return NextResponse.json({ user: updated });
  } catch (error) {
    console.error('PATCH /api/admin/users/[id] error:', error);
    return NextResponse.json({ error: 'Unable to update user account.' }, { status: 500 });
  }
}
