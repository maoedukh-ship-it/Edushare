import { count, eq } from 'drizzle-orm';
import { db } from './index.ts';
import {
  auditLogs,
  categories,
  documents,
  documentSubmissions,
  documentTags,
  documentVersions,
  profiles,
  roles,
  siteSettings,
  tags,
  userRoles,
} from './schema.ts';
import { generateInstitutionalPdfBuffer, privateFileExists, savePrivateFile } from '../lib/storage.ts';

declare global {
  var _edushareSeedPromise: Promise<void> | undefined;
}

const DEFAULT_ROLES = [
  {
    code: 'super_admin',
    nameKm: 'អ្នកគ្រប់គ្រងជាន់ខ្ពស់',
    nameEn: 'Super Admin',
    descriptionKm: 'គ្រប់គ្រងប្រព័ន្ធទាំងមូល តួនាទីអ្នកគ្រប់គ្រង កំណត់ត្រាសវនកម្ម និងការកំណត់ប្រព័ន្ធ។',
    descriptionEn: 'Full platform governance, admin role management, audit logs, and system settings.',
    hierarchyRank: 40,
  },
  {
    code: 'admin',
    nameKm: 'អ្នកគ្រប់គ្រង',
    nameEn: 'Admin',
    descriptionKm: 'គ្រប់គ្រងឯកសារ ផ្ទុកឡើង ផ្សព្វផ្សាយ ប្រភេទ អ្នកប្រើប្រាស់ និងរបាយការណ៍វិភាគ។',
    descriptionEn: 'Manage and upload documents, categories, tags, users, and view analytics.',
    hierarchyRank: 30,
  },
  {
    code: 'moderator',
    nameKm: 'អ្នកត្រួតពិនិត្យ',
    nameEn: 'Moderator',
    descriptionKm: 'ពិនិត្យ អនុម័ត ឬបដិសេធឯកសារដែលសមាជិកដាក់ស្នើ និងផ្ទៀងផ្ទាត់ព័ត៌មាន។',
    descriptionEn: 'Review member submissions, approve or reject documents, and verify metadata.',
    hierarchyRank: 20,
  },
  {
    code: 'member',
    nameKm: 'សមាជិក',
    nameEn: 'Member',
    descriptionKm: 'រុករក ស្វែងរក មើលជាមុន ទាញយកឯកសារ រក្សាទុកចំណូលចិត្ត និងដាក់ស្នើឯកសារ។',
    descriptionEn: 'Browse, search, preview, download published documents, save favorites, and submit resources.',
    hierarchyRank: 10,
  },
];

const DEFAULT_SETTINGS: Array<{ key: string; valueJson: unknown; description: string }> = [
  {
    key: 'maxFileSizeMb',
    valueJson: 25,
    description: 'Maximum allowed file size per document upload (MB)',
  },
  {
    key: 'maxFilesPerUpload',
    valueJson: 5,
    description: 'Maximum number of files allowed in a single upload batch',
  },
  {
    key: 'signedUrlTtlSeconds',
    valueJson: 60,
    description: 'Temporary signed download/preview URL expiration window in seconds',
  },
  {
    key: 'allowedFormats',
    valueJson: ['pdf', 'docx', 'xlsx', 'pptx'],
    description: 'Enabled document formats verified via server-side magic-byte inspection',
  },
  {
    key: 'requireEmailVerification',
    valueJson: true,
    description: 'Require email verification before accessing protected document library',
  },
  {
    key: 'maintenanceMode',
    valueJson: false,
    description: 'Restrict library access to administrators during scheduled maintenance',
  },
];

