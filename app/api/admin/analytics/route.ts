import { count, desc, eq, sql } from 'drizzle-orm';
import { NextResponse } from 'next/server';
import { db } from '../../../../src/db/index.ts';
import {
  categories,
  documents,
  documentSubmissions,
  downloadEvents,
  profiles,
} from '../../../../src/db/schema.ts';
import { ensureSeedData } from '../../../../src/db/seed.ts';
import { authenticateRequest } from '../../../../src/lib/auth-server.ts';
import { canAccessAdminPortal } from '../../../../src/lib/rbac.ts';
import { getVaultStorageUsageBytes } from '../../../../src/lib/storage.ts';

export async function GET(req: Request) {
  try {
    await ensureSeedData();
    const auth = await authenticateRequest(req);
    if (!auth.ok) {
      return NextResponse.json({ error: auth.error, code: auth.code }, { status: auth.status });
    }
    if (!canAccessAdminPortal(auth.actor.roles)) {
      return NextResponse.json({ error: 'Administrative permissions required.' }, { status: 403 });
    }

    const [
      totalUsersRow,
      activeUsersRow,
      publishedDocsRow,
      verifiedDocsRow,
      pendingSubmissionsRow,
      totalDownloadsRow,
      byCategory,
      byLanguage,
      topDownloaded,
      vaultBytes,
    ] = await Promise.all([
      db.select({ value: count() }).from(profiles),
      db.select({ value: count() }).from(profiles).where(eq(profiles.accountStatus, 'active')),
      db
        .select({ value: count() })
        .from(documents)
        .where(eq(documents.publicationStatus, 'published')),
      db
        .select({ value: count() })
        .from(documents)
        .where(eq(documents.verificationStatus, 'verified')),
      db
        .select({ value: count() })
        .from(documentSubmissions)
        .where(eq(documentSubmissions.status, 'pending')),
      db.select({ value: sql<number>`COALESCE(SUM(${documents.downloadCount}), 0)` }).from(documents),
      db
        .select({
          categoryId: categories.id,
          nameKm: categories.nameKm,
          nameEn: categories.nameEn,
          total: count(documents.id),
        })
        .from(categories)
        .leftJoin(documents, eq(documents.categoryId, categories.id))
        .where(sql`${categories.parentId} IS NULL`)
        .groupBy(categories.id, categories.nameKm, categories.nameEn),
      db
        .select({
          language: documents.language,
          total: count(),
        })
        .from(documents)
        .groupBy(documents.language),
      db
        .select({
          id: documents.id,
          titleKm: documents.titleKm,
          titleEn: documents.titleEn,
          documentNumber: documents.documentNumber,
          downloadCount: documents.downloadCount,
          verificationStatus: documents.verificationStatus,
        })
        .from(documents)
        .where(eq(documents.publicationStatus, 'published'))
        .orderBy(desc(documents.downloadCount))
        .limit(6),
      getVaultStorageUsageBytes(),
    ]);

    const [{ value: loggedEventsCount }] = await db.select({ value: count() }).from(downloadEvents);

    return NextResponse.json({
      metrics: {
        totalUsers: Number(totalUsersRow[0]?.value ?? 0),
        activeUsers: Number(activeUsersRow[0]?.value ?? 0),
        publishedDocuments: Number(publishedDocsRow[0]?.value ?? 0),
        verifiedDocuments: Number(verifiedDocsRow[0]?.value ?? 0),
        pendingSubmissions: Number(pendingSubmissionsRow[0]?.value ?? 0),
        totalDownloads: Number(totalDownloadsRow[0]?.value ?? 0),
        loggedDownloadEvents: Number(loggedEventsCount ?? 0),
        storageBytes: vaultBytes,
      },
      byCategory: byCategory.map((c) => ({ ...c, total: Number(c.total) })),
      byLanguage: byLanguage.map((l) => ({ language: l.language, total: Number(l.total) })),
      topDownloaded,
    });
  } catch (error) {
    console.error('GET /api/admin/analytics error:', error);
    return NextResponse.json({ error: 'Unable to load analytics.' }, { status: 500 });
  }
}
