import { eq } from 'drizzle-orm';
import { NextResponse } from 'next/server';
import { db } from '../../../../src/db/index.ts';
import { profiles } from '../../../../src/db/schema.ts';
import { ensureSeedData } from '../../../../src/db/seed.ts';
import { recordAuditLog } from '../../../../src/lib/auth-server.ts';
import {
  checkRateLimit,
  generateOpaqueToken,
  hashOpaqueToken,
} from '../../../../src/lib/security.ts';
import { forgotPasswordSchema } from '../../../../src/lib/validation.ts';

export async function POST(req: Request) {
  try {
    await ensureSeedData();
    const ip = req.headers.get('x-forwarded-for') || 'local';
    const rate = checkRateLimit(`forgot:${ip}`, 10, 60_000);
    if (!rate.allowed) {
      return NextResponse.json(
        { error: 'Too many password reset requests. Please try again later.' },
        { status: 429 },
      );
    }

    const body = await req.json();
    const parsed = forgotPasswordSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Please enter a valid email address.' }, { status: 400 });
    }

    const normalizedEmail = parsed.data.email.toLowerCase();
    const [profile] = await db
      .select({ id: profiles.id, email: profiles.email })
      .from(profiles)
      .where(eq(profiles.email, normalizedEmail))
      .limit(1);

    let resetTokenForPreview: string | undefined;
    if (profile) {
      const rawToken = generateOpaqueToken(24);
      const tokenHash = hashOpaqueToken(rawToken);
      const expiresAt = new Date(Date.now() + 30 * 60 * 1000);
      await db
        .update(profiles)
        .set({
          passwordResetTokenHash: tokenHash,
          passwordResetExpiresAt: expiresAt,
          updatedAt: new Date(),
        })
        .where(eq(profiles.id, profile.id));

      await recordAuditLog({
        actorId: profile.id,
        actorEmail: profile.email,
        action: 'PASSWORD_RESET_REQUESTED',
        entityType: 'profile',
        entityId: profile.id,
      });

      const smtpConfigured = Boolean(process.env['SMTP_HOST'] && process.env['SMTP_USER']);
      if (!smtpConfigured) {
        resetTokenForPreview = rawToken;
      }
    }

    return NextResponse.json({
      message: 'If an account matches that email, a password reset link has been prepared.',
      resetToken: resetTokenForPreview,
    });
  } catch (error) {
    console.error('Forgot password error:', error);
    return NextResponse.json({ error: 'Unable to process reset request.' }, { status: 500 });
  }
}
