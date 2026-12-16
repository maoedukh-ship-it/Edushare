import { eq } from 'drizzle-orm';
import { NextResponse } from 'next/server';
import { db } from '../../../../../../src/db/index.ts';
import { documents, documentSubmissions } from '../../../../../../src/db/schema.ts';
import { ensureSeedData } from '../../../../../../src/db/seed.ts';
import { authenticateRequest, recordAuditLog } from '../../../../../../src/lib/auth-server.ts';
import { canReviewSubmissions } from '../../../../../../src/lib/rbac.ts';
import { submissionReviewSchema } from '../../../../../../src/lib/validation.ts';

export async function POST(req: Request, context: { params: Promise<{ id: string }> }) {
  try {
    await ensureSeedData();
    const auth = await authenticateRequest(req);
    if (!auth.ok) {
      return NextResponse.json({ error: auth.error, code: auth.code }, { status: auth.status });
    }
    if (!canReviewSubmissions(auth.actor.roles)) {
      return NextResponse.json({ error: 'Moderator permissions required.' }, { status: 403 });
    }

    const { id } = await context.params;
    const body = await req.json();
    const parsed = submissionReviewSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid review payload.' },
        { status: 400 },
      );
    }

    const [submission] = await db
      .select()
      .from(documentSubmissions)
      .where(eq(documentSubmissions.id, id))
      .limit(1);

    if (!submission) {
      return NextResponse.json({ error: 'Submission not found.' }, { status: 404 });
    }

    const isApproved = parsed.data.decision === 'approved';
    const nextVerification = isApproved
      ? (parsed.data.verificationStatus ?? 'verified')
      : 'rejected';
    const nextPublication = isApproved
      ? parsed.data.publishImmediately
        ? 'published'
        : 'draft'
      : 'archived';

    await db
      .update(documentSubmissions)
      .set({
        status: parsed.data.decision,
        reviewerId: auth.actor.id,
        reviewNotes: parsed.data.reviewNotes ?? null,
        reviewedAt: new Date(),
      })
      .where(eq(documentSubmissions.id, id));

    await db
      .update(documents)
      .set({
        verificationStatus: nextVerification,
        publicationStatus: nextPublication,
        legalStatus: parsed.data.legalStatus ?? 'unknown',
        verifiedBy: isApproved && nextVerification === 'verified' ? auth.actor.id : null,
        verifiedAt: isApproved && nextVerification === 'verified' ? new Date() : null,
        updatedAt: new Date(),
      })
      .where(eq(documents.id, submission.documentId));

    await recordAuditLog({
      actorId: auth.actor.id,
      actorEmail: auth.actor.email,
      action: isApproved ? 'SUBMISSION_APPROVED' : 'SUBMISSION_REJECTED',
      entityType: 'document_submission',
      entityId: id,
      metadata: {
        documentId: submission.documentId,
        verificationStatus: nextVerification,
        publicationStatus: nextPublication,
        reviewNotes: parsed.data.reviewNotes ?? null,
      },
    });

    return NextResponse.json({
      message: isApproved ? 'Submission approved.' : 'Submission rejected.',
      status: parsed.data.decision,
    });
  } catch (error) {
    console.error('POST /api/admin/submissions/[id]/review error:', error);
    return NextResponse.json({ error: 'Unable to review submission.' }, { status: 500 });
  }
}
