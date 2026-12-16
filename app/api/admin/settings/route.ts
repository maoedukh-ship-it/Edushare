import { NextResponse } from 'next/server';
import { db } from '../../../../src/db/index.ts';
import { siteSettings } from '../../../../src/db/schema.ts';
import { ensureSeedData } from '../../../../src/db/seed.ts';
import { authenticateRequest, recordAuditLog } from '../../../../src/lib/auth-server.ts';
import { canManageAuditAndSettings, canViewAnalytics } from '../../../../src/lib/rbac.ts';
import { getPlatformSettings } from '../../../../src/lib/settings-server.ts';
import { siteSettingsUpdateSchema } from '../../../../src/lib/validation.ts';

export async function GET(req: Request) {
  try {
    await ensureSeedData();
    const auth = await authenticateRequest(req);
    if (!auth.ok) {
      return NextResponse.json({ error: auth.error, code: auth.code }, { status: auth.status });
    }
    if (!canViewAnalytics(auth.actor.roles)) {
      return NextResponse.json({ error: 'Admin permissions required.' }, { status: 403 });
    }

    const settings = await getPlatformSettings();
    return NextResponse.json({ settings });
  } catch (error) {
    console.error('GET /api/admin/settings error:', error);
    return NextResponse.json({ error: 'Unable to load system settings.' }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  try {
    await ensureSeedData();
    const auth = await authenticateRequest(req);
    if (!auth.ok) {
      return NextResponse.json({ error: auth.error, code: auth.code }, { status: auth.status });
    }
    if (!canManageAuditAndSettings(auth.actor.roles)) {
      return NextResponse.json(
        { error: 'Super Admin permissions are required to update system settings.' },
        { status: 403 },
      );
    }

    const body = await req.json();
    const parsed = siteSettingsUpdateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid settings payload.' },
        { status: 400 },
      );
    }

    const entries = Object.entries(parsed.data) as Array<[string, unknown]>;
    for (const [key, valueJson] of entries) {
      await db
        .insert(siteSettings)
        .values({
          key,
          valueJson,
          updatedBy: auth.actor.id,
          updatedAt: new Date(),
        })
        .onConflictDoUpdate({
          target: siteSettings.key,
          set: {
            valueJson,
            updatedBy: auth.actor.id,
            updatedAt: new Date(),
          },
        });
    }

    await recordAuditLog({
      actorId: auth.actor.id,
      actorEmail: auth.actor.email,
      action: 'SITE_SETTINGS_UPDATED',
      entityType: 'site_settings',
      entityId: 'global',
      metadata: parsed.data,
    });

    const settings = await getPlatformSettings();
    return NextResponse.json({ settings, message: 'System settings saved.' });
  } catch (error) {
    console.error('PATCH /api/admin/settings error:', error);
    return NextResponse.json({ error: 'Unable to save system settings.' }, { status: 500 });
  }
}
