import { eq } from 'drizzle-orm';
import { NextResponse } from 'next/server';
import { db } from '../../../../src/db/index.ts';
import { profiles } from '../../../../src/db/schema.ts';
import { ensureSeedData } from '../../../../src/db/seed.ts';
import {
  authenticateRequest,
  loadActorByProfileId,
  recordAuditLog,
} from '../../../../src/lib/auth-server.ts';
import { updateProfileSchema } from '../../../../src/lib/validation.ts';

export async function GET(req: Request) {
  try {
    await ensureSeedData();
    const authResult = await authenticateRequest(req, { allowUnverified: true });
    if (!authResult.ok) {
      return NextResponse.json(
        { error: authResult.error, code: authResult.code },
        { status: authResult.status },
      );
    }
    const response = NextResponse.json({ user: authResult.actor });
    response.headers.set('Cache-Control', 'private, no-store');
    return response;
  } catch (error) {
    console.error('GET /api/auth/me error:', error);
    return NextResponse.json({ error: 'Unable to verify session.' }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  try {
    await ensureSeedData();
    const authResult = await authenticateRequest(req);
    if (!authResult.ok) {
      return NextResponse.json(
        { error: authResult.error, code: authResult.code },
        { status: authResult.status },
      );
    }

    const body = await req.json();
    const parsed = updateProfileSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid profile data.' },
        { status: 400 },
      );
    }

    await db
      .update(profiles)
      .set({
        fullName: parsed.data.fullName,
        preferredLocale: parsed.data.preferredLocale,
        organization: parsed.data.organization ?? null,
        jobTitle: parsed.data.jobTitle ?? null,
        bio: parsed.data.bio ?? null,
        updatedAt: new Date(),
      })
      .where(eq(profiles.id, authResult.actor.id));

    await recordAuditLog({
      actorId: authResult.actor.id,
      actorEmail: authResult.actor.email,
      action: 'PROFILE_UPDATED',
      entityType: 'profile',
      entityId: authResult.actor.id,
    });

    const updated = await loadActorByProfileId(authResult.actor.id);
    return NextResponse.json({ user: updated });
  } catch (error) {
    console.error('PATCH /api/auth/me error:', error);
    return NextResponse.json({ error: 'Unable to update profile.' }, { status: 500 });
  }
}
