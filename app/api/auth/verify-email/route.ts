import { eq } from 'drizzle-orm';
import { NextResponse } from 'next/server';
import { db } from '../../../../src/db/index.ts';
import { profiles } from '../../../../src/db/schema.ts';
import { ensureSeedData } from '../../../../src/db/seed.ts';
import {
  buildSessionCookieHeader,
  loadActorByProfileId,
  recordAuditLog,
} from '../../../../src/lib/auth-server.ts';
import { createSessionToken, hashOpaqueToken } from '../../../../src/lib/security.ts';
import { verifyEmailSchema } from '../../../../src/lib/validation.ts';

export async function POST(req: Request) {
  try {
    await ensureSeedData();
    const body = await req.json();
    const parsed = verifyEmailSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Invalid verification token.' }, { status: 400 });
    }

    const tokenHash = hashOpaqueToken(parsed.data.token);
    const [profile] = await db
      .select()
      .from(profiles)
      .where(eq(profiles.emailVerificationTokenHash, tokenHash))
      .limit(1);

    if (!profile) {
      return NextResponse.json(
        { error: 'Verification link is invalid or has already been used.' },
        { status: 400 },
      );
    }

    if (
      profile.emailVerificationExpiresAt &&
      profile.emailVerificationExpiresAt.getTime() < Date.now()
    ) {
      return NextResponse.json(
        { error: 'Verification link has expired. Please request a new link.' },
        { status: 400 },
      );
    }

    await db
      .update(profiles)
      .set({
        emailVerified: true,
        emailVerificationTokenHash: null,
        emailVerificationExpiresAt: null,
        lastLoginAt: new Date(),
        updatedAt: new Date(),
      })
      .where(eq(profiles.id, profile.id));

    const actor = await loadActorByProfileId(profile.id);
    if (!actor) {
      return NextResponse.json({ error: 'Profile not found.' }, { status: 404 });
    }

    const sessionToken = createSessionToken(actor.id, actor.email);
    await recordAuditLog({
      actorId: actor.id,
      actorEmail: actor.email,
      action: 'EMAIL_VERIFIED',
      entityType: 'profile',
      entityId: actor.id,
    });

    const response = NextResponse.json({
      message: 'Email verified successfully.',
      user: actor,
      token: sessionToken,
    });
    response.headers.set('Set-Cookie', buildSessionCookieHeader(sessionToken));
    return response;
  } catch (error) {
    console.error('Verify email error:', error);
    return NextResponse.json({ error: 'Unable to verify email right now.' }, { status: 500 });
  }
}
