import { desc, eq, sql } from 'drizzle-orm';
import { NextResponse } from 'next/server';
import { db } from '../../../../../src/db/index.ts';
import { documents, documentVersions, downloadEvents } from '../../../../../src/db/schema.ts';
import { ensureSeedData } from '../../../../../src/db/seed.ts';
import { authenticateRequest } from '../../../../../src/lib/auth-server.ts';
import { canDownloadDocument } from '../../../../../src/lib/rbac.ts';
import { checkRateLimit, createSignedDownloadToken } from '../../../../../src/lib/security.ts';
import { getPlatformSettings } from '../../../../../src/lib/settings-server.ts';

export async function POST(req: Request, context: { params: Promise<{ id: string }> }) {
  try {
    await ensureSeedData();
    const auth = await authenticateRequest(req);
    if (!auth.ok) {
      return NextResponse.json({ error: auth.error, code: auth.code }, { status: auth.status });
    }

    const rate = checkRateLimit(`signed-url:${auth.actor.id}`, 60, 60_000);
    if (!rate.allowed) {
      return NextResponse.json(
        { error: 'Too many download requests. Please wait a moment.' },
        { status: 429 },
      );
    }

    const { id } = await context.params;
    const body = (await req.json().catch(() => ({}))) as {
      action?: 'download' | 'preview';
      versionId?: string;
    };
    const action: 'download' | 'preview' = body.action === 'preview' ? 'preview' : 'download';

    const [docRow] = await db.select().from(documents).where(eq(documents.id, id)).limit(1);
    if (!docRow) {
      return NextResponse.json({ error: 'Document not found.' }, { status: 404 });
    }

    // Strict RBAC enforcement: members CANNOT preview or download unpublished/pending/archived/rejected docs
    if (!canDownloadDocument(auth.actor.roles, docRow)) {
      return NextResponse.json(
        { error: 'This document is not published for member download.' },
        { status: 403 },
      );
    }

    let versionRow;
    if (body.versionId) {
      [versionRow] = await db
        .select()
        .from(documentVersions)
        .where(eq(documentVersions.id, body.versionId))
        .limit(1);
    }
    if (!versionRow || versionRow.documentId !== docRow.id) {
      [versionRow] = await db
        .select()
        .from(documentVersions)
        .where(eq(documentVersions.documentId, docRow.id))
        .orderBy(desc(documentVersions.versionNumber))
        .limit(1);
    }

    if (!versionRow) {
      return NextResponse.json({ error: 'No file version exists for this document.' }, { status: 404 });
    }

    const settings = await getPlatformSettings();
    const signed = createSignedDownloadToken(
      {
        docId: docRow.id,
        versionId: versionRow.id,
        userId: auth.actor.id,
        action,
      },
      settings.signedUrlTtlSeconds,
    );

    // Log download / preview event and increment counter on actual downloads
    await db.insert(downloadEvents).values({
      documentId: docRow.id,
      versionId: versionRow.id,
      userId: auth.actor.id,
      actionType: action,
    });

    if (action === 'download') {
      await db
        .update(documents)
        .set({ downloadCount: sql`${documents.downloadCount} + 1` })
        .where(eq(documents.id, docRow.id));
    }

    const response = NextResponse.json({
      url: `/api/files/stream?token=${encodeURIComponent(signed.token)}`,
      expiresAt: signed.expiresAt,
      ttlSeconds: signed.ttlSeconds,
      filename: versionRow.originalFilename,
      mimeType: versionRow.mimeType,
      fileFormat: versionRow.fileFormat,
    });
    response.headers.set('Cache-Control', 'private, no-store');
    return response;
  } catch (error) {
    console.error('POST /api/documents/[id]/signed-url error:', error);
    return NextResponse.json(
      { error: 'Unable to generate signed download link.' },
      { status: 500 },
    );
  }
}
