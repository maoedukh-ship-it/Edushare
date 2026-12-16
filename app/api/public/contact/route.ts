import { NextResponse } from 'next/server';
import { db } from '../../../../src/db/index.ts';
import { contactMessages } from '../../../../src/db/schema.ts';
import { ensureSeedData } from '../../../../src/db/seed.ts';
import { checkRateLimit } from '../../../../src/lib/security.ts';
import { contactMessageSchema } from '../../../../src/lib/validation.ts';

export async function POST(req: Request) {
  try {
    await ensureSeedData();
    const ip = req.headers.get('x-forwarded-for') || 'local';
    const rate = checkRateLimit(`contact:${ip}`, 10, 60_000);
    if (!rate.allowed) {
      return NextResponse.json(
        { error: 'Too many messages sent. Please try again shortly.' },
        { status: 429 },
      );
    }

    const body = await req.json();
    const parsed = contactMessageSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Please complete all required fields.' },
        { status: 400 },
      );
    }

    const [saved] = await db
      .insert(contactMessages)
      .values({
        name: parsed.data.name,
        email: parsed.data.email,
        subject: parsed.data.subject,
        message: parsed.data.message,
        locale: parsed.data.locale,
      })
      .returning({ id: contactMessages.id, createdAt: contactMessages.createdAt });

    return NextResponse.json({ message: 'Inquiry recorded.', id: saved.id }, { status: 201 });
  } catch (error) {
    console.error('POST /api/public/contact error:', error);
    return NextResponse.json({ error: 'Unable to submit message.' }, { status: 500 });
  }
}
