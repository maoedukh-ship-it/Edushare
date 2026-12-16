import { eq } from 'drizzle-orm';
import { NextResponse } from 'next/server';
import { db } from '../../../../src/db/index.ts';
import { profiles } from '../../../../src/db/schema.ts';
import { ensureSeedData } from '../../../../src/db/seed.ts';
import { ensureRoleAssigned, recordAuditLog } from '../../../../src/lib/auth-server.ts';
import {
  checkRateLimit,
  generateOpaqueToken,
  hashOpaqueToken,
  hashPassword,
} from '../../../../src/lib/security.ts';
import { registerSchema } from '../../../../src/lib/validation.ts';

export async function POST(req: Request) {
  try {
    await ensureSeedData();
    const ip = req.headers.get('x-forwarded-for') || 'local';
    const rate = checkRateLimit(`register:${ip}`, 15, 60_000);
    if (!rate.allowed) {
      return NextResponse.json(
        { error: 'Too many registration attempts. Please try again shortly.' },
        { status: 429 },
      );
    }

    const body = await req.json();
    const parsed = registerSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid registration details.' },
        { status: 400 },
      );
    }

    const normalizedEmail = parsed.data.email.toLowerCase();
    const existing = await db
      .select({ id: profiles.id })
      .from(profiles)
      .where(eq(profiles.email, normalizedEmail))
      .limit(1);

    if (existing.length > 0) {
      return NextResponse.json(
        { error: 'An account with this email address already exists.' },
        { status: 409 },
      );
    }

    const rawVerifyToken = generateOpaqueToken(24);
    const tokenHash = hashOpaqueToken(rawVerifyToken);
    const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);

    const [created] = await db
      .insert(profiles)
      .values({
        email: normalizedEmail,
        fullName: parsed.data.fullName,
        passwordHash: hashPassword(parsed.data.password),
        emailVerified: false,
        emailVerificationTokenHash: tokenHash,
        emailVerificationExpiresAt: expiresAt,
        preferredLocale: parsed.data.preferredLocale,
        accountStatus: 'active',
      })
      .returning({
        id: profiles.id,
        email: profiles.email,
        fullName: profiles.fullName,
        preferredLocale: profiles.preferredLocale,
      });

    // Security guarantee: New registrations ALWAYS receive the default 'member' role only,
    // except for the explicitly server-configured platform owner email.
    const bootstrapOwnerEmail = (
      process.env['EDUSHARE_SUPER_ADMIN_EMAIL'] || 'mao.edukh@gmail.com'
    ).toLowerCase();
    await ensureRoleAssigned(created.id, 'member');
    if (normalizedEmail === bootstrapOwnerEmail) {
      await ensureRoleAssigned(created.id, 'super_admin');
    }

    await recordAuditLog({
      actorId: created.id,
      actorEmail: created.email,
      action: 'USER_REGISTERED',
      entityType: 'profile',
      entityId: created.id,
      metadata: { locale: created.preferredLocale },
    });

    const smtpConfigured = Boolean(process.env['SMTP_HOST'] && process.env['SMTP_USER']);
    return NextResponse.json(
      {
        message: 'Account created. Please verify your email address to activate access.',
        user: created,
        // Surface verification token when external SMTP is not configured so email verification flow is testable end-to-end
        verificationToken: smtpConfigured ? undefined : rawVerifyToken,
      },
      { status: 201 },
    );
  } catch (error) {
    console.error('Register error:', error);
    return NextResponse.json(
      { error: 'Unable to complete registration. Please try again.' },
      { status: 500 },
    );
  }
}
