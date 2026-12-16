import { asc, count, eq } from 'drizzle-orm';
import { NextResponse } from 'next/server';
import { db } from '../../../src/db/index.ts';
import { categories, documents, tags } from '../../../src/db/schema.ts';
import { ensureSeedData } from '../../../src/db/seed.ts';
import { authenticateRequest } from '../../../src/lib/auth-server.ts';

export async function GET(req: Request) {
  try {
    await ensureSeedData();
    const auth = await authenticateRequest(req);
    if (!auth.ok) {
      return NextResponse.json({ error: auth.error, code: auth.code }, { status: auth.status });
    }

    const [allCategories, allTags, docCounts] = await Promise.all([
      db.select().from(categories).orderBy(asc(categories.sortOrder), asc(categories.nameEn)),
      db.select().from(tags).orderBy(asc(tags.nameEn)),
      db
        .select({ categoryId: documents.categoryId, total: count() })
        .from(documents)
        .where(eq(documents.publicationStatus, 'published'))
        .groupBy(documents.categoryId),
    ]);

    const subDocCounts = await db
      .select({ subcategoryId: documents.subcategoryId, total: count() })
      .from(documents)
      .where(eq(documents.publicationStatus, 'published'))
      .groupBy(documents.subcategoryId);

    const mainCountMap = new Map(docCounts.map((r) => [r.categoryId, Number(r.total)]));
    const subCountMap = new Map(
      subDocCounts
        .filter((r) => Boolean(r.subcategoryId))
        .map((r) => [r.subcategoryId as string, Number(r.total)]),
    );

    const enriched = allCategories.map((c) => ({
      ...c,
      documentCount: c.parentId ? (subCountMap.get(c.id) ?? 0) : (mainCountMap.get(c.id) ?? 0),
    }));

    return NextResponse.json({ categories: enriched, tags: allTags });
  } catch (error) {
    console.error('GET /api/taxonomy error:', error);
    return NextResponse.json({ error: 'Unable to load categories and tags.' }, { status: 500 });
  }
}
