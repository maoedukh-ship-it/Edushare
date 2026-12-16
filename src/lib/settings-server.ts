import { db } from '../db/index.ts';
import { siteSettings } from '../db/schema.ts';

export interface PlatformSettings {
  maxFileSizeMb: number;
  maxFilesPerUpload: number;
  signedUrlTtlSeconds: number;
  allowedFormats: Array<'pdf' | 'docx' | 'xlsx' | 'pptx'>;
  requireEmailVerification: boolean;
  maintenanceMode: boolean;
}

export const DEFAULT_PLATFORM_SETTINGS: PlatformSettings = {
  maxFileSizeMb: 25,
  maxFilesPerUpload: 5,
  signedUrlTtlSeconds: 60,
  allowedFormats: ['pdf', 'docx', 'xlsx', 'pptx'],
  requireEmailVerification: true,
  maintenanceMode: false,
};

export async function getPlatformSettings(): Promise<PlatformSettings> {
  try {
    const rows = await db.select().from(siteSettings);
    const map = new Map<string, unknown>(rows.map((r) => [r.key, r.valueJson]));
    return {
      maxFileSizeMb: Number(map.get('maxFileSizeMb') ?? DEFAULT_PLATFORM_SETTINGS.maxFileSizeMb),
      maxFilesPerUpload: Number(
        map.get('maxFilesPerUpload') ?? DEFAULT_PLATFORM_SETTINGS.maxFilesPerUpload,
      ),
      signedUrlTtlSeconds: Number(
        map.get('signedUrlTtlSeconds') ?? DEFAULT_PLATFORM_SETTINGS.signedUrlTtlSeconds,
      ),
      allowedFormats: Array.isArray(map.get('allowedFormats'))
        ? (map.get('allowedFormats') as PlatformSettings['allowedFormats'])
        : DEFAULT_PLATFORM_SETTINGS.allowedFormats,
      requireEmailVerification: Boolean(
        map.get('requireEmailVerification') ?? DEFAULT_PLATFORM_SETTINGS.requireEmailVerification,
      ),
      maintenanceMode: Boolean(
        map.get('maintenanceMode') ?? DEFAULT_PLATFORM_SETTINGS.maintenanceMode,
      ),
    };
  } catch (error) {
    console.error('Failed to read site_settings:', error);
    return DEFAULT_PLATFORM_SETTINGS;
  }
}
