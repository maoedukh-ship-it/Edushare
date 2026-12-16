import { relations, sql } from 'drizzle-orm';
import {
  bigint,
  boolean,
  check,
  date,
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';

// 1. profiles — Authenticated user identities, locale preferences & account governance
export const profiles = pgTable(
  'profiles',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    firebaseUid: text('firebase_uid').unique(),
    email: text('email').notNull().unique(),
    fullName: text('full_name').notNull(),
    passwordHash: text('password_hash'),
    emailVerified: boolean('email_verified').notNull().default(false),
    emailVerificationTokenHash: text('email_verification_token_hash'),
    emailVerificationExpiresAt: timestamp('email_verification_expires_at', { withTimezone: true }),
    passwordResetTokenHash: text('password_reset_token_hash'),
    passwordResetExpiresAt: timestamp('password_reset_expires_at', { withTimezone: true }),
    preferredLocale: text('preferred_locale').notNull().default('km'),
    accountStatus: text('account_status').notNull().default('active'),
    organization: text('organization'),
    jobTitle: text('job_title'),
    bio: text('bio'),
    avatarUrl: text('avatar_url'),
    lastLoginAt: timestamp('last_login_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    check('profiles_locale_check', sql`${table.preferredLocale} IN ('km', 'en')`),
    check('profiles_status_check', sql`${table.accountStatus} IN ('active', 'suspended')`),
    index('idx_profiles_status').on(table.accountStatus),
  ],
);

// 2. roles — Canonical RBAC roles
export const roles = pgTable(
  'roles',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    code: text('code').notNull().unique(),
    nameKm: text('name_km').notNull(),
    nameEn: text('name_en').notNull(),
    descriptionKm: text('description_km'),
    descriptionEn: text('description_en'),
    hierarchyRank: integer('hierarchy_rank').notNull().default(10),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    check('roles_code_check', sql`${table.code} IN ('super_admin', 'admin', 'moderator', 'member')`),
  ],
);

// 3. user_roles — Role assignments enforced server-side
export const userRoles = pgTable(
  'user_roles',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id')
      .notNull()
      .references(() => profiles.id, { onDelete: 'cascade' }),
    roleId: uuid('role_id')
      .notNull()
      .references(() => roles.id, { onDelete: 'cascade' }),
    assignedBy: uuid('assigned_by').references(() => profiles.id, { onDelete: 'set null' }),
    assignedAt: timestamp('assigned_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('uq_user_roles_user_role').on(table.userId, table.roleId),
    index('idx_user_roles_user').on(table.userId),
  ],
);

// 4. categories — Unlimited hierarchical categories & subcategories
export const categories = pgTable(
  'categories',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    parentId: uuid('parent_id'),
    slug: text('slug').notNull().unique(),
    nameKm: text('name_km').notNull(),
    nameEn: text('name_en').notNull(),
    descriptionKm: text('description_km'),
    descriptionEn: text('description_en'),
    icon: text('icon').notNull().default('FolderOpen'),
    sortOrder: integer('sort_order').notNull().default(0),
    isActive: boolean('is_active').notNull().default(true),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('idx_categories_parent').on(table.parentId),
    index('idx_categories_sort').on(table.sortOrder),
  ],
);

