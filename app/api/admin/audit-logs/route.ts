import { desc } from 'drizzle-orm';
import { NextResponse } from 'next/server';
import { db } from '../../../../src/db/index.ts';
import { auditLogs } from '../../../../src/db/schema.ts';
import { ensureSeedData } from '../../../../src/db/seed.ts';
import { authenticateRequest } from '../../../../src/lib/auth-server.ts';
import { canManageAuditAndSettings } from '../../../../src/lib/rbac.ts';

export async function GET(req: Request) {
  try {
    await ensureSeedData();
    const auth = await authenticateRequest(req);
    if (!auth.ok) {
      return NextResponse.json({ error: auth.error, code: auth.code }, { status: auth.status });
    }
    if (!canManageAuditAndSettings(auth.actor.roles)) {
      return NextResponse.json(
        { error: 'Super Admin permissions are required to view audit logs.' },
        { status: 403 },
      );
    }

    const logs = await db
      .select()
      .from(auditLogs)
      .orderBy(desc(auditLogs.createdAt))
      .limit(150);

    return NextResponse.json({ logs });
  } catch (error) {
    console.error('GET /api/admin/audit-logs error:', error);
    return NextResponse.json({ error: 'Unable to load audit logs.' }, { status: 500 });
  }
}
