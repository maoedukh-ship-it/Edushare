import { and, desc, eq } from 'drizzle-orm';
import { NextResponse } from 'next/server';
import { db } from '../../../../src/db/index.ts';
import {
  categories,
  documents,
  documentTags,
  documentVersions,
  favorites,
  tags,
} from '../../../../src/db/schema.ts';
import { ensureSeedData } from '../../../../src/db/seed.ts';
import { authenticateRequest, recordAuditLog } from '../../../../src/lib/auth-server.ts';
import {
  canManageDocuments,
  canReviewSubmissions,
  canViewDocument,
} from '../../../../src/lib/rbac.ts';
import { sanitizeExternalUrl, validateUploadedFile } from '../../../../src/lib/security.ts';
import { getPlatformSettings } from '../../../../src/lib/settings-server.ts';
import { savePrivateFile } from '../../../../src/lib/storage.ts';
import { documentMetadataSchema } from '../../../../src/lib/validation.ts';

export async function GET(req: Request, context: { params: Promise<{ id: string }> }) {
  try {
    await ensureSeedData();
    const auth = await authenticateRequest(req);
    if (!auth.ok) {
      return NextResponse.json({ error: auth.error, code: auth.code }, { status: auth.status });
    }

    const { id } = await context.params;
    const [docRow] = await db.select().from(documents).where(eq(documents.id, id)).limit(1);
    if (!docRow) {
      return NextResponse.json({ error: 'Document not found.' }, { status: 404 });
    }

    if (!canViewDocument(auth.actor.roles, docRow, auth.actor.id)) {
      return NextResponse.json(
        { error: 'You do not have permission to view this document.' },
        { status: 403 },
      );
    }

    const [categoryRow, subcategoryRow, versions, docTagsRows, favRow] = await Promise.all([
      db.select().from(categories).where(eq(categories.id, docRow.categoryId)).limit(1),
      docRow.subcategoryId
        ? db.select().from(categories).where(eq(categories.id, docRow.subcategoryId)).limit(1)
        : Promise.resolve([]),
      db
        .select({
          id: documentVersions.id,
          versionNumber: documentVersions.versionNumber,
          originalFilename: documentVersions.originalFilename,
          mimeType: documentVersions.mimeType,
          fileFormat: documentVersions.fileFormat,
          fileSizeBytes: documentVersions.fileSizeBytes,
          sha256Checksum: documentVersions.sha256Checksum,
          changeNotes: documentVersions.changeNotes,
          createdAt: documentVersions.createdAt,
        })
        .from(documentVersions)
        .where(eq(documentVersions.documentId, docRow.id))
        .orderBy(desc(documentVersions.versionNumber)),
      db
        .select({
          id: tags.id,
          slug: tags.slug,
          nameKm: tags.nameKm,
          nameEn: tags.nameEn,
        })
        .from(documentTags)
        .innerJoin(tags, eq(documentTags.tagId, tags.id))
        .where(eq(documentTags.documentId, docRow.id)),
      db
        .select({ id: favorites.id })
        .from(favorites)
        .where(and(eq(favorites.userId, auth.actor.id), eq(favorites.documentId, docRow.id)))
        .limit(1),
    ]);

    const response = NextResponse.json({
      document: {
        ...docRow,
        category: categoryRow[0] ?? null,
        subcategory: subcategoryRow[0] ?? null,
        tags: docTagsRows,
        versions,
        isFavorited: favRow.length > 0,
      },
    });
    response.headers.set('Cache-Control', 'private, no-store');
    return response;
  } catch (error) {
    console.error('GET /api/documents/[id] error:', error);
    return NextResponse.json({ error: 'Unable to load document details.' }, { status: 500 });
  }
}

