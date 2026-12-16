import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import { PRIVATE_VAULT_DIR, resolveVaultPath, type SupportedFormat } from './security.ts';

export async function ensureVaultDir(): Promise<void> {
  await fs.mkdir(PRIVATE_VAULT_DIR, { recursive: true });
}

export async function savePrivateFile(
  buffer: Buffer,
  format: SupportedFormat,
): Promise<{ storageKey: string; sizeBytes: number; sha256: string }> {
  await ensureVaultDir();
  const year = String(new Date().getFullYear());
  const folder = path.join(PRIVATE_VAULT_DIR, year);
  await fs.mkdir(folder, { recursive: true });
  const fileId = crypto.randomUUID();
  const storageKey = `${year}/${fileId}.${format}`;
  const fullPath = resolveVaultPath(storageKey);
  await fs.writeFile(fullPath, buffer);
  const sha256 = crypto.createHash('sha256').update(buffer).digest('hex');
  return {
    storageKey,
    sizeBytes: buffer.length,
    sha256,
  };
}

export async function readPrivateFile(storageKey: string): Promise<Buffer> {
  const fullPath = resolveVaultPath(storageKey);
  return fs.readFile(fullPath);
}

export async function privateFileExists(storageKey: string): Promise<boolean> {
  try {
    const fullPath = resolveVaultPath(storageKey);
    await fs.access(fullPath);
    return true;
  } catch {
    return false;
  }
}

export async function getVaultStorageUsageBytes(): Promise<number> {
  try {
    await ensureVaultDir();
    let total = 0;
    const walk = async (dir: string) => {
      const entries = await fs.readdir(dir, { withFileTypes: true });
      for (const entry of entries) {
        const entryPath = path.join(dir, entry.name);
        if (entry.isDirectory()) {
          await walk(entryPath);
        } else if (entry.isFile()) {
          const stat = await fs.stat(entryPath);
          total += stat.size;
        }
      }
    };
    await walk(PRIVATE_VAULT_DIR);
    return total;
  } catch {
    return 0;
  }
}

