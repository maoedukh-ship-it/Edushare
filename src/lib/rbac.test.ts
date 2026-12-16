import test from 'node:test';
import assert from 'node:assert/strict';
import {
  canAccessAdminPortal,
  canAssignRole,
  canDownloadDocument,
  canManageAuditAndSettings,
  canManageDocuments,
  canManageTaxonomy,
  canManageUsers,
  canReviewSubmissions,
  canViewAnalytics,
  canViewDocument,
  getHighestRole,
} from './rbac';
import { documentMetadataSchema } from './validation';

test('role hierarchy resolves highest assigned role accurately', () => {
  assert.equal(getHighestRole(['member']), 'member');
  assert.equal(getHighestRole(['member', 'moderator']), 'moderator');
  assert.equal(getHighestRole(['member', 'admin']), 'admin');
  assert.equal(getHighestRole(['admin', 'super_admin']), 'super_admin');
});

test('member permissions are strictly limited to member portal and published documents', () => {
  assert.equal(canAccessAdminPortal(['member']), false);
  assert.equal(canReviewSubmissions(['member']), false);
  assert.equal(canManageDocuments(['member']), false);
  assert.equal(canManageTaxonomy(['member']), false);
  assert.equal(canManageUsers(['member']), false);
  assert.equal(canViewAnalytics(['member']), false);
  assert.equal(canManageAuditAndSettings(['member']), false);
  assert.equal(canAssignRole(['member'], 'member'), false);
  assert.equal(canAssignRole(['member'], 'admin'), false);

  // Published documents are viewable and downloadable by members
  assert.equal(canViewDocument(['member'], { publicationStatus: 'published' }, 'u1'), true);
  assert.equal(canDownloadDocument(['member'], { publicationStatus: 'published' }), true);

  // Unpublished, pending, archived, or rejected documents cannot be downloaded by members
  assert.equal(canDownloadDocument(['member'], { publicationStatus: 'draft' }), false);
  assert.equal(canDownloadDocument(['member'], { publicationStatus: 'pending' }), false);
  assert.equal(canDownloadDocument(['member'], { publicationStatus: 'archived' }), false);
  assert.equal(canDownloadDocument(['member'], { publicationStatus: 'rejected' }), false);

  // Members can view metadata of their own pending submission, but not other users' drafts
  assert.equal(
    canViewDocument(['member'], { publicationStatus: 'pending', uploadedBy: 'u1' }, 'u1'),
    true,
  );
  assert.equal(
    canViewDocument(['member'], { publicationStatus: 'draft', uploadedBy: 'u2' }, 'u1'),
    false,
  );
});

test('moderator can access admin portal and review submissions, but cannot manage users or settings', () => {
  assert.equal(canAccessAdminPortal(['moderator']), true);
  assert.equal(canReviewSubmissions(['moderator']), true);
  assert.equal(canManageDocuments(['moderator']), false);
  assert.equal(canManageTaxonomy(['moderator']), false);
  assert.equal(canManageUsers(['moderator']), false);
  assert.equal(canViewAnalytics(['moderator']), false);
  assert.equal(canManageAuditAndSettings(['moderator']), false);
  assert.equal(canAssignRole(['moderator'], 'moderator'), false);
  assert.equal(canDownloadDocument(['moderator'], { publicationStatus: 'pending' }), true);
});

test('admin manages documents, taxonomy, users, and analytics, but cannot escalate to admin/super_admin or edit settings', () => {
  assert.equal(canAccessAdminPortal(['admin']), true);
  assert.equal(canReviewSubmissions(['admin']), true);
  assert.equal(canManageDocuments(['admin']), true);
  assert.equal(canManageTaxonomy(['admin']), true);
  assert.equal(canManageUsers(['admin']), true);
  assert.equal(canViewAnalytics(['admin']), true);
  assert.equal(canManageAuditAndSettings(['admin']), false);

  // Anti-escalation boundary
  assert.equal(canAssignRole(['admin'], 'member'), true);
  assert.equal(canAssignRole(['admin'], 'moderator'), true);
  assert.equal(canAssignRole(['admin'], 'admin'), false);
  assert.equal(canAssignRole(['admin'], 'super_admin'), false);
});

test('super_admin has complete governance including role delegation, audit logs, and site settings', () => {
  assert.equal(canManageAuditAndSettings(['super_admin']), true);
  assert.equal(canAssignRole(['super_admin'], 'member'), true);
  assert.equal(canAssignRole(['super_admin'], 'moderator'), true);
  assert.equal(canAssignRole(['super_admin'], 'admin'), true);
  assert.equal(canAssignRole(['super_admin'], 'super_admin'), true);
});

test('document creation schema strictly defaults legalStatus to unknown (never active)', () => {
  const parsed = documentMetadataSchema.safeParse({
    titleKm: 'ច្បាប់សាកល្បង',
    titleEn: 'Sample Statute Document',
    descriptionKm: 'ការពិពណ៌នាសាកល្បងសម្រាប់ការធ្វើតេស្តឯកសារ។',
    descriptionEn: 'Sample description used to validate legal status default behavior.',
    issuingAuthority: 'Ministry of Labour and Vocational Training',
    documentType: 'Prakas',
    categoryId: '11111111-1111-4111-8111-111111111111',
  });
  assert.equal(parsed.success, true);
  if (parsed.success) {
    assert.equal(parsed.data.legalStatus, 'unknown');
    assert.equal(parsed.data.sourceOrigin, 'official');
  }
});