const MAIN_CATEGORIES = [
  {
    slug: 'education-learning',
    nameKm: 'អប់រំ និងការសិក្សា',
    nameEn: 'Education & Learning',
    descriptionKm: 'មេរៀនសាកលវិទ្យាល័យ សៀវភៅសិក្សា កិច្ចការស្រាវជ្រាវ និងធនធានត្រៀមប្រឡង។',
    descriptionEn: 'University lecture notes, textbooks, research papers, assignments, and exam resources.',
    icon: 'GraduationCap',
    sortOrder: 1,
    subcategories: [
      { slug: 'university-lecture-notes', nameKm: 'មេរៀនសាកលវិទ្យាល័យ', nameEn: 'University Lecture Notes' },
      { slug: 'textbooks-resources', nameKm: 'សៀវភៅសិក្សា និងធនធាន', nameEn: 'Textbooks & Learning Resources' },
      { slug: 'research-papers', nameKm: 'ឯកសារស្រាវជ្រាវ', nameEn: 'Research Papers' },
      { slug: 'exam-resources', nameKm: 'ធនធានត្រៀមប្រឡង', nameEn: 'Examination Resources' },
      { slug: 'business-administration', nameKm: 'គ្រប់គ្រងពាណិជ្ជកម្ម', nameEn: 'Business Administration' },
      { slug: 'economics', nameKm: 'សេដ្ឋកិច្ច', nameEn: 'Economics' },
      { slug: 'accounting-edu', nameKm: 'គណនេយ្យ', nameEn: 'Accounting' },
      { slug: 'hrm-edu', nameKm: 'គ្រប់គ្រងធនធានមនុស្ស', nameEn: 'Human Resource Management' },
      { slug: 'english-language', nameKm: 'ភាសាអង់គ្លេស', nameEn: 'English Language' },
      { slug: 'information-technology', nameKm: 'បច្ចេកវិទ្យាព័ត៌មាន', nameEn: 'Information Technology' },
    ],
  },
  {
    slug: 'cambodian-laws',
    nameKm: 'ច្បាប់ និងបទប្បញ្ញត្តិកម្ពុជា',
    nameEn: 'Cambodian Laws & Regulations',
    descriptionKm: 'ច្បាប់ការងារ ច្បាប់រដ្ឋប្បវេណី ពន្ធដារ បេឡាជាតិសន្តិសុខសង្គម ព្រះរាជក្រឹត្យ អនុក្រឹត្យ និងប្រកាស។',
    descriptionEn: 'Labour Law, Civil & Commercial Law, Taxation, NSSF, Royal Decrees, Sub-decrees, and Prakas.',
    icon: 'Scale',
    sortOrder: 2,
    subcategories: [
      { slug: 'labour-law', nameKm: 'ច្បាប់ការងារកម្ពុជា', nameEn: 'Cambodian Labour Law' },
      { slug: 'civil-law', nameKm: 'ច្បាប់រដ្ឋប្បវេណី', nameEn: 'Civil Law' },
      { slug: 'commercial-law', nameKm: 'ច្បាប់ពាណិជ្ជកម្ម', nameEn: 'Commercial Law' },
      { slug: 'taxation-law', nameKm: 'ច្បាប់ស្តីពីសារពើពន្ធ', nameEn: 'Taxation' },
      { slug: 'social-security', nameKm: 'សន្តិសុខសង្គម (ប.ស.ស.)', nameEn: 'Social Security (NSSF)' },
      { slug: 'royal-decrees', nameKm: 'ព្រះរាជក្រឹត្យ', nameEn: 'Royal Decrees' },
      { slug: 'sub-decrees', nameKm: 'អនុក្រឹត្យ', nameEn: 'Sub-decrees' },
      { slug: 'prakas', nameKm: 'ប្រកាស', nameEn: 'Prakas' },
      { slug: 'decisions-instructions', nameKm: 'សេចក្តីសម្រេច និងសេចក្តីណែនាំ', nameEn: 'Decisions & Instructions' },
    ],
  },
  {
    slug: 'government-publications',
    nameKm: 'ឯកសារផ្សព្វផ្សាយរាជរដ្ឋាភិបាល',
    nameEn: 'Government Publications',
    descriptionKm: 'របាយការណ៍ក្រសួង គោលនយោបាយជាតិ គោលការណ៍ណែនាំផ្លូវការ និងរបាយការណ៍អភិវឌ្ឍន៍។',
    descriptionEn: 'Ministry publications, national policies, official guidelines, and development reports.',
    icon: 'Landmark',
    sortOrder: 3,
    subcategories: [
      { slug: 'ministry-publications', nameKm: 'ឯកសារក្រសួង', nameEn: 'Ministry Publications' },
      { slug: 'national-policies', nameKm: 'គោលនយោបាយជាតិ', nameEn: 'National Policies' },
      { slug: 'official-guidelines', nameKm: 'គោលការណ៍ណែនាំផ្លូវការ', nameEn: 'Official Guidelines' },
      { slug: 'government-reports', nameKm: 'របាយការណ៍រាជរដ្ឋាភិបាល', nameEn: 'Government Reports' },
      { slug: 'development-reports', nameKm: 'របាយការណ៍អភិវឌ្ឍន៍', nameEn: 'Development Reports' },
    ],
  },
  {
    slug: 'professional-resources',
    nameKm: 'ធនធានវិជ្ជាជីវៈ',
    nameEn: 'Professional Resources',
    descriptionKm: 'គ្រប់គ្រងធនធានមនុស្ស ភាពជាអ្នកដឹកនាំ ហិរញ្ញវត្ថុ ទីផ្សារ សេវាកម្មអតិថិជន និងការផ្លាស់ប្តូរឌីជីថល។',
    descriptionEn: 'HR management, L&D, leadership, finance, marketing, retail, F&B operations, and digital transformation.',
    icon: 'Briefcase',
    sortOrder: 4,
    subcategories: [
      { slug: 'hr-management', nameKm: 'គ្រប់គ្រងធនធានមនុស្ស', nameEn: 'Human Resources Management' },
      { slug: 'learning-development', nameKm: 'ការសិក្សា និងអភិវឌ្ឍន៍', nameEn: 'Learning & Development' },
      { slug: 'business-leadership', nameKm: 'គ្រប់គ្រងអាជីវកម្ម និងភាពជាអ្នកដឹកនាំ', nameEn: 'Business Management & Leadership' },
      { slug: 'finance-accounting', nameKm: 'ហិរញ្ញវត្ថុ និងគណនេយ្យ', nameEn: 'Finance & Accounting' },
      { slug: 'marketing-cx', nameKm: 'ទីផ្សារ និងសេវាកម្មអតិថិជន', nameEn: 'Marketing & Customer Service' },
      { slug: 'retail-fb-ops', nameKm: 'គ្រប់គ្រងលក់រាយ និងម្ហូបអាហារ', nameEn: 'Retail & F&B Operations' },
      { slug: 'digital-transformation', nameKm: 'បរិវត្តកម្មឌីជីថល', nameEn: 'Digital Transformation' },
    ],
  },
];

