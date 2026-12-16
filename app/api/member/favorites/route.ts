import { and, desc, eq } from 'drizzle-orm';
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { db } from '../../../../src/db/index.ts';
import { categories, documents, favorites } from '../../../../src/db/schema.ts';
import { ensureSeedData } from '../../../../src/db/seed.ts';
import { authenticateRequest } from '../../../../src/lib/auth-server.ts';

const toggleSchema = z.object({
  documentId: z.string().uuid(),
});

export async function GET(req: Request) {
  try {
    await ensureSeedData();
    const auth = await authenticateRequest(req);
    if (!auth.ok) {
      return NextResponse.json({ error: auth.error, code: auth.code }, { status: auth.status });
    }

    const items = await db
      .select({
        favoriteId: favorites.id,
        savedAt: favorites.createdAt,
        id: documents.id,
        titleKm: documents.titleKm,
        titleEn: documents.titleEn,
        descriptionKm: documents.descriptionKm,
        descriptionEn: documents.descriptionEn,
        documentNumber: documents.documentNumber,
        issuingAuthority: documents.issuingAuthority,
        language: documents.language,
        issueDate: documents.issueDate,
        verificationStatus: documents.verificationStatus,
        legalStatus: documents.legalStatus,
        currentFileFormat: documents.currentFileFormat,
        downloadCount: documents.downloadCount,
        categoryNameKm: categories.nameKm,
        categoryNameEn: categories.nameEn,
      })
      .from(favorites)
      .innerJoin(documents, eq(favorites.documentId, documents.id))
      .innerJoin(categories, eq(documents.categoryId, categories.id))
      .where(
        and(eq(favorites.userId, auth.actor.id), eq(documents.publicationStatus, 'published')),
      )
      .orderBy(desc(favorites.createdAt));

    return NextResponse.json({ items });
  } catch (error) {
    console.error('GET /api/member/favorites error:', error);
    return NextResponse.json({ error: 'Unable to load favorites.' }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    await ensureSeedData();
    const auth = await authenticateRequest(req);
    if (!auth.ok) {
      return NextResponse.json({ error: auth.error, code: auth.code }, { status: auth.status });
    }

    const body = await req.json();
    const parsed = toggleSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Valid documentId required.' }, { status: 400 });
    }

    const [docRow] = await db
      .select({ id: documents.id, publicationStatus: documents.publicationStatus })
      .from(documents)
      .where(eq(documents.id, parsed.data.documentId))
      .limit(1);
    if (!docRow || docRow.publicationStatus !== 'published') {
      return NextResponse.json({ error: 'Document not available.' }, { status: 404 });
    }

    const existing = await db
      .select({ id: favorites.id })
      .from(favorites)
      .where(
        and(eq(favorites.userId, auth.actor.id), eq(favorites.documentId, parsed.data.documentId)),
      )
      .limit(1);

    if (existing.length > 0) {
      await db.delete(favorites).where(eq(favorites.id, existing[0].id));
      return NextResponse.json({ isFavorited: false });
    }

    await db.insert(favorites).values({
      userId: auth.actor.id,
      documentId: parsed.data.documentId,
    });
    return NextResponse.json({ isFavorited: true });
  } catch (error) {
    console.error('POST /api/member/favorites error:', error);
    return NextResponse.json({ error: 'Unable to update favorite.' }, { status: 500 });
  }
}