export async function PATCH(req: Request, context: { params: Promise<{ id: string }> }) {
  try {
    await ensureSeedData();
    const auth = await authenticateRequest(req);
    if (!auth.ok) {
      return NextResponse.json({ error: auth.error, code: auth.code }, { status: auth.status });
    }

    const isAdmin = canManageDocuments(auth.actor.roles);
    const isModerator = canReviewSubmissions(auth.actor.roles);
    if (!isAdmin && !isModerator) {
      return NextResponse.json(
        { error: 'Admin or moderator permissions are required.' },
        { status: 403 },
      );
    }

    const { id } = await context.params;
    const [existing] = await db.select().from(documents).where(eq(documents.id, id)).limit(1);
    if (!existing) {
      return NextResponse.json({ error: 'Document not found.' }, { status: 404 });
    }

    const contentType = req.headers.get('content-type') || '';
    let payload: Record<string, unknown> = {};
    let replacementFile: File | null = null;

    if (contentType.includes('multipart/form-data')) {
      const formData = await req.formData();
      const rawMeta = formData.get('metadata');
      if (typeof rawMeta === 'string') {
        payload = JSON.parse(rawMeta) as Record<string, unknown>;
      }
      const fileEntry = formData.get('file');
      if (fileEntry instanceof File && fileEntry.size > 0) {
        replacementFile = fileEntry;
      }
    } else {
      payload = (await req.json()) as Record<string, unknown>;
    }

    // Partial update validation
    const updatePatch: Partial<typeof documents.$inferInsert> = {
      updatedAt: new Date(),
    };

    if (isAdmin) {
      const merged = {
        titleKm: payload.titleKm ?? existing.titleKm,
        titleEn: payload.titleEn ?? existing.titleEn,
        descriptionKm: payload.descriptionKm ?? existing.descriptionKm,
        descriptionEn: payload.descriptionEn ?? existing.descriptionEn,
        documentNumber: payload.documentNumber ?? existing.documentNumber,
        issuingAuthority: payload.issuingAuthority ?? existing.issuingAuthority,
        documentType: payload.documentType ?? existing.documentType,
        categoryId: payload.categoryId ?? existing.categoryId,
        subcategoryId: payload.subcategoryId ?? existing.subcategoryId,
        language: payload.language ?? existing.language,
        issueDate: payload.issueDate ?? existing.issueDate,
        effectiveDate: payload.effectiveDate ?? existing.effectiveDate,
        originalSourceUrl: payload.originalSourceUrl ?? existing.originalSourceUrl,
        sourceOrigin: payload.sourceOrigin ?? existing.sourceOrigin,
        licenseNote: payload.licenseNote ?? existing.licenseNote,
        verificationStatus: payload.verificationStatus ?? existing.verificationStatus,
        legalStatus: payload.legalStatus ?? existing.legalStatus,
        publicationStatus: payload.publicationStatus ?? existing.publicationStatus,
        isFeatured: payload.isFeatured ?? existing.isFeatured,
        tagIds: payload.tagIds,
        changeNotes: payload.changeNotes,
      };
      const parsed = documentMetadataSchema.safeParse(merged);
      if (!parsed.success) {
        return NextResponse.json(
          { error: parsed.error.issues[0]?.message || 'Invalid update payload.' },
          { status: 400 },
        );
      }
      const m = parsed.data;
      Object.assign(updatePatch, {
        titleKm: m.titleKm,
        titleEn: m.titleEn,
        descriptionKm: m.descriptionKm,
        descriptionEn: m.descriptionEn,
        documentNumber: m.documentNumber || null,
        issuingAuthority: m.issuingAuthority || null,
        documentType: m.documentType,
        categoryId: m.categoryId,
        subcategoryId: m.subcategoryId || null,
        language: m.language,
        issueDate: m.issueDate || null,
        effectiveDate: m.effectiveDate || null,
        originalSourceUrl: sanitizeExternalUrl(m.originalSourceUrl),
        sourceOrigin: m.sourceOrigin,
        licenseNote: m.licenseNote || null,
        verificationStatus: m.verificationStatus ?? existing.verificationStatus,
        legalStatus: m.legalStatus ?? existing.legalStatus,
        publicationStatus: m.publicationStatus ?? existing.publicationStatus,
        isFeatured: m.isFeatured ?? existing.isFeatured,
      });

      if (m.verificationStatus === 'verified' && existing.verificationStatus !== 'verified') {
        updatePatch.verifiedBy = auth.actor.id;
        updatePatch.verifiedAt = new Date();
      }

      if (Array.isArray(m.tagIds)) {
        await db.delete(documentTags).where(eq(documentTags.documentId, id));
        for (const tagId of m.tagIds) {
          await db.insert(documentTags).values({ documentId: id, tagId }).onConflictDoNothing();
        }
      }

      // Optional file replacement -> creates a new immutable version in document_versions
      if (replacementFile) {
        const settings = await getPlatformSettings();
        const buffer = Buffer.from(await replacementFile.arrayBuffer());
        const validation = validateUploadedFile(buffer, replacementFile.name, {
          maxSizeBytes: settings.maxFileSizeMb * 1024 * 1024,
          allowedFormats: settings.allowedFormats,
        });
        if (!validation.ok) {
          return NextResponse.json({ error: validation.error }, { status: 400 });
        }
        const saved = await savePrivateFile(buffer, validation.data.format);
        const nextVersion = existing.currentVersionNumber + 1;
        await db.insert(documentVersions).values({
          documentId: id,
          versionNumber: nextVersion,
          storageKey: saved.storageKey,
          originalFilename: replacementFile.name,
          mimeType: validation.data.mimeType,
          fileFormat: validation.data.format,
          fileSizeBytes: saved.sizeBytes,
          sha256Checksum: saved.sha256,
          changeNotes: typeof payload.changeNotes === 'string' ? payload.changeNotes : `Replaced with version ${nextVersion}`,
          uploadedBy: auth.actor.id,
        });
        updatePatch.currentVersionNumber = nextVersion;
        updatePatch.currentFileFormat = validation.data.format;
        updatePatch.currentFileSizeBytes = saved.sizeBytes;
      }
    } else {
      // Moderators can update verification & legal statuses within assigned permissions
      if (
        typeof payload.verificationStatus === 'string' &&
        ['pending', 'verified', 'unverified', 'rejected'].includes(payload.verificationStatus)
      ) {
        updatePatch.verificationStatus = payload.verificationStatus;
        if (payload.verificationStatus === 'verified') {
          updatePatch.verifiedBy = auth.actor.id;
          updatePatch.verifiedAt = new Date();
        }
      }
      if (
        typeof payload.legalStatus === 'string' &&
        ['active', 'amended', 'repealed', 'unknown'].includes(payload.legalStatus)
      ) {
        updatePatch.legalStatus = payload.legalStatus;
      }
    }

    const [updated] = await db
      .update(documents)
      .set(updatePatch)
      .where(eq(documents.id, id))
      .returning();

    await recordAuditLog({
      actorId: auth.actor.id,
      actorEmail: auth.actor.email,
      action: 'DOCUMENT_UPDATED',
      entityType: 'document',
      entityId: id,
      metadata: {
        publicationStatus: updated.publicationStatus,
        verificationStatus: updated.verificationStatus,
        legalStatus: updated.legalStatus,
        replacedFile: Boolean(replacementFile),
      },
    });

    return NextResponse.json({ document: updated });
  } catch (error) {
    console.error('PATCH /api/documents/[id] error:', error);
    return NextResponse.json({ error: 'Unable to update document.' }, { status: 500 });
  }
}

export async function DELETE(req: Request, context: { params: Promise<{ id: string }> }) {
  try {
    await ensureSeedData();
    const auth = await authenticateRequest(req);
    if (!auth.ok) {
      return NextResponse.json({ error: auth.error, code: auth.code }, { status: auth.status });
    }
    if (!canManageDocuments(auth.actor.roles)) {
      return NextResponse.json({ error: 'Admin permissions required.' }, { status: 403 });
    }

    const { id } = await context.params;
    const [archived] = await db
      .update(documents)
      .set({ publicationStatus: 'archived', updatedAt: new Date() })
      .where(eq(documents.id, id))
      .returning({ id: documents.id, titleEn: documents.titleEn });

    if (!archived) {
      return NextResponse.json({ error: 'Document not found.' }, { status: 404 });
    }

    await recordAuditLog({
      actorId: auth.actor.id,
      actorEmail: auth.actor.email,
      action: 'DOCUMENT_ARCHIVED',
      entityType: 'document',
      entityId: id,
    });

    return NextResponse.json({ message: 'Document archived.', document: archived });
  } catch (error) {
    console.error('DELETE /api/documents/[id] error:', error);
    return NextResponse.json({ error: 'Unable to archive document.' }, { status: 500 });
  }
}
