import { asc, isNull } from 'drizzle-orm';
import { NextResponse } from 'next/server';
import { db } from '../../../../src/db/index.ts';
import { categories } from '../../../../src/db/schema.ts';
import { ensureSeedData } from '../../../../src/db/seed.ts';

/**
 * Public overview exposes ONLY the four high-level category descriptions.
 * Protected document titles, counts, files, and metadata are strictly excluded.
 */
export async function GET() {
  try {
    await ensureSeedData();
    const mainCategories = await db
      .select({
        id: categories.id,
        slug: categories.slug,
        nameKm: categories.nameKm,
        nameEn: categories.nameEn,
        descriptionKm: categories.descriptionKm,
        descriptionEn: categories.descriptionEn,
        icon: categories.icon,
      })
      .from(categories)
      .where(isNull(categories.parentId))
      .orderBy(asc(categories.sortOrder));

    return NextResponse.json({ categories: mainCategories });
  } catch (error) {
    console.error('GET /api/public/overview error:', error);
    return NextResponse.json({ error: 'Unable to load public overview.' }, { status: 500 });
  }
}
