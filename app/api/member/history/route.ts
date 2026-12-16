import { desc, eq } from 'drizzle-orm';
import { NextResponse } from 'next/server';
import { db } from '../../../../src/db/index.ts';
import { categories, documents, downloadEvents } from '../../../../src/db/schema.ts';
import { ensureSeedData } from '../../../../src/db/seed.ts';
import { authenticateRequest } from '../../../../src/lib/auth-server.ts';

export async function GET(req: Request) {
  try {
    await ensureSeedData();
    const auth = await authenticateRequest(req);
    if (!auth.ok) {
      return NextResponse.json({ error: auth.error, code: auth.code }, { status: auth.status });
    }

    const items = await db
      .select({
        id: downloadEvents.id,
        actionType: downloadEvents.actionType,
        downloadedAt: downloadEvents.downloadedAt,
        documentId: documents.id,
        titleKm: documents.titleKm,
        titleEn: documents.titleEn,
        documentNumber: documents.documentNumber,
        language: documents.language,
        currentFileFormat: documents.currentFileFormat,
        categoryNameKm: categories.nameKm,
        categoryNameEn: categories.nameEn,
      })
      .from(downloadEvents)
      .innerJoin(documents, eq(downloadEvents.documentId, documents.id))
      .innerJoin(categories, eq(documents.categoryId, categories.id))
      .where(eq(downloadEvents.userId, auth.actor.id))
      .orderBy(desc(downloadEvents.downloadedAt))
      .limit(100);

    return NextResponse.json({ items });
  } catch (error) {
    console.error('GET /api/member/history error:', error);
    return NextResponse.json({ error: 'Unable to load download history.' }, { status: 500 });
  }
}