const DEFAULT_TAGS = [
  { slug: 'labour-law', nameKm: 'ច្បាប់ការងារ', nameEn: 'Labour Law' },
  { slug: 'taxation', nameKm: 'ពន្ធដារ', nameEn: 'Taxation' },
  { slug: 'nssf', nameKm: 'ប.ស.ស.', nameEn: 'NSSF' },
  { slug: 'prakas', nameKm: 'ប្រកាស', nameEn: 'Prakas' },
  { slug: 'national-policy', nameKm: 'គោលនយោបាយជាតិ', nameEn: 'National Policy' },
  { slug: 'higher-education', nameKm: 'ឧត្តមសិក្សា', nameEn: 'Higher Education' },
  { slug: 'accounting-cifrs', nameKm: 'គណនេយ្យ CIFRS', nameEn: 'CIFRS Accounting' },
  { slug: 'hr-compliance', nameKm: 'អនុលោមភាពធនធានមនុស្ស', nameEn: 'HR Compliance' },
  { slug: 'digital-economy', nameKm: 'សេដ្ឋកិច្ចឌីជីថល', nameEn: 'Digital Economy' },
  { slug: 'leadership', nameKm: 'ភាពជាអ្នកដឹកនាំ', nameEn: 'Leadership' },
  { slug: 'hospitality-fb', nameKm: 'បដិសណ្ឋារកិច្ច និង F&B', nameEn: 'Hospitality & F&B' },
  { slug: 'economics', nameKm: 'សេដ្ឋកិច្ចកម្ពុជា', nameEn: 'Cambodia Economics' },
];

