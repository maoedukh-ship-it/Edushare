import { and, asc, count, desc, eq, isNull } from 'drizzle-orm';
import { NextResponse } from 'next/server';
import { db } from '../../../../src/db/index.ts';
import {
  categories,
  documents,
  downloadEvents,
  favorites,
} from '../../../../src/db/schema.ts';
import { ensureSeedData } from '../../../../src/db/seed.ts';
import { authenticateRequest } from '../../../../src/lib/auth-server.ts';

export async function GET(req: Request) {
  try {
    await ensureSeedData();
    const auth = await authenticateRequest(req);
    if (!auth.ok) {
      return NextResponse.json({ error: auth.error, code: auth.code }, { status: auth.status });
    }

    const userId = auth.actor.id;

    // Parallel real DB aggregations (zero fake numbers)
    const [
      publishedTotalRow,
      verifiedTotalRow,
      favoritesCountRow,
      downloadsCountRow,
      mainCategories,
      allPublishedCategoryCounts,
      featuredDocs,
      recentDocs,
      popularDocs,
      myFavorites,
      recentActivity,
    ] = await Promise.all([
      db
        .select({ value: count() })
        .from(documents)
        .where(eq(documents.publicationStatus, 'published')),
      db
        .select({ value: count() })
        .from(documents)
        .where(
          and(
            eq(documents.publicationStatus, 'published'),
            eq(documents.verificationStatus, 'verified'),
          ),
        ),
      db.select({ value: count() }).from(favorites).where(eq(favorites.userId, userId)),
      db.select({ value: count() }).from(downloadEvents).where(eq(downloadEvents.userId, userId)),
      db
        .select()
        .from(categories)
        .where(isNull(categories.parentId))
        .orderBy(asc(categories.sortOrder)),
      db
        .select({
          categoryId: documents.categoryId,
          total: count(),
        })
        .from(documents)
        .where(eq(documents.publicationStatus, 'published'))
        .groupBy(documents.categoryId),
      db
        .select({
          id: documents.id,
          titleKm: documents.titleKm,
          titleEn: documents.titleEn,
          descriptionKm: documents.descriptionKm,
          descriptionEn: documents.descriptionEn,
          documentNumber: documents.documentNumber,
          issuingAuthority: documents.issuingAuthority,
          documentType: documents.documentType,
          language: documents.language,
          issueDate: documents.issueDate,
          verificationStatus: documents.verificationStatus,
          legalStatus: documents.legalStatus,
          currentFileFormat: documents.currentFileFormat,
          downloadCount: documents.downloadCount,
          categoryId: documents.categoryId,
          categoryNameKm: categories.nameKm,
          categoryNameEn: categories.nameEn,
        })
        .from(documents)
        .innerJoin(categories, eq(documents.categoryId, categories.id))
        .where(and(eq(documents.publicationStatus, 'published'), eq(documents.isFeatured, true)))
        .orderBy(desc(documents.downloadCount))
        .limit(4),
      db
        .select({
          id: documents.id,
          titleKm: documents.titleKm,
          titleEn: documents.titleEn,
          descriptionKm: documents.descriptionKm,
          descriptionEn: documents.descriptionEn,
          documentNumber: documents.documentNumber,
          issuingAuthority: documents.issuingAuthority,
          documentType: documents.documentType,
          language: documents.language,
          issueDate: documents.issueDate,
          verificationStatus: documents.verificationStatus,
          legalStatus: documents.legalStatus,
          currentFileFormat: documents.currentFileFormat,
          downloadCount: documents.downloadCount,
          categoryId: documents.categoryId,
          categoryNameKm: categories.nameKm,
          categoryNameEn: categories.nameEn,
          createdAt: documents.createdAt,
        })
        .from(documents)
        .innerJoin(categories, eq(documents.categoryId, categories.id))
        .where(eq(documents.publicationStatus, 'published'))
        .orderBy(desc(documents.createdAt))
        .limit(4),
      db
        .select({
          id: documents.id,
          titleKm: documents.titleKm,
          titleEn: documents.titleEn,
          documentNumber: documents.documentNumber,
          issuingAuthority: documents.issuingAuthority,
          language: documents.language,
          verificationStatus: documents.verificationStatus,
          currentFileFormat: documents.currentFileFormat,
          downloadCount: documents.downloadCount,
          categoryNameKm: categories.nameKm,
          categoryNameEn: categories.nameEn,
        })
        .from(documents)
        .innerJoin(categories, eq(documents.categoryId, categories.id))
        .where(eq(documents.publicationStatus, 'published'))
        .orderBy(desc(documents.downloadCount))
        .limit(5),
      db
        .select({
          id: documents.id,
          titleKm: documents.titleKm,
          titleEn: documents.titleEn,
          documentNumber: documents.documentNumber,
          language: documents.language,
          currentFileFormat: documents.currentFileFormat,
          verificationStatus: documents.verificationStatus,
          savedAt: favorites.createdAt,
        })
        .from(favorites)
        .innerJoin(documents, eq(favorites.documentId, documents.id))
        .where(and(eq(favorites.userId, userId), eq(documents.publicationStatus, 'published')))
        .orderBy(desc(favorites.createdAt))
        .limit(5),
      db
        .select({
          id: downloadEvents.id,
          actionType: downloadEvents.actionType,
          downloadedAt: downloadEvents.downloadedAt,
          documentId: documents.id,
          titleKm: documents.titleKm,
          titleEn: documents.titleEn,
          currentFileFormat: documents.currentFileFormat,
        })
        .from(downloadEvents)
        .innerJoin(documents, eq(downloadEvents.documentId, documents.id))
        .where(eq(downloadEvents.userId, userId))
        .orderBy(desc(downloadEvents.downloadedAt))
        .limit(6),
    ]);

    const countByCategory = new Map(
      allPublishedCategoryCounts.map((row) => [row.categoryId, Number(row.total)]),
    );

    const response = NextResponse.json({
      stats: {
        totalPublished: Number(publishedTotalRow[0]?.value ?? 0),
        totalVerified: Number(verifiedTotalRow[0]?.value ?? 0),
        myFavoritesCount: Number(favoritesCountRow[0]?.value ?? 0),
        myDownloadsCount: Number(downloadsCountRow[0]?.value ?? 0),
      },
      categories: mainCategories.map((c) => ({
        ...c,
        documentCount: countByCategory.get(c.id) ?? 0,
      })),
      featured: featuredDocs,
      recent: recentDocs,
      popular: popularDocs,
      favorites: myFavorites,
      recentActivity,
    });
    response.headers.set('Cache-Control', 'private, no-store');
    return response;
  } catch (error) {
    console.error('GET /api/member/dashboard error:', error);
    return NextResponse.json({ error: 'Unable to load dashboard data.' }, { status: 500 });
  }
}
