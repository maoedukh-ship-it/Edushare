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
import {
  checkRateLimit,
  createSessionToken,
  verifyPassword,
} from '../../../../src/lib/security.ts';
import { loginSchema } from '../../../../src/lib/validation.ts';

export async function POST(req: Request) {
  try {
    await ensureSeedData();
    const ip = req.headers.get('x-forwarded-for') || 'local';
    const rate = checkRateLimit(`login:${ip}`, 25, 60_000);
    if (!rate.allowed) {
      return NextResponse.json(
        { error: 'Too many sign-in attempts. Please wait a minute.' },
        { status: 429 },
      );
    }

    const body = await req.json();
    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid credentials.' },
        { status: 400 },
      );
    }

    const normalizedEmail = parsed.data.email.toLowerCase();
    const [profile] = await db
      .select()
      .from(profiles)
      .where(eq(profiles.email, normalizedEmail))
      .limit(1);

    if (!profile || !verifyPassword(parsed.data.password, profile.passwordHash)) {
      return NextResponse.json(
        { error: 'Invalid email address or password.' },
        { status: 401 },
      );
    }

    if (profile.accountStatus === 'suspended') {
      return NextResponse.json(
        {
          error: 'Your account has been suspended. Please contact an EduShare administrator.',
          code: 'SUSPENDED',
        },
        { status: 403 },
      );
    }

    if (!profile.emailVerified) {
      return NextResponse.json(
        {
          error: 'Please verify your email address before signing in.',
          code: 'UNVERIFIED',
        },
        { status: 403 },
      );
    }

    await db
      .update(profiles)
      .set({ lastLoginAt: new Date(), updatedAt: new Date() })
      .where(eq(profiles.id, profile.id));

    const actor = await loadActorByProfileId(profile.id);
    if (!actor) {
      return NextResponse.json({ error: 'Unable to load user profile.' }, { status: 500 });
    }

    const sessionToken = createSessionToken(actor.id, actor.email);
    await recordAuditLog({
      actorId: actor.id,
      actorEmail: actor.email,
      action: 'USER_LOGIN_EMAIL',
      entityType: 'profile',
      entityId: actor.id,
    });

    const response = NextResponse.json({ user: actor, token: sessionToken });
    response.headers.set('Set-Cookie', buildSessionCookieHeader(sessionToken));
    response.headers.set('Cache-Control', 'no-store');
    return response;
  } catch (error) {
    console.error('Login error:', error);
    return NextResponse.json({ error: 'Unable to sign in right now.' }, { status: 500 });
  }
}
