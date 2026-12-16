import { eq } from 'drizzle-orm';
import { NextResponse } from 'next/server';
import { db } from '../../../../src/db/index.ts';
import { tags } from '../../../../src/db/schema.ts';
import { ensureSeedData } from '../../../../src/db/seed.ts';
import { authenticateRequest, recordAuditLog } from '../../../../src/lib/auth-server.ts';
import { canManageTaxonomy } from '../../../../src/lib/rbac.ts';
import { tagSchema } from '../../../../src/lib/validation.ts';

export async function POST(req: Request) {
  try {
    await ensureSeedData();
    const auth = await authenticateRequest(req);
    if (!auth.ok) {
      return NextResponse.json({ error: auth.error, code: auth.code }, { status: auth.status });
    }
    if (!canManageTaxonomy(auth.actor.roles)) {
      return NextResponse.json({ error: 'Admin permissions required.' }, { status: 403 });
    }

    const body = await req.json();
    const parsed = tagSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid tag data.' },
        { status: 400 },
      );
    }

    const [created] = await db
      .insert(tags)
      .values({
        slug: parsed.data.slug,
        nameKm: parsed.data.nameKm,
        nameEn: parsed.data.nameEn,
      })
      .returning();

    await recordAuditLog({
      actorId: auth.actor.id,
      actorEmail: auth.actor.email,
      action: 'TAG_CREATED',
      entityType: 'tag',
      entityId: created.id,
      metadata: { slug: created.slug },
    });

    return NextResponse.json({ tag: created }, { status: 201 });
  } catch (error) {
    console.error('POST /api/admin/tags error:', error);
    return NextResponse.json({ error: 'Unable to create tag. Ensure slug is unique.' }, { status: 400 });
  }
}

export async function DELETE(req: Request) {
  try {
    await ensureSeedData();
    const auth = await authenticateRequest(req);
    if (!auth.ok) {
      return NextResponse.json({ error: auth.error, code: auth.code }, { status: auth.status });
    }
    if (!canManageTaxonomy(auth.actor.roles)) {
      return NextResponse.json({ error: 'Admin permissions required.' }, { status: 403 });
    }

    const url = new URL(req.url);
    const id = url.searchParams.get('id');
    if (!id) {
      return NextResponse.json({ error: 'Tag id is required.' }, { status: 400 });
    }

    await db.delete(tags).where(eq(tags.id, id));
    await recordAuditLog({
      actorId: auth.actor.id,
      actorEmail: auth.actor.email,
      action: 'TAG_DELETED',
      entityType: 'tag',
      entityId: id,
    });

    return NextResponse.json({ message: 'Tag deleted.' });
  } catch (error) {
    console.error('DELETE /api/admin/tags error:', error);
    return NextResponse.json({ error: 'Unable to delete tag.' }, { status: 500 });
  }
}
