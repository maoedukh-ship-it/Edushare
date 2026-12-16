-- =============================================================================
-- EduShare — PostgreSQL Schema, Trigram Search Indexes & Row Level Security (RLS)
-- Compatible with PostgreSQL 15+ (Cloud SQL & Supabase)
-- =============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE EXTENSION IF NOT EXISTS pg_trgm;

-- -----------------------------------------------------------------------------
-- 1. Core Profiles & RBAC Tables
-- -----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  firebase_uid TEXT UNIQUE,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT,
  full_name TEXT NOT NULL,
  avatar_url TEXT,
  organization TEXT,
  job_title TEXT,
  preferred_locale TEXT NOT NULL DEFAULT 'km' CHECK (preferred_locale IN ('km', 'en')),
  account_status TEXT NOT NULL DEFAULT 'active' CHECK (account_status IN ('active', 'suspended')),
  email_verified BOOLEAN NOT NULL DEFAULT FALSE,
  email_verification_token_hash TEXT,
  email_verification_expires_at TIMESTAMPTZ,
  password_reset_token_hash TEXT,
  password_reset_expires_at TIMESTAMPTZ,
  last_login_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.roles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT NOT NULL UNIQUE CHECK (code IN ('super_admin', 'admin', 'moderator', 'member')),
  name_km TEXT NOT NULL,
  name_en TEXT NOT NULL,
  description_km TEXT,
  description_en TEXT,
  hierarchy_rank INTEGER NOT NULL DEFAULT 10
);

CREATE TABLE IF NOT EXISTS public.user_roles (
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  role_id UUID NOT NULL REFERENCES public.roles(id) ON DELETE CASCADE,
  assigned_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  assigned_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, role_id)
);

-- -----------------------------------------------------------------------------
-- 2. Categories & Tags Taxonomy
-- -----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  parent_id UUID REFERENCES public.categories(id) ON DELETE SET NULL,
  slug TEXT NOT NULL UNIQUE,
  name_km TEXT NOT NULL,
  name_en TEXT NOT NULL,
  description_km TEXT,
  description_en TEXT,
  icon TEXT NOT NULL DEFAULT 'BookOpen',
  sort_order INTEGER NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.tags (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT NOT NULL UNIQUE,
  name_km TEXT NOT NULL,
  name_en TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- -----------------------------------------------------------------------------
-- 3. Documents, Versions, Tags & Submissions
-- -----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.documents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title_km TEXT NOT NULL,
  title_en TEXT NOT NULL,
  description_km TEXT NOT NULL,
  description_en TEXT NOT NULL,
  document_number TEXT,
  issuing_authority TEXT NOT NULL,
  document_type TEXT NOT NULL,
  category_id UUID NOT NULL REFERENCES public.categories(id) ON DELETE RESTRICT,
  subcategory_id UUID REFERENCES public.categories(id) ON DELETE SET NULL,
  language TEXT NOT NULL DEFAULT 'bilingual' CHECK (language IN ('km', 'en', 'bilingual')),
  issue_date DATE,
  effective_date DATE,
  original_source_url TEXT,
  source_origin TEXT NOT NULL DEFAULT 'secondary' CHECK (source_origin IN ('official', 'secondary')),
  license_note TEXT,
  verification_status TEXT NOT NULL DEFAULT 'unverified' CHECK (verification_status IN ('verified', 'pending', 'unverified')),
  -- Legal status defaults strictly to 'unknown'; never inferred automatically.
  legal_status TEXT NOT NULL DEFAULT 'unknown' CHECK (legal_status IN ('active', 'amended', 'repealed', 'unknown')),
  publication_status TEXT NOT NULL DEFAULT 'draft' CHECK (publication_status IN ('draft', 'pending', 'published', 'archived', 'rejected')),
  is_featured BOOLEAN NOT NULL DEFAULT FALSE,
  current_version_number INTEGER NOT NULL DEFAULT 1,
  current_file_format TEXT NOT NULL DEFAULT 'pdf',
  current_file_size_bytes BIGINT NOT NULL DEFAULT 0,
  download_count INTEGER NOT NULL DEFAULT 0,
  uploaded_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  verified_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  verified_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.document_versions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  document_id UUID NOT NULL REFERENCES public.documents(id) ON DELETE CASCADE,
  version_number INTEGER NOT NULL DEFAULT 1,
  storage_key TEXT NOT NULL,
  original_filename TEXT NOT NULL,
  mime_type TEXT NOT NULL,
  file_format TEXT NOT NULL,
  file_size_bytes BIGINT NOT NULL,
  sha256_checksum TEXT NOT NULL,
  change_notes TEXT,
  uploaded_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (document_id, version_number)
);