function toAsciiSafe(input: string): string {
  // Standard PDF Helvetica supports WinAnsi; strip non-WinAnsi characters safely for PDF preview text
  return input
    .replace(/[^\x20-\x7E\u00A0-\u00FF]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function wrapText(text: string, maxChars: number): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let current = '';
  for (const word of words) {
    if (!current) {
      current = word;
    } else if ((current + ' ' + word).length <= maxChars) {
      current += ' ' + word;
    } else {
      lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines;
}

/**
 * Generates an authentic, clean multi-section institutional PDF document
 * stored in EduShare's private vault for seeded reference documents.
 */
export async function generateInstitutionalPdfBuffer(doc: {
  titleEn: string;
  documentNumber?: string | null;
  issuingAuthority?: string | null;
  documentType: string;
  categoryEn: string;
  language: string;
  issueDate?: string | null;
  effectiveDate?: string | null;
  verificationStatus: string;
  legalStatus: string;
  sourceOrigin: string;
  descriptionEn: string;
  outline: string[];
}): Promise<Buffer> {
  const pdf = await PDFDocument.create();
  pdf.setTitle(toAsciiSafe(doc.titleEn));
  pdf.setAuthor('EduShare Digital Library — Cambodia');
  pdf.setCreator('EduShare Institutional Publishing Engine');

  const fontBold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const fontReg = await pdf.embedFont(StandardFonts.Helvetica);
  const fontMono = await pdf.embedFont(StandardFonts.Courier);

  const page = pdf.addPage([595.28, 841.89]); // A4
  const { width, height } = page.getSize();

  const navy = rgb(16 / 255, 39 / 255, 70 / 255); // #102746
  const blue = rgb(37 / 255, 99 / 255, 235 / 255); // #2563EB
  const slate = rgb(71 / 255, 85 / 255, 105 / 255);
  const border = rgb(226 / 255, 232 / 255, 240 / 255);
  const softBg = rgb(244 / 255, 247 / 255, 251 / 255);

  // Institutional Top Header Band
  page.drawRectangle({ x: 0, y: height - 92, width, height: 92, color: navy });
  page.drawText('EDUSHARE CAMBODIA  |  DIGITAL DOCUMENT ARCHIVE', {
    x: 48,
    y: height - 38,
    size: 10,
    font: fontBold,
    color: rgb(191 / 255, 219 / 255, 254 / 255),
  });
  page.drawText(toAsciiSafe(doc.categoryEn.toUpperCase()), {
    x: 48,
    y: height - 62,
    size: 13,
    font: fontBold,
    color: rgb(1, 1, 1),
  });
  if (doc.documentNumber) {
    page.drawText(`Ref: ${toAsciiSafe(doc.documentNumber)}`, {
      x: width - 220,
      y: height - 60,
      size: 10,
      font: fontMono,
      color: rgb(226 / 255, 232 / 255, 240 / 255),
    });
  }

  // Title Block
  let cursorY = height - 135;
  const titleLines = wrapText(toAsciiSafe(doc.titleEn), 56);
  for (const line of titleLines) {
    page.drawText(line, { x: 48, y: cursorY, size: 18, font: fontBold, color: navy });
    cursorY -= 24;
  }

  cursorY -= 8;
  page.drawLine({
    start: { x: 48, y: cursorY },
    end: { x: width - 48, y: cursorY },
    thickness: 1.5,
    color: blue,
  });

  // Governance Metadata Box
  cursorY -= 24;
  const metaBoxHeight = 114;
  page.drawRectangle({
    x: 48,
    y: cursorY - metaBoxHeight + 14,
    width: width - 96,
    height: metaBoxHeight,
    color: softBg,
    borderColor: border,
    borderWidth: 1,
  });

  const leftMeta = [
    ['Issuing Authority:', toAsciiSafe(doc.issuingAuthority || 'EduShare Academic Curators')],
    ['Document Type:', toAsciiSafe(doc.documentType)],
    ['Source Origin:', doc.sourceOrigin === 'official' ? 'Official Publication' : 'Secondary / Study Reference'],
    ['Document Language:', doc.language.toUpperCase()],
  ];
  const rightMeta = [
    ['Issue Date:', doc.issueDate || 'Not Specified'],
    ['Effective Date:', doc.effectiveDate || 'Not Specified'],
    ['Verification:', doc.verificationStatus.toUpperCase()],
    ['Legal Status:', doc.legalStatus.toUpperCase()],
  ];

  let metaY = cursorY - 6;
  for (let i = 0; i < leftMeta.length; i++) {
    page.drawText(leftMeta[i][0], { x: 62, y: metaY, size: 9, font: fontBold, color: slate });
    page.drawText(leftMeta[i][1].slice(0, 36), { x: 158, y: metaY, size: 9, font: fontReg, color: navy });
    page.drawText(rightMeta[i][0], { x: 345, y: metaY, size: 9, font: fontBold, color: slate });
    page.drawText(rightMeta[i][1], { x: 430, y: metaY, size: 9, font: fontMono, color: navy });
    metaY -= 22;
  }

  // Executive Summary
  cursorY = cursorY - metaBoxHeight - 16;
  page.drawText('Executive Summary & Scope', {
    x: 48,
    y: cursorY,
    size: 12,
    font: fontBold,
    color: navy,
  });
  cursorY -= 18;
  const descLines = wrapText(toAsciiSafe(doc.descriptionEn), 84);
  for (const line of descLines) {
    page.drawText(line, { x: 48, y: cursorY, size: 10.5, font: fontReg, color: slate });
    cursorY -= 16;
  }

  // Document Structure / Key Provisions
  cursorY -= 14;
  page.drawText('Key Chapters & Reference Provisions', {
    x: 48,
    y: cursorY,
    size: 12,
    font: fontBold,
    color: navy,
  });
  cursorY -= 20;

  for (let i = 0; i < doc.outline.length; i++) {
    const item = `${String(i + 1).padStart(2, '0')}.  ${toAsciiSafe(doc.outline[i])}`;
    const wrapped = wrapText(item, 82);
    for (const line of wrapped) {
      if (cursorY < 110) break;
      page.drawText(line, { x: 56, y: cursorY, size: 10, font: fontReg, color: navy });
      cursorY -= 16;
    }
    cursorY -= 6;
  }

  // Footer Notice
  page.drawLine({
    start: { x: 48, y: 74 },
    end: { x: width - 48, y: 74 },
    thickness: 0.75,
    color: border,
  });
  page.drawText(
    'EduShare Cambodia — Authenticated Private Vault Distribution. Always verify statutory updates against the Official Gazette.',
    { x: 48, y: 54, size: 8, font: fontReg, color: slate },
  );
  page.drawText('Page 1 of 1  |  Knowledge for Everyone', {
    x: 48,
    y: 40,
    size: 8,
    font: fontMono,
    color: slate,
  });

  const bytes = await pdf.save();
  return Buffer.from(bytes);
}
