import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import {
  checkRateLimit,
  createSessionToken,
  createSignedDownloadToken,
  detectMagicByteFormat,
  hashOpaqueToken,
  hashPassword,
  PRIVATE_VAULT_DIR,
  resolveVaultPath,
  sanitizeExternalUrl,
  validateUploadedFile,
  verifyPassword,
  verifySessionToken,
  verifySignedDownloadToken,
} from './security';

test('scrypt password hashing verifies matching password and rejects wrong password', () => {
  const hash = hashPassword('CambodiaEdu#2026!');
  assert.ok(hash.startsWith('scrypt$'));
  assert.equal(verifyPassword('CambodiaEdu#2026!', hash), true);
  assert.equal(verifyPassword('WrongPassword123', hash), false);
  assert.equal(verifyPassword('CambodiaEdu#2026!', null), false);
  assert.equal(verifyPassword('CambodiaEdu#2026!', 'malformed-hash'), false);
});

test('opaque token hashing is deterministic SHA-256 hex', () => {
  const h1 = hashOpaqueToken('sample-token-abc');
  const h2 = hashOpaqueToken('sample-token-abc');
  const h3 = hashOpaqueToken('different-token');
  assert.equal(h1.length, 64);
  assert.equal(h1, h2);
  assert.notEqual(h1, h3);
});

test('session token signing verifies valid tokens and rejects tampered or expired tokens', () => {
  const token = createSessionToken('user-uuid-1', 'member@example.com', 300);
  const decoded = verifySessionToken(token);
  assert.ok(decoded);
  assert.equal(decoded.sub, 'user-uuid-1');
  assert.equal(decoded.email, 'member@example.com');

  // Tamper signature
  const tampered = `${token.slice(0, -4)}XXXX`;
  assert.equal(verifySessionToken(tampered), null);

  // Expired token
  const expired = createSessionToken('user-uuid-1', 'member@example.com', -10);
  assert.equal(verifySessionToken(expired), null);
});

test('60-second signed download token verifies valid payload and clamps TTL bounds', () => {
  const signed = createSignedDownloadToken(
    {
      docId: 'doc-123',
      versionId: 'ver-456',
      userId: 'usr-789',
      action: 'preview',
    },
    60,
  );
  assert.equal(signed.ttlSeconds, 60);
  const verified = verifySignedDownloadToken(signed.token);
  assert.ok(verified);
  assert.equal(verified.docId, 'doc-123');
  assert.equal(verified.action, 'preview');

  // Session token must not verify as download token
  const sessionTok = createSessionToken('usr-789', 'a@b.com');
  assert.equal(verifySignedDownloadToken(sessionTok), null);
});

test('magic-byte detection identifies valid PDF and OOXML documents and rejects spoofed files', () => {
  const pdfBuf = Buffer.from('%PDF-1.7\n1 0 obj\n<<>>\nendobj\n', 'utf8');
  assert.equal(detectMagicByteFormat(pdfBuf), 'pdf');

  const docxBuf = Buffer.concat([
    Buffer.from([0x50, 0x4b, 0x03, 0x04]),
    Buffer.from('dummy-zip-header word/document.xml', 'latin1'),
  ]);
  assert.equal(detectMagicByteFormat(docxBuf), 'docx');

  const xlsxBuf = Buffer.concat([
    Buffer.from([0x50, 0x4b, 0x03, 0x04]),
    Buffer.from('dummy-zip-header xl/workbook.xml', 'latin1'),
  ]);
  assert.equal(detectMagicByteFormat(xlsxBuf), 'xlsx');

  const pptxBuf = Buffer.concat([
    Buffer.from([0x50, 0x4b, 0x03, 0x04]),
    Buffer.from('dummy-zip-header ppt/slides/slide1.xml', 'latin1'),
  ]);
  assert.equal(detectMagicByteFormat(pptxBuf), 'pptx');

  // Spoofed HTML file disguised as .pdf
  const htmlSpoof = Buffer.from('<html><script>alert(1)</script></html>', 'utf8');
  assert.equal(detectMagicByteFormat(htmlSpoof), null);
  const resSpoof = validateUploadedFile(htmlSpoof, 'labour-law.pdf');
  assert.equal(resSpoof.ok, false);

  // Valid PDF with mismatched .docx extension rejected
  const resMismatch = validateUploadedFile(pdfBuf, 'wrong.docx');
  assert.equal(resMismatch.ok, false);

  // Oversized file rejected
  const resSize = validateUploadedFile(pdfBuf, 'law.pdf', { maxSizeBytes: 5 });
  assert.equal(resSize.ok, false);

  // Disabled format rejected
  const resPolicy = validateUploadedFile(docxBuf, 'notes.docx', { allowedFormats: ['pdf'] });
  assert.equal(resPolicy.ok, false);

  // Valid PDF passes and returns SHA-256 checksum
  const resValid = validateUploadedFile(pdfBuf, 'labour-law.pdf');
  assert.equal(resValid.ok, true);
  if (resValid.ok) {
    assert.equal(resValid.data.format, 'pdf');
    assert.equal(resValid.data.mimeType, 'application/pdf');
    assert.equal(resValid.data.sha256.length, 64);
  }
});

test('resolveVaultPath confines keys strictly inside private vault directory', () => {
  const safe = resolveVaultPath('2026/05/uuid-file.pdf');
  assert.ok(safe.startsWith(PRIVATE_VAULT_DIR + path.sep));

  assert.throws(() => resolveVaultPath('../../etc/passwd'), /Invalid storage path boundary/);
  assert.throws(() => resolveVaultPath('../next.config.ts'), /Invalid storage path boundary/);
});

test('sanitizeExternalUrl allows only http and https URLs', () => {
  assert.equal(sanitizeExternalUrl('https://www.mlvt.gov.kh/laws'), 'https://www.mlvt.gov.kh/laws');
  assert.equal(sanitizeExternalUrl('http://moeys.gov.kh'), 'http://moeys.gov.kh/');
  assert.equal(sanitizeExternalUrl('javascript:alert(1)'), null);
  assert.equal(sanitizeExternalUrl('data:text/html,<script>alert(1)</script>'), null);
  assert.equal(sanitizeExternalUrl(''), null);
});

test('rate limiter enforces window quota', () => {
  const key = `unit-test-${Date.now()}`;
  assert.equal(checkRateLimit(key, 2, 10_000).allowed, true);
  assert.equal(checkRateLimit(key, 2, 10_000).allowed, true);
  assert.equal(checkRateLimit(key, 2, 10_000).allowed, false);
});
