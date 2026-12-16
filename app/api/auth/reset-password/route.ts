import { eq } from 'drizzle-orm';
import { NextResponse } from 'next/server';
import { db } from '../../../../src/db/index.ts';
import { profiles } from '../../../../src/db/schema.ts';
import { ensureSeedData } from '../../../../src/db/seed.ts';
import { recordAuditLog } from '../../../../src/lib/auth-server.ts';
import { hashOpaqueToken, hashPassword } from '../../../../src/lib/security.ts';
import { resetPasswordSchema } from '../../../../src/lib/validation.ts';

export async function POST(req: Request) {
  try {
    await ensureSeedData();
    const body = await req.json();
    const parsed = resetPasswordSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid password reset request.' },
        { status: 400 },
      );
    }

    const tokenHash = hashOpaqueToken(parsed.data.token);
    const [profile] = await db
      .select()
      .from(profiles)
      .where(eq(profiles.passwordResetTokenHash, tokenHash))
      .limit(1);

    if (!profile) {
      return NextResponse.json(
        { error: 'Reset link is invalid or has already been used.' },
        { status: 400 },
      );
    }

    if (profile.passwordResetExpiresAt && profile.passwordResetExpiresAt.getTime() < Date.now()) {
      return NextResponse.json(
        { error: 'Reset link has expired. Please request a new one.' },
        { status: 400 },
      );
    }

    await db
      .update(profiles)
      .set({
        passwordHash: hashPassword(parsed.data.password),
        passwordResetTokenHash: null,
        passwordResetExpiresAt: null,
        emailVerified: true,
        updatedAt: new Date(),
      })
      .where(eq(profiles.id, profile.id));

    await recordAuditLog({
      actorId: profile.id,
      actorEmail: profile.email,
      action: 'PASSWORD_RESET_COMPLETED',
      entityType: 'profile',
      entityId: profile.id,
    });

    return NextResponse.json({ message: 'Your password has been updated. You can now sign in.' });
  } catch (error) {
    console.error('Reset password error:', error);
    return NextResponse.json({ error: 'Unable to reset password.' }, { status: 500 });
  }
}
