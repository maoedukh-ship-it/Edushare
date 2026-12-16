import { desc, eq } from 'drizzle-orm';
import { NextResponse } from 'next/server';
import { db } from '../../../../src/db/index.ts';
import {
  categories,
  documents,
  documentSubmissions,
  profiles,
} from '../../../../src/db/schema.ts';
import { ensureSeedData } from '../../../../src/db/seed.ts';
import { authenticateRequest } from '../../../../src/lib/auth-server.ts';
import { canReviewSubmissions } from '../../../../src/lib/rbac.ts';

export async function GET(req: Request) {
  try {
    await ensureSeedData();
    const auth = await authenticateRequest(req);
    if (!auth.ok) {
      return NextResponse.json({ error: auth.error, code: auth.code }, { status: auth.status });
    }
    if (!canReviewSubmissions(auth.actor.roles)) {
      return NextResponse.json({ error: 'Moderator permissions required.' }, { status: 403 });
    }

    const items = await db
      .select({
        id: documentSubmissions.id,
        status: documentSubmissions.status,
        submissionNotes: documentSubmissions.submissionNotes,
        reviewNotes: documentSubmissions.reviewNotes,
        submittedAt: documentSubmissions.submittedAt,
        reviewedAt: documentSubmissions.reviewedAt,
        submitterName: profiles.fullName,
        submitterEmail: profiles.email,
        documentId: documents.id,
        titleKm: documents.titleKm,
        titleEn: documents.titleEn,
        descriptionKm: documents.descriptionKm,
        descriptionEn: documents.descriptionEn,
        documentNumber: documents.documentNumber,
        issuingAuthority: documents.issuingAuthority,
        documentType: documents.documentType,
        language: documents.language,
        currentFileFormat: documents.currentFileFormat,
        verificationStatus: documents.verificationStatus,
        legalStatus: documents.legalStatus,
        publicationStatus: documents.publicationStatus,
        categoryNameKm: categories.nameKm,
        categoryNameEn: categories.nameEn,
      })
      .from(documentSubmissions)
      .innerJoin(documents, eq(documentSubmissions.documentId, documents.id))
      .innerJoin(profiles, eq(documentSubmissions.submittedBy, profiles.id))
      .innerJoin(categories, eq(documents.categoryId, categories.id))
      .orderBy(desc(documentSubmissions.submittedAt));

    return NextResponse.json({ items });
  } catch (error) {
    console.error('GET /api/admin/submissions error:', error);
    return NextResponse.json({ error: 'Unable to load submissions queue.' }, { status: 500 });
  }
}
