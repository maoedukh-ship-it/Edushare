import { en } from './en.ts';
import { km } from './km.ts';
import type { Dictionary, Locale } from './types.ts';

export type { Dictionary, Locale };

export const SUPPORTED_LOCALES: Locale[] = ['km', 'en'];
export const DEFAULT_LOCALE: Locale = 'km';

export function normalizeLocale(input: string | undefined | null): Locale {
  return input === 'en' ? 'en' : 'km';
}

export function getDictionary(locale: Locale): Dictionary {
  return locale === 'en' ? en : km;
}

export function pickLocalized(
  locale: Locale,
  kmText: string | null | undefined,
  enText: string | null | undefined,
): string {
  if (locale === 'en') {
    return enText || kmText || '';
  }
  return kmText || enText || '';
}

export function formatBytes(bytes: number): string {
  if (!bytes || bytes <= 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB'];
  const i = Math.min(units.length - 1, Math.floor(Math.log(bytes) / Math.log(1024)));
  const value = bytes / Math.pow(1024, i);
  return `${value >= 10 || i === 0 ? value.toFixed(0) : value.toFixed(1)} ${units[i]}`;
}