const SEED_DOCUMENTS = [
  {
    titleKm: 'ច្បាប់ស្តីពីការងារនៃព្រះរាជាណាចក្រកម្ពុជា (បញ្ចូលវិសោធនកម្ម)',
    titleEn: 'Labour Law of the Kingdom of Cambodia (Consolidated Reference)',
    descriptionKm:
      'ឯកសារច្បាប់គោលស្តីពីកិច្ចសន្យាការងារ ម៉ោងធ្វើការ ប្រាក់ឈ្នួល ការឈប់សម្រាកប្រចាំឆ្នាំ និងទំនាក់ទំនងវិជ្ជាជីវៈនៅកម្ពុជា។',
    descriptionEn:
      'Foundational statutory reference covering employment contracts, working hours, minimum wage rules, annual leave, severance, and industrial relations in Cambodia.',
    documentNumber: 'CS/RKM/0397/01',
    issuingAuthority: 'Ministry of Labour and Vocational Training (MLVT)',
    documentType: 'Law (Kram)',
    categorySlug: 'cambodian-laws',
    subcategorySlug: 'labour-law',
    language: 'bilingual',
    issueDate: '1997-03-13',
    effectiveDate: '1997-03-13',
    originalSourceUrl: 'https://www.mlvt.gov.kh',
    sourceOrigin: 'official',
    licenseNote: 'Public statutory text for educational and compliance reference.',
    verificationStatus: 'verified',
    legalStatus: 'amended',
    publicationStatus: 'published',
    isFeatured: true,
    downloadCount: 342,
    tagSlugs: ['labour-law', 'hr-compliance'],
    outline: [
      'Chapter I: General Provisions & Scope of Application',
      'Chapter IV: Labour Contracts — Fixed Duration (FDC) vs. Undetermined Duration (UDC)',
      'Chapter VI: General Working Conditions, Hours, Weekly Rest & Paid Leave',
      'Chapter VIII: Health, Safety & Occupational Standards',
      'Chapter XII: Settlement of Individual and Collective Labour Disputes',
    ],
  },
  {
    titleKm: 'ប្រកាសស្តីពីការទូទាត់ប្រាក់បំណាច់អតីតភាពការងារ',
    titleEn: 'Prakas No. 443 on Seniority Payment Implementation',
    descriptionKm:
      'ប្រកាសណែនាំអំពីវិធីសាស្ត្រគណនា និងកាលបរិច្ឆេទបើកផ្តល់ប្រាក់បំណាច់អតីតភាពការងារសម្រាប់កម្មករនិយោជិតក្រោមកិច្ចសន្យាមិនកំណត់ថិរវេលា។',
    descriptionEn:
      'Official ministerial Prakas detailing seniority indemnity calculation, semi-annual disbursement schedules, and payroll compliance rules for UDC employees.',
    documentNumber: 'Prakas No. 443 K.B/Br.K.Kh.L',
    issuingAuthority: 'Ministry of Labour and Vocational Training (MLVT)',
    documentType: 'Prakas',
    categorySlug: 'cambodian-laws',
    subcategorySlug: 'prakas',
    language: 'km',
    issueDate: '2018-09-21',
    effectiveDate: '2019-01-01',
    originalSourceUrl: 'https://www.mlvt.gov.kh',
    sourceOrigin: 'official',
    licenseNote: 'Official Ministerial Prakas — Verify latest amendments prior to legal filing.',
    verificationStatus: 'verified',
    legalStatus: 'active',
    publicationStatus: 'published',
    isFeatured: true,
    downloadCount: 289,
    tagSlugs: ['labour-law', 'prakas', 'hr-compliance'],
    outline: [
      'Article 1–2: Eligible Enterprises & Undetermined Duration Contract Coverage',
      'Article 3: Calculation Formula (15 Days per Year — 7.5 Days in June and December)',
      'Article 4: Treatment of Back-Pay Seniority Indemnity Prior to 2019',
      'Article 5: Dismissal Rules, Serious Misconduct & Final Settlement',
    ],
  },
  {
    titleKm: 'ច្បាប់ស្តីពីសារពើពន្ធឆ្នាំ២០២៣ (សេចក្តីសង្ខេបយោង)',
    titleEn: 'Law on Taxation 2023 — Statutory Reference Guide',
    descriptionKm:
      'ឯកសារយោងស្តីពីពន្ធលើប្រាក់ចំណូល ពន្ធលើប្រាក់បៀវត្ស ពន្ធកាត់ទុក និងពន្ធលើតម្លៃបន្ថែមនៅព្រះរាជាណាចក្រកម្ពុជា។',
    descriptionEn:
      'Comprehensive reference to Cambodia’s updated Law on Taxation covering Tax on Income, Tax on Salary brackets, Withholding Tax, and Value Added Tax obligations.',
    documentNumber: 'NS/RKM/0523/004',
    issuingAuthority: 'General Department of Taxation (GDT)',
    documentType: 'Law (Kram)',
    categorySlug: 'cambodian-laws',
    subcategorySlug: 'taxation-law',
    language: 'bilingual',
    issueDate: '2023-05-16',
    effectiveDate: '2023-05-16',
    originalSourceUrl: 'https://www.tax.gov.kh',
    sourceOrigin: 'official',
    licenseNote: 'Official public legislation; check GDT instructions for annual thresholds.',
    verificationStatus: 'verified',
    legalStatus: 'active',
    publicationStatus: 'published',
    isFeatured: true,
    downloadCount: 254,
    tagSlugs: ['taxation', 'accounting-cifrs'],
    outline: [
      'Title I: General Tax Administration & Taxpayer Classification',
      'Title II: Tax on Income & Minimum Tax Provisions',
      'Title III: Tax on Salary & Fringe Benefit Tax Schedules',
      'Title IV: Value Added Tax (VAT) & E-Commerce Tax Compliance',
    ],
  },
  {
    titleKm: 'អនុក្រឹត្យស្តីពីរបបសន្តិសុខសង្គមផ្នែកប្រាក់សោធន (ប.ស.ស.)',
    titleEn: 'Sub-Decree No. 32 on Social Security Pension Scheme (NSSF)',
    descriptionKm:
      'បទប្បញ្ញត្តិស្តីពីការចុះបញ្ជី អត្រាភាគទាន ប្រាក់សោធនជរាភាព និងអត្ថប្រយោជន៍សមាជិក ប.ស.ស.។',
    descriptionEn:
      'Official Sub-Decree regulating compulsory and voluntary pension scheme registration, employer-employee contribution rates, and retirement benefit eligibility.',
    documentNumber: 'Sub-Decree No. 32 ANKr.BK',
    issuingAuthority: 'National Social Security Fund (NSSF)',
    documentType: 'Sub-decree',
    categorySlug: 'cambodian-laws',
    subcategorySlug: 'social-security',
    language: 'km',
    issueDate: '2021-03-04',
    effectiveDate: '2022-07-01',
    originalSourceUrl: 'https://www.nssf.gov.kh',
    sourceOrigin: 'official',
    licenseNote: 'Public official sub-decree reference.',
    verificationStatus: 'verified',
    legalStatus: 'active',
    publicationStatus: 'published',
    isFeatured: false,
    downloadCount: 198,
    tagSlugs: ['nssf', 'hr-compliance'],
    outline: [
      'Chapter I: Pension Scheme Scope & Compulsory Enterprise Enrollment',
      'Chapter II: Phased Contribution Rate Schedule (4% Initial Stage)',
      'Chapter III: Old-Age, Invalidity & Survivor Pension Formulas',
      'Chapter IV: Monthly Contribution Filing Deadlines & Penalties',
    ],
  },
  {
    titleKm: 'ក្របខ័ណ្ឌគោលនយោបាយសេដ្ឋកិច្ច និងសង្គមឌីជីថលកម្ពុជា ២០២១-២០៣៥',
    titleEn: 'Cambodia Digital Economy and Society Policy Framework 2021–2035',
    descriptionKm:
      'ឯកសារគោលនយោបាយជាតិរយៈពេលវែងសម្រាប់ការកសាងហេដ្ឋារចនាសម្ព័ន្ធឌីជីថល ពលរដ្ឋឌីជីថល រដ្ឋាភិបាលឌីជីថល និងធុរកិច្ចឌីជីថល។',
    descriptionEn:
      'Long-term national strategic framework guiding digital infrastructure, digital citizens, e-government transformation, and digital business ecosystems across Cambodia.',
    documentNumber: 'SNEC/2021/DEPF-01',
    issuingAuthority: 'Supreme National Economic Council (SNEC)',
    documentType: 'National Policy',
    categorySlug: 'government-publications',
    subcategorySlug: 'national-policies',
    language: 'bilingual',
    issueDate: '2021-05-24',
    effectiveDate: '2021-06-01',
    originalSourceUrl: 'https://mef.gov.kh',
    sourceOrigin: 'official',
    licenseNote: 'Royal Government of Cambodia public policy publication.',
    verificationStatus: 'verified',
    legalStatus: 'active',
    publicationStatus: 'published',
    isFeatured: true,
    downloadCount: 221,
    tagSlugs: ['national-policy', 'digital-economy'],
    outline: [
      'Section 1: Vision & Five-Stage Digital Transformation Roadmap',
      'Section 2: Digital Infrastructure & Cybersecurity Trust Foundations',
      'Section 3: Digital Citizenship & National STEM Talent Pipeline',
      'Section 4: Digital Government Services & Interoperability Standards',
    ],
  },
  {
    titleKm: 'គោលការណ៍ណែនាំផែនការយុទ្ធសាស្ត្រវិស័យអប់រំ ២០២៤-២០២៨',
    titleEn: 'Education Strategic Plan (ESP) 2024–2028 Overview',
    descriptionKm:
      'របាយការណ៍ និងគោលការណ៍ណែនាំរបស់ក្រសួងអប់រំ យុវជន និងកីឡា ស្តីពីគុណភាពអប់រំ ការអភិវឌ្ឍគ្រូបង្រៀន និងឧត្តមសិក្សា។',
    descriptionEn:
      'Ministry of Education, Youth and Sport strategic plan outlining curriculum modernization, digital classrooms, teacher standards, and higher education governance.',
    documentNumber: 'MoEYS/ESP/2024-28',
    issuingAuthority: 'Ministry of Education, Youth and Sport (MoEYS)',
    documentType: 'Ministry Publication',
    categorySlug: 'government-publications',
    subcategorySlug: 'ministry-publications',
    language: 'en',
    issueDate: '2024-02-15',
    effectiveDate: '2024-02-15',
    originalSourceUrl: 'https://www.moeys.gov.kh',
    sourceOrigin: 'official',
    licenseNote: 'Public Ministry publication distributed for educational access.',
    verificationStatus: 'verified',
    legalStatus: 'unknown',
    publicationStatus: 'published',
    isFeatured: false,
    downloadCount: 165,
    tagSlugs: ['national-policy', 'higher-education'],
    outline: [
      'Part 1: Sector Performance Review & Learning Outcomes',
      'Part 2: Digital Learning Integration & School-Based Management',
      'Part 3: Higher Education Research Capacity & Accreditation',
      'Part 4: Monitoring & Evaluation Key Performance Indicators',
    ],
  },
  {
    titleKm: 'មេរៀនគណនេយ្យហិរញ្ញវត្ថុ និងស្តង់ដារ CIFRS សម្រាប់សហគ្រាសធុនតូច និងមធ្យម',
    titleEn: 'Financial Accounting & CIFRS for SMEs — University Lecture Notes',
    descriptionKm:
      'មេរៀនសាកលវិទ្យាល័យពេញលេញស្តីពីវដ្តគណនេយ្យ របាយការណ៍ហិរញ្ញវត្ថុ និងការអនុវត្តស្តង់ដារ CIFRS នៅកម្ពុជា។',
    descriptionEn:
      'Structured undergraduate lecture compendium covering double-entry accounting, financial statement preparation, cash flow analysis, and CIFRS for SMEs compliance in Cambodia.',
    documentNumber: 'EDU-ACC-2025-01',
    issuingAuthority: 'Cambodia Accounting & Finance Academic Consortium',
    documentType: 'Lecture Notes',
    categorySlug: 'education-learning',
    subcategorySlug: 'accounting-edu',
    language: 'en',
    issueDate: '2025-01-12',
    effectiveDate: null,
    originalSourceUrl: null,
    sourceOrigin: 'secondary',
    licenseNote: 'Open Academic License (CC BY-NC 4.0) for non-commercial student use.',
    verificationStatus: 'verified',
    legalStatus: 'unknown',
    publicationStatus: 'published',
    isFeatured: true,
    downloadCount: 310,
    tagSlugs: ['higher-education', 'accounting-cifrs'],
    outline: [
      'Module 1: Conceptual Framework & Cambodian Accounting Law Context',
      'Module 2: Trial Balance, Adjusting Entries & Accrual Principles',
      'Module 3: Statement of Financial Position & Comprehensive Income',
      'Module 4: Practical Case Studies with KHR/USD Dual-Currency Ledger Entries',
    ],
  },
  {
    titleKm: 'មូលដ្ឋានគ្រឹះម៉ាក្រូសេដ្ឋកិច្ច និងការអភិវឌ្ឍសេដ្ឋកិច្ចកម្ពុជា',
    titleEn: 'Principles of Macroeconomics & Cambodian Economic Development',
    descriptionKm:
      'ឯកសារសិក្សាសម្រាប់និស្សិតសេដ្ឋកិច្ចស្តីពីផលិតផលក្នុងស្រុកសរុប អតិផរណា គោលនយោបាយរូបិយវត្ថុ និងពាណិជ្ជកម្មអាស៊ាន។',
    descriptionEn:
      'University study textbook examining GDP growth drivers, inflation dynamics, National Bank of Cambodia monetary instruments, and ASEAN trade integration.',
    documentNumber: 'EDU-ECO-2024-08',
    issuingAuthority: 'Faculty of Economics & Business Studies',
    documentType: 'Textbook',
    categorySlug: 'education-learning',
    subcategorySlug: 'economics',
    language: 'bilingual',
    issueDate: '2024-09-01',
    effectiveDate: null,
    originalSourceUrl: null,
    sourceOrigin: 'secondary',
    licenseNote: 'Academic sharing permission granted by contributing lecturers.',
    verificationStatus: 'verified',
    legalStatus: 'unknown',
    publicationStatus: 'published',
    isFeatured: false,
    downloadCount: 184,
    tagSlugs: ['higher-education', 'economics'],
    outline: [
      'Unit 1: Measuring National Output & Sectoral Structure of Cambodia',
      'Unit 2: Fiscal Policy, Public Investment & Revenue Mobilization',
      'Unit 3: Dollarization, Bakong Digital Payments & Monetary Policy',
      'Unit 4: Review Exercises & Semester Examination Practice Questions',
    ],
  },
  {
    titleKm: 'សៀវភៅណែនាំប្រតិបត្តិការធនធានមនុស្ស និងការរៀបចំបទបញ្ជាផ្ទៃក្នុងក្រុមហ៊ុន',
    titleEn: 'Cambodia HR Compliance & Internal Work Rules Playbook',
    descriptionKm:
      'គំរូ និងការណែនាំអនុវត្តជាក់ស្តែងសម្រាប់អ្នកគ្រប់គ្រងធនធានមនុស្សក្នុងការរៀបចំបទបញ្ជាផ្ទៃក្នុង ការចុះបញ្ជីការងារ និងការវាយតម្លៃការងារ។',
    descriptionEn:
      'Practical HR playbook covering mandatory Internal Work Rules registration with MLVT, onboarding checklists, performance appraisal frameworks, and payroll documentation.',
    documentNumber: 'PRO-HRM-2025-04',
    issuingAuthority: 'Cambodia People & HR Practice Network',
    documentType: 'Professional Guide',
    categorySlug: 'professional-resources',
    subcategorySlug: 'hr-management',
    language: 'bilingual',
    issueDate: '2025-03-10',
    effectiveDate: null,
    originalSourceUrl: null,
    sourceOrigin: 'secondary',
    licenseNote: 'Secondary professional reference — cross-check statutory filings with MLVT.',
    verificationStatus: 'verified',
    legalStatus: 'unknown',
    publicationStatus: 'published',
    isFeatured: true,
    downloadCount: 276,
    tagSlugs: ['hr-compliance', 'leadership'],
    outline: [
      'Part 1: Mandatory Labour Compliance Calendar for Cambodian Employers',
      'Part 2: Structuring & Registering Internal Work Rules (8+ Employees)',
      'Part 3: Leave Tracking, Attendance Logs & Disciplinary Due Process',
      'Part 4: Competency-Based Learning & Development (L&D) Matrix',
    ],
  },
  {
    titleKm: 'ស្តង់ដារប្រតិបត្តិការលក់រាយ និងសេវាកម្មម្ហូបអាហារ (SOP)',
    titleEn: 'Retail & Food & Beverage Operations Excellence Manual (SOP)',
    descriptionKm:
      'ឯកសារណែនាំប្រតិបត្តិការប្រចាំថ្ងៃ ការគ្រប់គ្រងស្តុក ស្តង់ដារសុវត្ថិភាពចំណីអាហារ និងបទពិសោធន៍សេវាកម្មអតិថិជន។',
    descriptionEn:
      'Standard operating procedures for retail store and F&B outlet managers covering opening/closing routines, inventory shrinkage control, food hygiene, and service recovery.',
    documentNumber: 'PRO-OPS-2025-02',
    issuingAuthority: 'Hospitality & Retail Operations Guild',
    documentType: 'Operations Manual',
    categorySlug: 'professional-resources',
    subcategorySlug: 'retail-fb-ops',
    language: 'en',
    issueDate: '2025-02-20',
    effectiveDate: null,
    originalSourceUrl: null,
    sourceOrigin: 'secondary',
    licenseNote: 'Open professional training resource.',
    verificationStatus: 'verified',
    legalStatus: 'unknown',
    publicationStatus: 'published',
    isFeatured: false,
    downloadCount: 147,
    tagSlugs: ['hospitality-fb', 'leadership'],
    outline: [
      'Section 1: Daily Store & Kitchen Shift Readiness Checklists',
      'Section 2: Food Costing, Portion Control & Waste Reduction KPIs',
      'Section 3: Guest Experience & Service Recovery Protocols',
      'Section 4: Team Coaching & Monthly Store Audit Scorecard',
    ],
  },
  {
    titleKm: 'មេរៀនរចនាសម្ព័ន្ធទិន្នន័យ និងសន្តិសុខសាយប័រកម្រិតដំបូង',
    titleEn: 'Data Structures & Cybersecurity Fundamentals (Pending Community Submission)',
    descriptionKm:
      'ឯកសារមេរៀនដែលសមាជិកដាក់ស្នើសម្រាប់ការត្រួតពិនិត្យអនុម័ត មុនពេលផ្សព្វផ្សាយជាសាធារណៈ។',
    descriptionEn:
      'Community-submitted computer science study notes covering algorithms, secure web authentication, and OWASP fundamentals awaiting moderator verification.',
    documentNumber: 'SUB-IT-2026-09',
    issuingAuthority: 'Phnom Penh IT Student Chapter',
    documentType: 'Lecture Notes',
    categorySlug: 'education-learning',
    subcategorySlug: 'information-technology',
    language: 'en',
    issueDate: '2026-01-05',
    effectiveDate: null,
    originalSourceUrl: null,
    sourceOrigin: 'secondary',
    licenseNote: 'Submitted by member for educational sharing.',
    verificationStatus: 'pending',
    legalStatus: 'unknown',
    publicationStatus: 'pending',
    isFeatured: false,
    downloadCount: 0,
    tagSlugs: ['higher-education', 'digital-economy'],
    outline: [
      'Lecture 1: Arrays, Linked Lists, Trees & Algorithmic Complexity',
      'Lecture 2: Cryptographic Hashing, HTTPS & Password Storage',
      'Lecture 3: Parameterized SQL Queries & Access Control Patterns',
    ],
  },
  {
    titleKm: 'សេចក្តីព្រាងសៀវភៅណែនាំបរិវត្តកម្មឌីជីថលសម្រាប់សហគ្រាសកម្ពុជា',
    titleEn: 'Digital Transformation Blueprint for Cambodian SMEs (Draft)',
    descriptionKm:
      'សេចក្តីព្រាងផ្ទៃក្នុងរបស់ក្រុមការងារគ្រប់គ្រងសម្រាប់ពិនិត្យមុនផ្សព្វផ្សាយ។',
    descriptionEn:
      'Internal administrative draft outlining cloud ERP adoption, e-invoicing readiness, and staff digital upskilling pathways for Cambodian enterprises.',
    documentNumber: 'PRO-DIG-2026-DRAFT',
    issuingAuthority: 'EduShare Research Desk',
    documentType: 'Whitepaper',
    categorySlug: 'professional-resources',
    subcategorySlug: 'digital-transformation',
    language: 'bilingual',
    issueDate: '2026-02-01',
    effectiveDate: null,
    originalSourceUrl: null,
    sourceOrigin: 'secondary',
    licenseNote: 'Internal draft — not yet published for members.',
    verificationStatus: 'unverified',
    legalStatus: 'unknown',
    publicationStatus: 'draft',
    isFeatured: false,
    downloadCount: 0,
    tagSlugs: ['digital-economy', 'leadership'],
    outline: [
      'Phase 1: Assessing Digital Maturity & Core Process Bottlenecks',
      'Phase 2: Cloud Collaboration & Document Governance Architecture',
      'Phase 3: Cybersecurity Hygiene & Change Management',
    ],
  },
];

