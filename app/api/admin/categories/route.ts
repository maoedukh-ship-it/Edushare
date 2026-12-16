import { eq } from 'drizzle-orm';
import { NextResponse } from 'next/server';
import { db } from '../../../../src/db/index.ts';
import { categories } from '../../../../src/db/schema.ts';
import { ensureSeedData } from '../../../../src/db/seed.ts';
import { authenticateRequest, recordAuditLog } from '../../../../src/lib/auth-server.ts';
import { canManageTaxonomy } from '../../../../src/lib/rbac.ts';
import { categorySchema } from '../../../../src/lib/validation.ts';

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
    const parsed = categorySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid category data.' },
        { status: 400 },
      );
    }

    const [created] = await db
      .insert(categories)
      .values({
        parentId: parsed.data.parentId || null,
        slug: parsed.data.slug,
        nameKm: parsed.data.nameKm,
        nameEn: parsed.data.nameEn,
        descriptionKm: parsed.data.descriptionKm || null,
        descriptionEn: parsed.data.descriptionEn || null,
        icon: parsed.data.icon,
        sortOrder: parsed.data.sortOrder,
        isActive: parsed.data.isActive,
      })
      .returning();

    await recordAuditLog({
      actorId: auth.actor.id,
      actorEmail: auth.actor.email,
      action: 'CATEGORY_CREATED',
      entityType: 'category',
      entityId: created.id,
      metadata: { slug: created.slug, parentId: created.parentId },
    });

    return NextResponse.json({ category: created }, { status: 201 });
  } catch (error) {
    console.error('POST /api/admin/categories error:', error);
    return NextResponse.json(
      { error: 'Unable to create category. Ensure slug is unique.' },
      { status: 400 },
    );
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
      return NextResponse.json({ error: 'Category id is required.' }, { status: 400 });
    }

    await db.delete(categories).where(eq(categories.id, id));
    await recordAuditLog({
      actorId: auth.actor.id,
      actorEmail: auth.actor.email,
      action: 'CATEGORY_DELETED',
      entityType: 'category',
      entityId: id,
    });

    return NextResponse.json({ message: 'Category removed.' });
  } catch (error) {
    console.error('DELETE /api/admin/categories error:', error);
    return NextResponse.json(
      { error: 'Cannot delete a category that still contains documents.' },
      { status: 409 },
    );
  }
}
