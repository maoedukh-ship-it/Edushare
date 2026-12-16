import { and, count, desc, eq, ilike, inArray, or, sql, type SQL } from 'drizzle-orm';
import { NextResponse } from 'next/server';
import { db } from '../../../src/db/index.ts';
import {
  categories,
  documents,
  documentSubmissions,
  documentTags,
  documentVersions,
  tags,
} from '../../../src/db/schema.ts';
import { ensureSeedData } from '../../../src/db/seed.ts';
import { authenticateRequest, recordAuditLog } from '../../../src/lib/auth-server.ts';
import { canManageDocuments, canReviewSubmissions } from '../../../src/lib/rbac.ts';
import {
  checkRateLimit,
  sanitizeExternalUrl,
  validateUploadedFile,
} from '../../../src/lib/security.ts';
import { getPlatformSettings } from '../../../src/lib/settings-server.ts';
import { savePrivateFile } from '../../../src/lib/storage.ts';
import { documentMetadataSchema } from '../../../src/lib/validation.ts';

export async function GET(req: Request) {
  try {
    await ensureSeedData();
    const auth = await authenticateRequest(req);
    if (!auth.ok) {
      return NextResponse.json({ error: auth.error, code: auth.code }, { status: auth.status });
    }

    const url = new URL(req.url);
    const q = (url.searchParams.get('q') || '').trim();
    const categoryId = url.searchParams.get('categoryId') || '';
    const subcategoryId = url.searchParams.get('subcategoryId') || '';
    const language = url.searchParams.get('language') || '';
    const format = url.searchParams.get('format') || '';
    const documentType = url.searchParams.get('documentType') || '';
    const year = url.searchParams.get('year') || '';
    const tagSlug = url.searchParams.get('tag') || '';
    const sort = url.searchParams.get('sort') === 'popular' ? 'popular' : 'newest';
    const scope = url.searchParams.get('scope') || 'published';
    const pubFilter = url.searchParams.get('publicationStatus') || '';
    const verFilter = url.searchParams.get('verificationStatus') || '';
    const page = Math.max(1, Number(url.searchParams.get('page') || 1) || 1);
    const pageSize = Math.min(50, Math.max(1, Number(url.searchParams.get('pageSize') || 12) || 12));

    const conditions: SQL[] = [];

    // Strict publication visibility gate: ordinary members ONLY ever see published documents
    const isStaff = canReviewSubmissions(auth.actor.roles);
    if (scope === 'all' && isStaff) {
      if (pubFilter && ['draft', 'pending', 'published', 'archived'].includes(pubFilter)) {
        conditions.push(eq(documents.publicationStatus, pubFilter));
      }
      if (verFilter && ['pending', 'verified', 'unverified', 'rejected'].includes(verFilter)) {
        conditions.push(eq(documents.verificationStatus, verFilter));
      }
    } else if (scope === 'mine') {
      conditions.push(eq(documents.uploadedBy, auth.actor.id));
    } else {
      conditions.push(eq(documents.publicationStatus, 'published'));
    }

    if (categoryId) conditions.push(eq(documents.categoryId, categoryId));
    if (subcategoryId) conditions.push(eq(documents.subcategoryId, subcategoryId));
    if (language && ['km', 'en', 'bilingual'].includes(language)) {
      conditions.push(eq(documents.language, language));
    }
    if (format && ['pdf', 'docx', 'xlsx', 'pptx'].includes(format.toLowerCase())) {
      conditions.push(eq(documents.currentFileFormat, format.toLowerCase()));
    }
    if (documentType) {
      conditions.push(ilike(documents.documentType, `%${documentType}%`));
    }
    if (year && /^\d{4}$/.test(year)) {
      conditions.push(sql`EXTRACT(YEAR FROM ${documents.issueDate}) = ${Number(year)}`);
    }

    // Bilingual Khmer + English search across title, description, doc number, authority, category, and tags
    if (q) {
      const pattern = `%${q}%`;
      const matchingTagDocs = await db
        .select({ documentId: documentTags.documentId })
        .from(documentTags)
        .innerJoin(tags, eq(documentTags.tagId, tags.id))
        .where(or(ilike(tags.nameKm, pattern), ilike(tags.nameEn, pattern), ilike(tags.slug, pattern)));

      const matchingCategoryRows = await db
        .select({ id: categories.id })
        .from(categories)
        .where(or(ilike(categories.nameKm, pattern), ilike(categories.nameEn, pattern)));

      const searchClauses: SQL[] = [
        ilike(documents.titleKm, pattern),
        ilike(documents.titleEn, pattern),
        ilike(documents.descriptionKm, pattern),
        ilike(documents.descriptionEn, pattern),
        ilike(documents.documentNumber, pattern),
        ilike(documents.issuingAuthority, pattern),
        ilike(documents.documentType, pattern),
        // pg_trgm similarity support for Khmer & fuzzy English terms
        sql`similarity(${documents.titleKm}, ${q}) > 0.18`,
        sql`similarity(${documents.titleEn}, ${q}) > 0.18`,
      ];

      if (matchingTagDocs.length > 0) {
        searchClauses.push(
          inArray(
            documents.id,
            matchingTagDocs.map((r) => r.documentId),
          ),
        );
      }
      if (matchingCategoryRows.length > 0) {
        const catIds = matchingCategoryRows.map((c) => c.id);
        searchClauses.push(inArray(documents.categoryId, catIds));
        searchClauses.push(inArray(documents.subcategoryId, catIds));
      }

      const combined = or(...searchClauses);
      if (combined) conditions.push(combined);
    }

    if (tagSlug) {
      const tagDocRows = await db
        .select({ documentId: documentTags.documentId })
        .from(documentTags)
        .innerJoin(tags, eq(documentTags.tagId, tags.id))
        .where(eq(tags.slug, tagSlug));
      if (tagDocRows.length === 0) {
        return NextResponse.json({
          items: [],
          pagination: { page, pageSize, total: 0, totalPages: 1 },
        });
      }
      conditions.push(
        inArray(
          documents.id,
          tagDocRows.map((r) => r.documentId),
        ),
      );
    }

    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

    const [{ value: totalCount }] = await db
      .select({ value: count() })
      .from(documents)
      .where(whereClause);

    const rows = await db
      .select({
        id: documents.id,
        titleKm: documents.titleKm,
        titleEn: documents.titleEn,
        descriptionKm: documents.descriptionKm,
        descriptionEn: documents.descriptionEn,
        documentNumber: documents.documentNumber,
        issuingAuthority: documents.issuingAuthority,
        documentType: documents.documentType,
        categoryId: documents.categoryId,
        subcategoryId: documents.subcategoryId,
        language: documents.language,
        issueDate: documents.issueDate,
        effectiveDate: documents.effectiveDate,
        sourceOrigin: documents.sourceOrigin,
        verificationStatus: documents.verificationStatus,
        legalStatus: documents.legalStatus,
        publicationStatus: documents.publicationStatus,
        isFeatured: documents.isFeatured,
        currentVersionNumber: documents.currentVersionNumber,
        currentFileFormat: documents.currentFileFormat,
        currentFileSizeBytes: documents.currentFileSizeBytes,
        downloadCount: documents.downloadCount,
        createdAt: documents.createdAt,
        updatedAt: documents.updatedAt,
        categoryNameKm: categories.nameKm,
        categoryNameEn: categories.nameEn,
        categorySlug: categories.slug,
      })
      .from(documents)
      .innerJoin(categories, eq(documents.categoryId, categories.id))
      .where(whereClause)
      .orderBy(
        sort === 'popular' ? desc(documents.downloadCount) : desc(documents.createdAt),
        desc(documents.updatedAt),
      )
      .limit(pageSize)
      .offset((page - 1) * pageSize);

    const total = Number(totalCount ?? 0);
    const response = NextResponse.json({
      items: rows,
      pagination: {
        page,
        pageSize,
        total,
        totalPages: Math.max(1, Math.ceil(total / pageSize)),
      },
    });
    response.headers.set('Cache-Control', 'private, no-store');
    return response;
  } catch (error) {
    console.error('GET /api/documents error:', error);
    return NextResponse.json({ error: 'Unable to query document library.' }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    await ensureSeedData();
    const auth = await authenticateRequest(req);
    if (!auth.ok) {
      return NextResponse.json({ error: auth.error, code: auth.code }, { status: auth.status });
    }

    const rate = checkRateLimit(`upload:${auth.actor.id}`, 15, 60_000);
    if (!rate.allowed) {
      return NextResponse.json(
        { error: 'Upload rate limit reached. Please wait a minute.' },
        { status: 429 },
      );
    }

    const settings = await getPlatformSettings();
    const formData = await req.formData();
    const rawMeta = formData.get('metadata');
    if (typeof rawMeta !== 'string') {
      return NextResponse.json({ error: 'Missing document metadata payload.' }, { status: 400 });
    }

    let parsedJson: unknown;
    try {
      parsedJson = JSON.parse(rawMeta);
    } catch {
      return NextResponse.json({ error: 'Invalid JSON metadata payload.' }, { status: 400 });
    }

    const parsedMeta = documentMetadataSchema.safeParse(parsedJson);
    if (!parsedMeta.success) {
      return NextResponse.json(
        { error: parsedMeta.error.issues[0]?.message || 'Invalid document metadata.' },
        { status: 400 },
      );
    }

    const files = formData.getAll('files').filter((f): f is File => f instanceof File && f.size > 0);
    if (files.length === 0) {
      return NextResponse.json(
        { error: 'Please attach at least one valid PDF, DOCX, XLSX, or PPTX file.' },
        { status: 400 },
      );
    }
    if (files.length > settings.maxFilesPerUpload) {
      return NextResponse.json(
        { error: `Maximum ${settings.maxFilesPerUpload} files allowed per upload operation.` },
        { status: 400 },
      );
    }

    const isAdmin = canManageDocuments(auth.actor.roles);
    const meta = parsedMeta.data;
    const maxSizeBytes = settings.maxFileSizeMb * 1024 * 1024;
    const createdDocuments: Array<{ id: string; titleEn: string; titleKm: string }> = [];

    // Validate ALL files via magic-byte signatures BEFORE persisting anything
    const preparedFiles: Array<{
      buffer: Buffer;
      filename: string;
      format: 'pdf' | 'docx' | 'xlsx' | 'pptx';
      mimeType: string;
      sizeBytes: number;
      sha256: string;
    }> = [];

    for (const file of files) {
      const arrayBuf = await file.arrayBuffer();
      const buffer = Buffer.from(arrayBuf);
      const validation = validateUploadedFile(buffer, file.name, {
        maxSizeBytes,
        allowedFormats: settings.allowedFormats,
      });
      if (!validation.ok) {
        return NextResponse.json(
          { error: `${file.name}: ${validation.error}` },
          { status: 400 },
        );
      }
      preparedFiles.push({
        buffer,
        filename: file.name,
        format: validation.data.format,
        mimeType: validation.data.mimeType,
        sizeBytes: validation.data.sizeBytes,
        sha256: validation.data.sha256,
      });
    }

    for (let i = 0; i < preparedFiles.length; i++) {
      const f = preparedFiles[i];
      const savedFile = await savePrivateFile(f.buffer, f.format);

      // Members can ONLY submit pending documents; Admins can choose draft/pending/published
      const publicationStatus = isAdmin ? (meta.publicationStatus ?? 'published') : 'pending';
      const verificationStatus = isAdmin ? (meta.verificationStatus ?? 'pending') : 'pending';
      // Governance rule: never automatically assume a legal document is active
      const legalStatus = isAdmin ? (meta.legalStatus ?? 'unknown') : 'unknown';

      const suffix = preparedFiles.length > 1 ? ` (${i + 1})` : '';
      const [docRow] = await db
        .insert(documents)
        .values({
          titleKm: `${meta.titleKm}${suffix}`,
          titleEn: `${meta.titleEn}${suffix}`,
          descriptionKm: meta.descriptionKm,
          descriptionEn: meta.descriptionEn,
          documentNumber: meta.documentNumber || null,
          issuingAuthority: meta.issuingAuthority || null,
          documentType: meta.documentType,
          categoryId: meta.categoryId,
          subcategoryId: meta.subcategoryId || null,
          language: meta.language,
          issueDate: meta.issueDate || null,
          effectiveDate: meta.effectiveDate || null,
          originalSourceUrl: sanitizeExternalUrl(meta.originalSourceUrl),
          sourceOrigin: meta.sourceOrigin,
          licenseNote: meta.licenseNote || null,
          verificationStatus,
          legalStatus,
          publicationStatus,
          isFeatured: isAdmin ? Boolean(meta.isFeatured) : false,
          currentVersionNumber: 1,
          currentFileFormat: f.format,
          currentFileSizeBytes: savedFile.sizeBytes,
          uploadedBy: auth.actor.id,
          verifiedBy: isAdmin && verificationStatus === 'verified' ? auth.actor.id : null,
          verifiedAt: isAdmin && verificationStatus === 'verified' ? new Date() : null,
        })
        .returning({ id: documents.id, titleEn: documents.titleEn, titleKm: documents.titleKm });

      await db.insert(documentVersions).values({
        documentId: docRow.id,
        versionNumber: 1,
        storageKey: savedFile.storageKey,
        originalFilename: f.filename,
        mimeType: f.mimeType,
        fileFormat: f.format,
        fileSizeBytes: savedFile.sizeBytes,
        sha256Checksum: savedFile.sha256,
        changeNotes: meta.changeNotes || 'Initial upload',
        uploadedBy: auth.actor.id,
      });

      if (meta.tagIds && meta.tagIds.length > 0) {
        for (const tagId of meta.tagIds) {
          await db
            .insert(documentTags)
            .values({ documentId: docRow.id, tagId })
            .onConflictDoNothing();
        }
      }

      if (!isAdmin || publicationStatus === 'pending') {
        await db.insert(documentSubmissions).values({
          documentId: docRow.id,
          submittedBy: auth.actor.id,
          status: 'pending',
          submissionNotes: meta.submissionNotes || null,
        });
      }

      await recordAuditLog({
        actorId: auth.actor.id,
        actorEmail: auth.actor.email,
        action: isAdmin ? 'ADMIN_DOCUMENT_UPLOADED' : 'MEMBER_DOCUMENT_SUBMITTED',
        entityType: 'document',
        entityId: docRow.id,
        metadata: {
          format: f.format,
          sizeBytes: savedFile.sizeBytes,
          publicationStatus,
          verificationStatus,
        },
      });

      createdDocuments.push(docRow);
    }

    return NextResponse.json(
      {
        message: isAdmin
          ? 'Document(s) uploaded to private vault.'
          : 'Document submitted for moderator review.',
        documents: createdDocuments,
      },
      { status: 201 },
    );
  } catch (error) {
    console.error('POST /api/documents error:', error);
    return NextResponse.json({ error: 'Unable to upload document.' }, { status: 500 });
  }
}