CREATE TABLE IF NOT EXISTS public.document_tags (
  document_id UUID NOT NULL REFERENCES public.documents(id) ON DELETE CASCADE,
  tag_id UUID NOT NULL REFERENCES public.tags(id) ON DELETE CASCADE,
  PRIMARY KEY (document_id, tag_id)
);

CREATE TABLE IF NOT EXISTS public.document_submissions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  document_id UUID NOT NULL REFERENCES public.documents(id) ON DELETE CASCADE,
  submitted_by UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  submission_notes TEXT,
  reviewer_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  reviewer_notes TEXT,
  reviewed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- -----------------------------------------------------------------------------
-- 4. Member Activity, Audit Logs & Site Settings
-- -----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.favorites (
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  document_id UUID NOT NULL REFERENCES public.documents(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, document_id)
);

CREATE TABLE IF NOT EXISTS public.download_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  document_id UUID NOT NULL REFERENCES public.documents(id) ON DELETE CASCADE,
  version_id UUID REFERENCES public.document_versions(id) ON DELETE SET NULL,
  action_type TEXT NOT NULL DEFAULT 'download' CHECK (action_type IN ('download', 'preview')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  actor_email TEXT,
  action TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id TEXT,
  metadata_json JSONB,
  ip_address TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.site_settings (
  key TEXT PRIMARY KEY,
  value_json JSONB NOT NULL,
  description TEXT,
  updated_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.contact_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  full_name TEXT NOT NULL,
  email TEXT NOT NULL,
  subject TEXT NOT NULL,
  message TEXT NOT NULL,
  locale TEXT NOT NULL DEFAULT 'km',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- -----------------------------------------------------------------------------
-- 5. Performance & Bilingual Khmer/English Trigram Indexes
-- -----------------------------------------------------------------------------

CREATE INDEX IF NOT EXISTS idx_documents_publication_status ON public.documents(publication_status);
CREATE INDEX IF NOT EXISTS idx_documents_category_id ON public.documents(category_id);
CREATE INDEX IF NOT EXISTS idx_documents_subcategory_id ON public.documents(subcategory_id);
CREATE INDEX IF NOT EXISTS idx_documents_language ON public.documents(language);
CREATE INDEX IF NOT EXISTS idx_documents_download_count ON public.documents(download_count DESC);
CREATE INDEX IF NOT EXISTS idx_documents_title_km_trgm ON public.documents USING GIN (title_km gin_trgm_ops);
CREATE INDEX IF NOT EXISTS idx_documents_title_en_trgm ON public.documents USING GIN (title_en gin_trgm_ops);
CREATE INDEX IF NOT EXISTS idx_documents_authority_trgm ON public.documents USING GIN (issuing_authority gin_trgm_ops);
CREATE INDEX IF NOT EXISTS idx_download_events_user_created ON public.download_events(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_logs_created ON public.audit_logs(created_at DESC);

-- -----------------------------------------------------------------------------
-- 6. Row Level Security (RLS) Policies (Supabase / PostgreSQL Defense-in-Depth)
-- -----------------------------------------------------------------------------
-- Helper function for checking active user roles under Supabase Auth (auth.uid()).
-- When running on Cloud SQL with server-side API routes, identical RBAC rules are
-- enforced by src/lib/rbac.ts and src/lib/auth-server.ts.

CREATE OR REPLACE FUNCTION public.edushare_has_role(required_roles TEXT[])
RETURNS BOOLEAN
LANGUAGE SQL
STABLE
SECURITY DEFINER
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles p
    JOIN public.user_roles ur ON ur.user_id = p.id
    JOIN public.roles r ON r.id = ur.role_id
    WHERE p.id = auth.uid()
      AND p.account_status = 'active'
      AND p.email_verified = TRUE
      AND r.code = ANY(required_roles)
  );
$$;

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tags ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.document_versions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.document_tags ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.document_submissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.favorites ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.download_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.site_settings ENABLE ROW LEVEL SECURITY;

-- Profiles: users read/update own profile; Admins/Super Admins manage all profiles
CREATE POLICY "profiles_select_self_or_admin" ON public.profiles
  FOR SELECT USING (
    id = auth.uid() OR public.edushare_has_role(ARRAY['admin', 'super_admin'])
  );

CREATE POLICY "profiles_update_self" ON public.profiles
  FOR UPDATE USING (id = auth.uid())
  WITH CHECK (id = auth.uid() AND account_status = 'active');

-- Roles & User Roles: authenticated users can read roles; only Admin/Super Admin can mutate
CREATE POLICY "roles_read_authenticated" ON public.roles
  FOR SELECT USING (auth.uid() IS NOT NULL);

CREATE POLICY "user_roles_select_self_or_admin" ON public.user_roles
  FOR SELECT USING (
    user_id = auth.uid() OR public.edushare_has_role(ARRAY['admin', 'super_admin'])
  );

CREATE POLICY "user_roles_admin_manage" ON public.user_roles
  FOR ALL USING (public.edushare_has_role(ARRAY['admin', 'super_admin']));

-- Categories & Tags: public overview allows reading top-level categories; Admins manage taxonomy
CREATE POLICY "categories_public_read" ON public.categories
  FOR SELECT USING (is_active = TRUE OR public.edushare_has_role(ARRAY['admin', 'super_admin']));

CREATE POLICY "categories_admin_write" ON public.categories
  FOR ALL USING (public.edushare_has_role(ARRAY['admin', 'super_admin']));

CREATE POLICY "tags_authenticated_read" ON public.tags
  FOR SELECT USING (auth.uid() IS NOT NULL);

CREATE POLICY "tags_admin_write" ON public.tags
  FOR ALL USING (public.edushare_has_role(ARRAY['admin', 'super_admin']));

-- Documents: strict authentication gate; members see published or own submissions; moderators+ see all
CREATE POLICY "documents_authenticated_read" ON public.documents
  FOR SELECT USING (
    (
      publication_status = 'published'
      AND public.edushare_has_role(ARRAY['member', 'moderator', 'admin', 'super_admin'])
    )
    OR uploaded_by = auth.uid()
    OR public.edushare_has_role(ARRAY['moderator', 'admin', 'super_admin'])
  );

CREATE POLICY "documents_admin_write" ON public.documents
  FOR ALL USING (public.edushare_has_role(ARRAY['admin', 'super_admin']));

-- Document Versions: tied to parent document access
CREATE POLICY "document_versions_read" ON public.document_versions
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.documents d
      WHERE d.id = document_versions.document_id
        AND (
          (d.publication_status = 'published' AND public.edushare_has_role(ARRAY['member', 'moderator', 'admin', 'super_admin']))
          OR public.edushare_has_role(ARRAY['moderator', 'admin', 'super_admin'])
        )
    )
  );

-- Favorites & Download Events: strictly scoped to owner (and admins for aggregate analytics)
CREATE POLICY "favorites_owner_all" ON public.favorites
  FOR ALL USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

CREATE POLICY "download_events_owner_or_admin" ON public.download_events
  FOR SELECT USING (
    user_id = auth.uid() OR public.edushare_has_role(ARRAY['admin', 'super_admin'])
  );

-- Submissions: owner sees own; moderators/admins see and review all
CREATE POLICY "submissions_read" ON public.document_submissions
  FOR SELECT USING (
    submitted_by = auth.uid() OR public.edushare_has_role(ARRAY['moderator', 'admin', 'super_admin'])
  );

-- Audit Logs & Site Settings: Super Admin only
CREATE POLICY "audit_logs_super_admin_only" ON public.audit_logs
  FOR SELECT USING (public.edushare_has_role(ARRAY['super_admin']));

CREATE POLICY "site_settings_super_admin_only" ON public.site_settings
  FOR ALL USING (public.edushare_has_role(ARRAY['super_admin']));
