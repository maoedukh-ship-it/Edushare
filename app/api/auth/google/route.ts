import { NextResponse } from 'next/server';
import { ensureSeedData } from '../../../../src/db/seed.ts';
import {
  buildSessionCookieHeader,
  recordAuditLog,
  syncFirebaseUserToProfile,
} from '../../../../src/lib/auth-server.ts';
import { adminAuth } from '../../../../src/lib/firebase-admin.ts';
import { createSessionToken } from '../../../../src/lib/security.ts';

export async function POST(req: Request) {
  try {
    await ensureSeedData();
    const authHeader = req.headers.get('authorization');
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return NextResponse.json({ error: 'Missing Google ID token.' }, { status: 401 });
    }
    const idToken = authHeader.slice('Bearer '.length).trim();
    if (!idToken) {
      return NextResponse.json({ error: 'Empty Google ID token.' }, { status: 401 });
    }

    const decoded = await adminAuth.verifyIdToken(idToken);
    if (!decoded.email) {
      return NextResponse.json(
        { error: 'Google account must provide a verified email address.' },
        { status: 400 },
      );
    }

    const actor = await syncFirebaseUserToProfile({
      uid: decoded.uid,
      email: decoded.email,
      fullName: decoded.name || decoded.email.split('@')[0],
      avatarUrl: decoded.picture ?? null,
      emailVerified: Boolean(decoded.email_verified ?? true),
    });

    if (actor.accountStatus === 'suspended') {
      return NextResponse.json(
        {
          error: 'Your account has been suspended. Please contact an administrator.',
          code: 'SUSPENDED',
        },
        { status: 403 },
      );
    }

    const sessionToken = createSessionToken(actor.id, actor.email);
    await recordAuditLog({
      actorId: actor.id,
      actorEmail: actor.email,
      action: 'USER_LOGIN_GOOGLE',
      entityType: 'profile',
      entityId: actor.id,
    });

    const response = NextResponse.json({ user: actor, token: sessionToken });
    response.headers.set('Set-Cookie', buildSessionCookieHeader(sessionToken));
    response.headers.set('Cache-Control', 'no-store');
    return response;
  } catch (error) {
    console.error('Google OAuth sync error:', error);
    return NextResponse.json(
      { error: 'Unable to verify Google Sign-In credentials.' },
      { status: 401 },
    );
  }
}
