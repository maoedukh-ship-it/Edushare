import { eq } from 'drizzle-orm';
import { NextResponse } from 'next/server';
import { db } from '../../../../src/db/index.ts';
import { documents, documentVersions } from '../../../../src/db/schema.ts';
import { ensureSeedData } from '../../../../src/db/seed.ts';
import { loadActorByProfileId } from '../../../../src/lib/auth-server.ts';
import { canDownloadDocument } from '../../../../src/lib/rbac.ts';
import { verifySignedDownloadToken } from '../../../../src/lib/security.ts';
import { readPrivateFile } from '../../../../src/lib/storage.ts';

export async function GET(req: Request) {
  try {
    await ensureSeedData();
    const url = new URL(req.url);
    const token = url.searchParams.get('token') || '';
    const payload = verifySignedDownloadToken(token);
    if (!payload) {
      return NextResponse.json(
        { error: 'Download link is invalid or has expired (60-second limit).' },
        { status: 403 },
      );
    }

    // Re-verify live account status and document publication status in PostgreSQL
    const actor = await loadActorByProfileId(payload.userId);
    if (!actor || actor.accountStatus === 'suspended' || !actor.emailVerified) {
      return NextResponse.json({ error: 'Access denied for this account.' }, { status: 403 });
    }

    const [docRow] = await db
      .select()
      .from(documents)
      .where(eq(documents.id, payload.docId))
      .limit(1);
    if (!docRow || !canDownloadDocument(actor.roles, docRow)) {
      return NextResponse.json({ error: 'Document is unavailable for download.' }, { status: 403 });
    }

    const [versionRow] = await db
      .select()
      .from(documentVersions)
      .where(eq(documentVersions.id, payload.versionId))
      .limit(1);
    if (!versionRow || versionRow.documentId !== docRow.id) {
      return NextResponse.json({ error: 'File version not found.' }, { status: 404 });
    }

    const fileBuffer = await readPrivateFile(versionRow.storageKey);
    const safeFilename = versionRow.originalFilename.replace(/[^a-zA-Z0-9._-]/g, '_');
    const disposition =
      payload.action === 'preview' && versionRow.fileFormat === 'pdf'
        ? `inline; filename="${safeFilename}"`
        : `attachment; filename="${safeFilename}"`;

    return new NextResponse(new Uint8Array(fileBuffer), {
      status: 200,
      headers: {
        'Content-Type': versionRow.mimeType,
        'Content-Disposition': disposition,
        'Content-Length': String(fileBuffer.length),
        'Cache-Control': 'private, no-store, max-age=0',
        'X-Content-Type-Options': 'nosniff',
      },
    });
  } catch (error) {
    console.error('GET /api/files/stream error:', error);
    return NextResponse.json({ error: 'Unable to stream private file.' }, { status: 500 });
  }
}
