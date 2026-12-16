# EduShare — Bilingual Digital Document Library for Cambodia

**Knowledge for Everyone. Learn. Discover. Share. Grow.**

EduShare is a production-ready, bilingual (**Khmer `km` default + English `en`**) full-stack digital document library built for Cambodia. Registered members discover, search, preview, bookmark, and download verified educational materials, Cambodian laws and regulations, government publications, and professional resources.

---

## 1. Architecture Overview

| Layer | Implementation |
| --- | --- |
| **Framework** | Next.js 15 App Router, React 19, TypeScript (strict mode) |
| **Styling & Typography** | Tailwind CSS v4, Radix UI primitives, Lucide Icons, `Kantumruy Pro` (Khmer), `Plus Jakarta Sans` & `Inter` (English), `JetBrains Mono` (numbers/citations) |
| **Database** | PostgreSQL (Google Cloud SQL + Drizzle ORM, with full Supabase RLS migration reference in `/supabase/migrations/0001_edushare_schema_and_rls.sql`) |
| **Authentication** | Firebase Authentication (Google Sign-In OAuth popup) + Server-side Email/Password (`scrypt` + `timingSafeEqual`), Email Verification, Forgot/Reset Password, `HttpOnly; Secure; SameSite=None; Partitioned` session cookies |
| **Private File Storage** | Private vault (`.edushare_vault/`, strictly outside `/public`) with server-side magic-byte inspection (PDF, DOCX, XLSX, PPTX; max 25 MB; max 5 files/upload) and 60-second HMAC-SHA256 signed streaming URLs |
| **Localization** | URL-prefix routing (`/km` default, `/en`), complete bilingual UI dictionaries, bilingual document titles/descriptions, and Khmer/English trigram search (`pg_trgm`) |
| **Analytics** | Recharts interactive visualizations inside the Admin Portal |

---

## 2. Core Content Categories

1. **Education & Learning** (`អប់រំ និងការសិក្សា`) — University lecture notes, textbooks, research papers, exams, Business Administration, Economics, Accounting, HRM, English, IT.
2. **Cambodian Laws & Regulations** (`ច្បាប់ និងបទប្បញ្ញត្តិកម្ពុជា`) — Labour Law, Civil & Commercial Law, Taxation, Social Security (NSSF), Royal Decrees, Sub-decrees, Prakas, Decisions & Instructions.
3. **Government Publications** (`ឯកសារផ្សព្វផ្សាយរាជរដ្ឋាភិបាល`) — Ministry publications, national policies, official guidelines, government & development reports.
4. **Professional Resources** (`ធនធានវិជ្ជាជីវៈ`) — HR Management, L&D, Business & Leadership, Finance & Accounting, Marketing & CX, Retail & F&B Operations, Digital Transformation.

---

## 3. Role-Based Access Control (RBAC)

| Role | Capabilities |
| --- | --- |
| **Member** | Browse & search published documents, inline PDF preview & signed downloads, favorites, download history, profile management, submit documents for moderation. |
| **Moderator** | All Member permissions + Moderation Queue review, approve/reject community submissions, verify document metadata. |
| **Admin** | All Moderator permissions + direct multi-file document uploads, edit/publish/archive documents, manage categories & tags, manage member/moderator roles & account suspension, view analytics. |
| **Super Admin** | All Admin permissions + assign/revoke Admin & Super Admin roles, inspect immutable Audit Logs, configure platform Site Settings (max upload size, signed URL TTL, allowed formats, maintenance mode). |

**Security Invariants**:
- New registrations **always** receive the `member` role (only the server-configured `EDUSHARE_SUPER_ADMIN_EMAIL` bootstraps as `super_admin`).
- Public pages never expose protected document metadata or storage keys.
- Legal status defaults strictly to `unknown` and is never auto-inferred as `active`.

---

## 4. Environment Configuration & Local Setup

1. Copy `.env.example` to `.env.local` and configure your database and optional SMTP variables:
   - `SQL_HOST`, `SQL_DB_NAME`, `SQL_USER`, `SQL_PASSWORD`, `SQL_ADMIN_USER`, `SQL_ADMIN_PASSWORD`
   - `APP_URL` — Application base URL
   - `EDUSHARE_SUPER_ADMIN_EMAIL` — Platform owner email bootstrapped as Super Admin
   - `EDUSHARE_SIGNING_SECRET` — Strong 32+ character random secret for session & 60-second signed download tokens
   - Optional `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM` for outbound verification/reset email delivery
2. Push schema and run tests:
   ```bash
   npm install
   npx drizzle-kit push --config=src/db/drizzle.config.ts
   npx --yes tsx --test src/lib/security.test.ts src/lib/rbac.test.ts
   npm run build
   ```
3. To deploy onto **Supabase + Vercel**:
   - Execute `/supabase/migrations/0001_edushare_schema_and_rls.sql` in your Supabase SQL Editor.
   - Create a private Supabase Storage bucket named `edushare-documents` (public access disabled).
   - Enable Google OAuth in your Authentication provider settings and add `<APP_URL>/__/auth/handler` (Firebase) or `<APP_URL>/auth/callback` (Supabase) to authorized redirect URIs.
   - Configure all environment variables in Vercel Project Settings and deploy from GitHub.

---

## 5. Security Verification Checklist

- [x] Unauthenticated requests to `/api/documents`, `/api/member/*`, `/api/admin/*`, and `/api/files/stream` return `401 Unauthorized` (or `403` for invalid/expired signed tokens).
- [x] Members attempting admin endpoints or downloading unpublished/pending/archived documents receive `403 Forbidden`.
- [x] Suspended accounts are immediately blocked from API access and file downloads.
- [x] Uploaded files undergo server-side magic-byte signature verification (rejecting spoofed extensions) and path confinement checks.
- [x] Private document streams include `Cache-Control: private, no-store`, `X-Content-Type-Options: nosniff`, and RFC 5987 safe `Content-Disposition` headers.
- [x] All SQL queries use Drizzle parameterized bindings; no dynamic raw SQL interpolation.
- [x] All user-provided external URLs are sanitized to `http:` / `https:` only.

---

## 6. Backup & Recovery Guide

- **Database**: Enable automated daily Point-in-Time Recovery (PITR) backups in Cloud SQL / Supabase Cloud with 30-day retention. Verify restore drills quarterly into a staging instance.
- **Document Vault**: Replicate private storage objects (`document_versions.storage_key` + `sha256_checksum`) to an encrypted off-site object storage bucket with versioning enabled so checksums can verify file integrity after recovery.
- **Audit Logs**: Export `audit_logs` monthly to immutable cold storage for institutional compliance.

---

## 7. Known MVP Notes

- When external SMTP credentials (`SMTP_HOST` / `SMTP_USER`) are not configured, the verification and password-reset endpoints surface a one-time development token directly inside the UI banner so end-to-end verification and reset flows can be tested immediately without external email infrastructure. Configure SMTP in production to deliver tokens exclusively via email.
- Full-text indexing operates on bilingual Khmer/English titles, descriptions, document numbers, issuing authorities, and tags via PostgreSQL `pg_trgm`; PDF internal body OCR/full-text extraction is planned for Phase 2.
