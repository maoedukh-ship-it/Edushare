import { z } from 'zod';

const safeHttpUrlSchema = z
  .string()
  .trim()
  .optional()
  .nullable()
  .refine(
    (val) => {
      if (!val) return true;
      try {
        const u = new URL(val);
        return u.protocol === 'http:' || u.protocol === 'https:';
      } catch {
        return false;
      }
    },
    { message: 'URL must start with http:// or https://' },
  );

export const registerSchema = z.object({
  fullName: z.string().trim().min(2, 'Full name must be at least 2 characters').max(120),
  email: z.string().trim().email('Please enter a valid email address').max(200),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .max(128)
    .regex(/[A-Za-z]/, 'Password must include a letter')
    .regex(/[0-9]/, 'Password must include a number'),
  preferredLocale: z.enum(['km', 'en']).optional().default('km'),
});

export const loginSchema = z.object({
  email: z.string().trim().email('Please enter a valid email address'),
  password: z.string().min(1, 'Password is required').max(128),
});

export const forgotPasswordSchema = z.object({
  email: z.string().trim().email('Please enter a valid email address'),
});

export const resetPasswordSchema = z.object({
  token: z.string().trim().min(10, 'Invalid reset token'),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .max(128)
    .regex(/[A-Za-z]/, 'Password must include a letter')
    .regex(/[0-9]/, 'Password must include a number'),
});

export const verifyEmailSchema = z.object({
  token: z.string().trim().min(10, 'Invalid verification token'),
});

export const updateProfileSchema = z.object({
  fullName: z.string().trim().min(2).max(120),
  preferredLocale: z.enum(['km', 'en']),
  organization: z.string().trim().max(160).optional().nullable(),
  jobTitle: z.string().trim().max(120).optional().nullable(),
  bio: z.string().trim().max(600).optional().nullable(),
});

export const documentMetadataSchema = z.object({
  titleKm: z.string().trim().min(2, 'Khmer title is required').max(280),
  titleEn: z.string().trim().min(2, 'English title is required').max(280),
  descriptionKm: z.string().trim().min(5, 'Khmer description is required').max(4000),
  descriptionEn: z.string().trim().min(5, 'English description is required').max(4000),
  documentNumber: z.string().trim().max(120).optional().nullable(),
  issuingAuthority: z.string().trim().max(220).optional().nullable(),
  documentType: z.string().trim().min(2).max(100),
  categoryId: z.string().uuid('Valid category is required'),
  subcategoryId: z.string().uuid().optional().nullable().or(z.literal('')),
  language: z.enum(['km', 'en', 'bilingual']).default('km'),
  issueDate: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD')
    .optional()
    .nullable()
    .or(z.literal('')),
  effectiveDate: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD')
    .optional()
    .nullable()
    .or(z.literal('')),
  originalSourceUrl: safeHttpUrlSchema,
  sourceOrigin: z.enum(['official', 'secondary']).default('official'),
  licenseNote: z.string().trim().max(500).optional().nullable(),
  verificationStatus: z.enum(['pending', 'verified', 'unverified', 'rejected']).optional(),
  legalStatus: z.enum(['active', 'amended', 'repealed', 'unknown']).optional().default('unknown'),
  publicationStatus: z.enum(['draft', 'pending', 'published', 'archived']).optional(),
  isFeatured: z.boolean().optional(),
  tagIds: z.array(z.string().uuid()).optional(),
  changeNotes: z.string().trim().max(500).optional().nullable(),
  submissionNotes: z.string().trim().max(1000).optional().nullable(),
});

export const submissionReviewSchema = z.object({
  decision: z.enum(['approved', 'rejected']),
  verificationStatus: z.enum(['verified', 'unverified', 'rejected']).optional(),
  legalStatus: z.enum(['active', 'amended', 'repealed', 'unknown']).optional(),
  publishImmediately: z.boolean().optional().default(true),
  reviewNotes: z.string().trim().max(1000).optional().nullable(),
});

export const categorySchema = z.object({
  parentId: z.string().uuid().optional().nullable().or(z.literal('')),
  slug: z
    .string()
    .trim()
    .min(2)
    .max(100)
    .regex(/^[a-z0-9-]+$/, 'Slug must be lowercase letters, numbers, and hyphens'),
  nameKm: z.string().trim().min(1).max(160),
  nameEn: z.string().trim().min(1).max(160),
  descriptionKm: z.string().trim().max(500).optional().nullable(),
  descriptionEn: z.string().trim().max(500).optional().nullable(),
  icon: z.string().trim().max(50).optional().default('FolderOpen'),
  sortOrder: z.number().int().min(0).max(999).optional().default(0),
  isActive: z.boolean().optional().default(true),
});

export const tagSchema = z.object({
  slug: z
    .string()
    .trim()
    .min(2)
    .max(80)
    .regex(/^[a-z0-9-]+$/, 'Slug must be lowercase letters, numbers, and hyphens'),
  nameKm: z.string().trim().min(1).max(100),
  nameEn: z.string().trim().min(1).max(100),
});

export const userStatusSchema = z.object({
  accountStatus: z.enum(['active', 'suspended']),
});

export const userRoleSchema = z.object({
  roleCode: z.enum(['super_admin', 'admin', 'moderator', 'member']),
});

export const siteSettingsUpdateSchema = z.object({
  maxFileSizeMb: z.number().int().min(1).max(100),
  maxFilesPerUpload: z.number().int().min(1).max(20),
  signedUrlTtlSeconds: z.number().int().min(15).max(300),
  allowedFormats: z.array(z.enum(['pdf', 'docx', 'xlsx', 'pptx'])).min(1),
  requireEmailVerification: z.boolean(),
  maintenanceMode: z.boolean(),
});

export const contactMessageSchema = z.object({
  name: z.string().trim().min(2).max(120),
  email: z.string().trim().email().max(200),
  subject: z.string().trim().min(3).max(200),
  message: z.string().trim().min(10).max(2000),
  locale: z.enum(['km', 'en']).optional().default('km'),
});