// 5. documents — Core bilingual document metadata & governance state
export const documents = pgTable(
  'documents',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    titleKm: text('title_km').notNull(),
    titleEn: text('title_en').notNull(),
    descriptionKm: text('description_km').notNull(),
    descriptionEn: text('description_en').notNull(),
    documentNumber: text('document_number'),
    issuingAuthority: text('issuing_authority'),
    documentType: text('document_type').notNull(),
    categoryId: uuid('category_id')
      .notNull()
      .references(() => categories.id, { onDelete: 'restrict' }),
    subcategoryId: uuid('subcategory_id').references(() => categories.id, { onDelete: 'set null' }),
    language: text('language').notNull().default('km'),
    issueDate: date('issue_date'),
    effectiveDate: date('effective_date'),
    originalSourceUrl: text('original_source_url'),
    sourceOrigin: text('source_origin').notNull().default('official'),
    licenseNote: text('license_note'),
    verificationStatus: text('verification_status').notNull().default('pending'),
    // IMPORTANT: Never automatically label a legal document as active — default is always 'unknown'
    legalStatus: text('legal_status').notNull().default('unknown'),
    publicationStatus: text('publication_status').notNull().default('draft'),
    isFeatured: boolean('is_featured').notNull().default(false),
    currentVersionNumber: integer('current_version_number').notNull().default(1),
    currentFileFormat: text('current_file_format').notNull().default('pdf'),
    currentFileSizeBytes: bigint('current_file_size_bytes', { mode: 'number' }).notNull().default(0),
    downloadCount: integer('download_count').notNull().default(0),
    uploadedBy: uuid('uploaded_by').references(() => profiles.id, { onDelete: 'set null' }),
    verifiedBy: uuid('verified_by').references(() => profiles.id, { onDelete: 'set null' }),
    verifiedAt: timestamp('verified_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    check('documents_language_check', sql`${table.language} IN ('km', 'en', 'bilingual')`),
    check('documents_source_origin_check', sql`${table.sourceOrigin} IN ('official', 'secondary')`),
    check(
      'documents_verification_check',
      sql`${table.verificationStatus} IN ('pending', 'verified', 'unverified', 'rejected')`,
    ),
    check(
      'documents_legal_status_check',
      sql`${table.legalStatus} IN ('active', 'amended', 'repealed', 'unknown')`,
    ),
    check(
      'documents_publication_check',
      sql`${table.publicationStatus} IN ('draft', 'pending', 'published', 'archived')`,
    ),
    index('idx_documents_category').on(table.categoryId),
    index('idx_documents_subcategory').on(table.subcategoryId),
    index('idx_documents_pub_status').on(table.publicationStatus),
    index('idx_documents_ver_status').on(table.verificationStatus),
    index('idx_documents_language').on(table.language),
    index('idx_documents_downloads').on(table.downloadCount),
    index('idx_documents_created_at').on(table.createdAt),
  ],
);

// 6. document_versions — Immutable file version history in private vault
export const documentVersions = pgTable(
  'document_versions',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    documentId: uuid('document_id')
      .notNull()
      .references(() => documents.id, { onDelete: 'cascade' }),
    versionNumber: integer('version_number').notNull(),
    storageKey: text('storage_key').notNull(),
    originalFilename: text('original_filename').notNull(),
    mimeType: text('mime_type').notNull(),
    fileFormat: text('file_format').notNull(),
    fileSizeBytes: bigint('file_size_bytes', { mode: 'number' }).notNull(),
    sha256Checksum: text('sha256_checksum').notNull(),
    changeNotes: text('change_notes'),
    uploadedBy: uuid('uploaded_by').references(() => profiles.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('uq_doc_versions_doc_num').on(table.documentId, table.versionNumber),
    index('idx_doc_versions_document').on(table.documentId),
  ],
);

