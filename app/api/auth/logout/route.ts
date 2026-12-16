import { NextResponse } from 'next/server';
import { buildSessionCookieHeader } from '../../../../src/lib/auth-server.ts';

export async function POST() {
  const response = NextResponse.json({ message: 'Signed out successfully.' });
  response.headers.set('Set-Cookie', buildSessionCookieHeader('', true));
  response.headers.set('Cache-Control', 'no-store');
  return response;
}