async function runSeed(): Promise<void> {
  // 1. Seed Roles (idempotent)
  for (const r of DEFAULT_ROLES) {
    await db.insert(roles).values(r).onConflictDoNothing();
  }

  // 2. Seed Site Settings (idempotent)
  for (const s of DEFAULT_SETTINGS) {
    await db.insert(siteSettings).values(s).onConflictDoNothing();
  }

  // 3. Ensure non-loginable system editorial curator & sample contributor profiles exist
  // Note: No hardcoded passwords are ever stored in source code. The platform owner
  // (EDUSHARE_SUPER_ADMIN_EMAIL) receives Super Admin automatically upon Google Sign-In or registration.
  const curatorEmail = 'curator@edushare.edu.kh';

  let [curator] = await db
    .select()
    .from(profiles)
    .where(eq(profiles.email, curatorEmail))
    .limit(1);

  if (!curator) {
    const [inserted] = await db
      .insert(profiles)
      .values({
        email: curatorEmail,
        fullName: 'EduShare Editorial Desk',
        passwordHash: null,
        emailVerified: true,
        preferredLocale: 'km',
        accountStatus: 'active',
        organization: 'EduShare Cambodia',
        jobTitle: 'Official Catalog Curator',
      })
      .onConflictDoNothing()
      .returning();
    curator = inserted;
    if (!curator) {
      [curator] = await db
        .select()
        .from(profiles)
        .where(eq(profiles.email, curatorEmail))
        .limit(1);
    }
  }

  const [adminRole] = await db
    .select()
    .from(roles)
    .where(eq(roles.code, 'admin'))
    .limit(1);
  if (curator && adminRole) {
    await db
      .insert(userRoles)
      .values({ userId: curator.id, roleId: adminRole.id })
      .onConflictDoNothing();
  }

  // Non-loginable sample community contributor profile for the seeded pending moderation item
  const contributorEmail = 'researcher@edushare.edu.kh';
  let [memberProfile] = await db
    .select()
    .from(profiles)
    .where(eq(profiles.email, contributorEmail))
    .limit(1);
  if (!memberProfile) {
    const [inserted] = await db
      .insert(profiles)
      .values({
        email: contributorEmail,
        fullName: 'Sokha Chann',
        passwordHash: null,
        emailVerified: true,
        preferredLocale: 'km',
        accountStatus: 'active',
        organization: 'Royal University of Law and Economics',
        jobTitle: 'Graduate Researcher',
      })
      .onConflictDoNothing()
      .returning();
    memberProfile = inserted;
    if (!memberProfile) {
      [memberProfile] = await db
        .select()
        .from(profiles)
        .where(eq(profiles.email, contributorEmail))
        .limit(1);
    }
  }
  const [memberRole] = await db.select().from(roles).where(eq(roles.code, 'member')).limit(1);
  if (memberProfile && memberRole) {
    await db
      .insert(userRoles)
      .values({ userId: memberProfile.id, roleId: memberRole.id })
      .onConflictDoNothing();
  }

  // 4. Seed Categories & Subcategories (idempotent)
  const categoryIdBySlug = new Map<string, string>();
  const categoryNameEnBySlug = new Map<string, string>();

  for (const main of MAIN_CATEGORIES) {
    await db
      .insert(categories)
      .values({
        parentId: null,
        slug: main.slug,
        nameKm: main.nameKm,
        nameEn: main.nameEn,
        descriptionKm: main.descriptionKm,
        descriptionEn: main.descriptionEn,
        icon: main.icon,
        sortOrder: main.sortOrder,
        isActive: true,
      })
      .onConflictDoNothing();

    const [parentRow] = await db
      .select()
      .from(categories)
      .where(eq(categories.slug, main.slug))
      .limit(1);
    if (!parentRow) continue;
    categoryIdBySlug.set(main.slug, parentRow.id);
    categoryNameEnBySlug.set(main.slug, parentRow.nameEn);

    for (let idx = 0; idx < main.subcategories.length; idx++) {
      const sub = main.subcategories[idx];
      await db
        .insert(categories)
        .values({
          parentId: parentRow.id,
          slug: sub.slug,
          nameKm: sub.nameKm,
          nameEn: sub.nameEn,
          icon: 'FileText',
          sortOrder: idx + 1,
          isActive: true,
        })
        .onConflictDoNothing();
      const [subRow] = await db
        .select()
        .from(categories)
        .where(eq(categories.slug, sub.slug))
        .limit(1);
      if (subRow) {
        categoryIdBySlug.set(sub.slug, subRow.id);
      }
    }
  }

  // 5. Seed Tags (idempotent)
  const tagIdBySlug = new Map<string, string>();
  for (const t of DEFAULT_TAGS) {
    await db.insert(tags).values(t).onConflictDoNothing();
    const [row] = await db.select().from(tags).where(eq(tags.slug, t.slug)).limit(1);
    if (row) tagIdBySlug.set(t.slug, row.id);
  }

  // 6. Seed Sample Documents & Authentic Vault PDFs if documents table is empty
  const [{ value: existingDocCount }] = await db.select({ value: count() }).from(documents);
  if (Number(existingDocCount) === 0 && curator) {
    for (const item of SEED_DOCUMENTS) {
      const categoryId = categoryIdBySlug.get(item.categorySlug);
      if (!categoryId) continue;
      const subcategoryId = categoryIdBySlug.get(item.subcategorySlug) ?? null;

      const pdfBuffer = await generateInstitutionalPdfBuffer({
        titleEn: item.titleEn,
        documentNumber: item.documentNumber,
        issuingAuthority: item.issuingAuthority,
        documentType: item.documentType,
        categoryEn: categoryNameEnBySlug.get(item.categorySlug) || item.categorySlug,
        language: item.language,
        issueDate: item.issueDate,
        effectiveDate: item.effectiveDate,
        verificationStatus: item.verificationStatus,
        legalStatus: item.legalStatus,
        sourceOrigin: item.sourceOrigin,
        descriptionEn: item.descriptionEn,
        outline: item.outline,
      });

      const stored = await savePrivateFile(pdfBuffer, 'pdf');
      const isPendingSubmission = item.publicationStatus === 'pending';
      const uploaderId = isPendingSubmission && memberProfile ? memberProfile.id : curator.id;

      const [docRow] = await db
        .insert(documents)
        .values({
          titleKm: item.titleKm,
          titleEn: item.titleEn,
          descriptionKm: item.descriptionKm,
          descriptionEn: item.descriptionEn,
          documentNumber: item.documentNumber,
          issuingAuthority: item.issuingAuthority,
          documentType: item.documentType,
          categoryId,
          subcategoryId,
          language: item.language,
          issueDate: item.issueDate,
          effectiveDate: item.effectiveDate,
          originalSourceUrl: item.originalSourceUrl,
          sourceOrigin: item.sourceOrigin,
          licenseNote: item.licenseNote,
          verificationStatus: item.verificationStatus,
          legalStatus: item.legalStatus,
          publicationStatus: item.publicationStatus,
          isFeatured: item.isFeatured,
          currentVersionNumber: 1,
          currentFileFormat: 'pdf',
          currentFileSizeBytes: stored.sizeBytes,
          downloadCount: item.downloadCount,
          uploadedBy: uploaderId,
          verifiedBy: item.verificationStatus === 'verified' ? curator.id : null,
          verifiedAt: item.verificationStatus === 'verified' ? new Date() : null,
        })
        .returning();

      const safeFilename = `${item.documentNumber?.replace(/[^a-zA-Z0-9-_]/g, '_') || 'document'}.pdf`;

      await db.insert(documentVersions).values({
        documentId: docRow.id,
        versionNumber: 1,
        storageKey: stored.storageKey,
        originalFilename: safeFilename,
        mimeType: 'application/pdf',
        fileFormat: 'pdf',
        fileSizeBytes: stored.sizeBytes,
        sha256Checksum: stored.sha256,
        changeNotes: 'Initial verified edition uploaded to EduShare private vault.',
        uploadedBy: uploaderId,
      });

      for (const slug of item.tagSlugs) {
        const tagId = tagIdBySlug.get(slug);
        if (tagId) {
          await db
            .insert(documentTags)
            .values({ documentId: docRow.id, tagId })
            .onConflictDoNothing();
        }
      }

      if (isPendingSubmission && memberProfile) {
        await db.insert(documentSubmissions).values({
          documentId: docRow.id,
          submittedBy: memberProfile.id,
          status: 'pending',
          submissionNotes:
            'Compiled from our undergraduate Computer Science seminar notes for Khmer & English IT learners.',
        });
      }
    }

    await db.insert(auditLogs).values({
      actorId: curator.id,
      actorEmail: curator.email,
      action: 'SYSTEM_SEED_COMPLETED',
      entityType: 'system',
      entityId: 'initial_catalog',
      metadataJson: { seededDocuments: SEED_DOCUMENTS.length, categories: MAIN_CATEGORIES.length },
    });
  } else {
    // Ensure vault files still exist on disk if container disk was reset
    const existingVersions = await db.select().from(documentVersions);
    for (const ver of existingVersions) {
      const exists = await privateFileExists(ver.storageKey);
      if (!exists && ver.fileFormat === 'pdf') {
        const [docRow] = await db
          .select()
          .from(documents)
          .where(eq(documents.id, ver.documentId))
          .limit(1);
        if (docRow) {
          const pdfBuffer = await generateInstitutionalPdfBuffer({
            titleEn: docRow.titleEn,
            documentNumber: docRow.documentNumber,
            issuingAuthority: docRow.issuingAuthority,
            documentType: docRow.documentType,
            categoryEn: 'EduShare Reference Archive',
            language: docRow.language,
            issueDate: docRow.issueDate,
            effectiveDate: docRow.effectiveDate,
            verificationStatus: docRow.verificationStatus,
            legalStatus: docRow.legalStatus,
            sourceOrigin: docRow.sourceOrigin,
            descriptionEn: docRow.descriptionEn,
            outline: [
              'Section 1: Overview and Scope',
              'Section 2: Core Provisions and Reference Material',
              'Section 3: Institutional Governance & Source Attribution',
            ],
          });
          const restored = await savePrivateFile(pdfBuffer, 'pdf');
          await db
            .update(documentVersions)
            .set({
              storageKey: restored.storageKey,
              fileSizeBytes: restored.sizeBytes,
              sha256Checksum: restored.sha256,
            })
            .where(eq(documentVersions.id, ver.id));
        }
      }
    }
  }
}

export async function ensureSeedData(): Promise<void> {
  if (!globalThis._edushareSeedPromise) {
    globalThis._edushareSeedPromise = runSeed().catch((err) => {
      globalThis._edushareSeedPromise = undefined;
      console.error('EduShare seed initialization failed:', err);
      throw err;
    });
  }
  return globalThis._edushareSeedPromise;
}