// 7. tags — Bilingual reusable tags
export const tags = pgTable('tags', {
  id: uuid('id').defaultRandom().primaryKey(),
  slug: text('slug').notNull().unique(),
  nameKm: text('name_km').notNull(),
  nameEn: text('name_en').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

// 8. document_tags — Many-to-many document-tag mapping
export const documentTags = pgTable(
  'document_tags',
  {
    documentId: uuid('document_id')
      .notNull()
      .references(() => documents.id, { onDelete: 'cascade' }),
    tagId: uuid('tag_id')
      .notNull()
      .references(() => tags.id, { onDelete: 'cascade' }),
  },
  (table) => [
    primaryKey({ columns: [table.documentId, table.tagId] }),
    index('idx_document_tags_tag').on(table.tagId),
  ],
);

// 9. favorites — User saved bookmarks
export const favorites = pgTable(
  'favorites',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id')
      .notNull()
      .references(() => profiles.id, { onDelete: 'cascade' }),
    documentId: uuid('document_id')
      .notNull()
      .references(() => documents.id, { onDelete: 'cascade' }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('uq_favorites_user_doc').on(table.userId, table.documentId),
    index('idx_favorites_user').on(table.userId),
  ],
);

// 10. download_events — Member download & preview audit trail
export const downloadEvents = pgTable(
  'download_events',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    documentId: uuid('document_id')
      .notNull()
      .references(() => documents.id, { onDelete: 'cascade' }),
    versionId: uuid('version_id').references(() => documentVersions.id, { onDelete: 'set null' }),
    userId: uuid('user_id')
      .notNull()
      .references(() => profiles.id, { onDelete: 'cascade' }),
    actionType: text('action_type').notNull().default('download'),
    downloadedAt: timestamp('downloaded_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    check('download_events_action_check', sql`${table.actionType} IN ('download', 'preview')`),
    index('idx_download_events_user').on(table.userId),
    index('idx_download_events_doc').on(table.documentId),
    index('idx_download_events_date').on(table.downloadedAt),
  ],
);

// 11. document_submissions — Member-submitted document review queue
export const documentSubmissions = pgTable(
  'document_submissions',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    documentId: uuid('document_id')
      .notNull()
      .references(() => documents.id, { onDelete: 'cascade' }),
    submittedBy: uuid('submitted_by')
      .notNull()
      .references(() => profiles.id, { onDelete: 'cascade' }),
    reviewerId: uuid('reviewer_id').references(() => profiles.id, { onDelete: 'set null' }),
    status: text('status').notNull().default('pending'),
    submissionNotes: text('submission_notes'),
    reviewNotes: text('review_notes'),
    submittedAt: timestamp('submitted_at', { withTimezone: true }).defaultNow().notNull(),
    reviewedAt: timestamp('reviewed_at', { withTimezone: true }),
  },
  (table) => [
    check(
      'document_submissions_status_check',
      sql`${table.status} IN ('pending', 'approved', 'rejected')`,
    ),
    index('idx_submissions_status').on(table.status),
    index('idx_submissions_submitter').on(table.submittedBy),
  ],
);

// 12. audit_logs — Immutable administrative & security activity log
export const auditLogs = pgTable(
  'audit_logs',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    actorId: uuid('actor_id').references(() => profiles.id, { onDelete: 'set null' }),
    actorEmail: text('actor_email'),
    action: text('action').notNull(),
    entityType: text('entity_type').notNull(),
    entityId: text('entity_id'),
    metadataJson: jsonb('metadata_json').$type<Record<string, unknown>>().notNull().default({}),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('idx_audit_logs_actor').on(table.actorId),
    index('idx_audit_logs_action').on(table.action),
    index('idx_audit_logs_created').on(table.createdAt),
  ],
);

// 13. site_settings — Configurable platform governance policies
export const siteSettings = pgTable('site_settings', {
  key: text('key').primaryKey(),
  valueJson: jsonb('value_json').$type<unknown>().notNull(),
  description: text('description'),
  updatedBy: uuid('updated_by').references(() => profiles.id, { onDelete: 'set null' }),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
});

// Supplementary table for public Contact form inquiries
export const contactMessages = pgTable('contact_messages', {
  id: uuid('id').defaultRandom().primaryKey(),
  name: text('name').notNull(),
  email: text('email').notNull(),
  subject: text('subject').notNull(),
  message: text('message').notNull(),
  locale: text('locale').notNull().default('km'),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

// Drizzle Relations
export const profilesRelations = relations(profiles, ({ many }) => ({
  userRoles: many(userRoles),
  favorites: many(favorites),
  downloadEvents: many(downloadEvents),
}));

export const rolesRelations = relations(roles, ({ many }) => ({
  userRoles: many(userRoles),
}));

export const userRolesRelations = relations(userRoles, ({ one }) => ({
  profile: one(profiles, { fields: [userRoles.userId], references: [profiles.id] }),
  role: one(roles, { fields: [userRoles.roleId], references: [roles.id] }),
}));

export const categoriesRelations = relations(categories, ({ one, many }) => ({
  parent: one(categories, {
    fields: [categories.parentId],
    references: [categories.id],
    relationName: 'category_hierarchy',
  }),
  children: many(categories, { relationName: 'category_hierarchy' }),
  documents: many(documents),
}));

export const documentsRelations = relations(documents, ({ one, many }) => ({
  category: one(categories, { fields: [documents.categoryId], references: [categories.id] }),
  versions: many(documentVersions),
  documentTags: many(documentTags),
  favorites: many(favorites),
  downloadEvents: many(downloadEvents),
}));

export const documentVersionsRelations = relations(documentVersions, ({ one }) => ({
  document: one(documents, {
    fields: [documentVersions.documentId],
    references: [documents.id],
  }),
}));

export const tagsRelations = relations(tags, ({ many }) => ({
  documentTags: many(documentTags),
}));

export const documentTagsRelations = relations(documentTags, ({ one }) => ({
  document: one(documents, { fields: [documentTags.documentId], references: [documents.id] }),
  tag: one(tags, { fields: [documentTags.tagId], references: [tags.id] }),
}));
