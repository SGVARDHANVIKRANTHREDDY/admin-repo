import test from 'node:test';
import assert from 'node:assert/strict';
import zlib from 'node:zlib';
import {
  deriveDisplayNameFromEmail,
  extractEmailsFromBuffer,
  sanitizeUploadedFileName,
} from './file-email-extractor';

function buildMinimalZip(files: { name: string; content: Buffer }[]): Buffer {
  const localParts: Buffer[] = [];
  const centralParts: Buffer[] = [];
  let offset = 0;

  for (const file of files) {
    const nameBuf = Buffer.from(file.name, 'utf8');
    const compressed = zlib.deflateRawSync(file.content);

    const localHeader = Buffer.alloc(30);
    localHeader.writeUInt32LE(0x04034b50, 0);
    localHeader.writeUInt16LE(20, 4);
    localHeader.writeUInt16LE(0, 6);
    localHeader.writeUInt16LE(8, 8); // Deflate
    localHeader.writeUInt16LE(0, 10);
    localHeader.writeUInt16LE(0, 12);
    localHeader.writeUInt32LE(0, 14);
    localHeader.writeUInt32LE(compressed.length, 18);
    localHeader.writeUInt32LE(file.content.length, 22);
    localHeader.writeUInt16LE(nameBuf.length, 26);
    localHeader.writeUInt16LE(0, 28);

    localParts.push(localHeader, nameBuf, compressed);

    const centralHeader = Buffer.alloc(46);
    centralHeader.writeUInt32LE(0x02014b50, 0);
    centralHeader.writeUInt16LE(20, 4);
    centralHeader.writeUInt16LE(20, 6);
    centralHeader.writeUInt16LE(0, 8);
    centralHeader.writeUInt16LE(8, 10);
    centralHeader.writeUInt16LE(0, 12);
    centralHeader.writeUInt16LE(0, 14);
    centralHeader.writeUInt32LE(0, 16);
    centralHeader.writeUInt32LE(compressed.length, 20);
    centralHeader.writeUInt32LE(file.content.length, 24);
    centralHeader.writeUInt16LE(nameBuf.length, 28);
    centralHeader.writeUInt16LE(0, 30);
    centralHeader.writeUInt16LE(0, 32);
    centralHeader.writeUInt16LE(0, 34);
    centralHeader.writeUInt16LE(0, 36);
    centralHeader.writeUInt32LE(0, 38);
    centralHeader.writeUInt32LE(offset, 42);

    centralParts.push(centralHeader, nameBuf);
    offset += localHeader.length + nameBuf.length + compressed.length;
  }

  const centralDir = Buffer.concat(centralParts);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(0, 4);
  eocd.writeUInt16LE(0, 6);
  eocd.writeUInt16LE(files.length, 8);
  eocd.writeUInt16LE(files.length, 10);
  eocd.writeUInt32LE(centralDir.length, 12);
  eocd.writeUInt32LE(offset, 16);
  eocd.writeUInt16LE(0, 20);

  return Buffer.concat([...localParts, centralDir, eocd]);
}

test('extractEmailsFromBuffer extracts and deduplicates emails from CSV, TXT, and HTML', () => {
  const csv = Buffer.from(
    'Name,Email,Org\nAlice,alice.smith@external.org,Acme\nBob,ALICE.SMITH@external.org,Acme\nCarol,<a href="mailto:carol@partner.io">Carol</a>,Partner\nLogo,icon@2x.png,Asset\n',
    'utf8',
  );
  const res = extractEmailsFromBuffer(csv, 'partners.csv');
  assert.equal(res.emails.length, 2);
  assert.deepEqual(
    res.emails.map((e) => e.email.toLowerCase()),
    ['alice.smith@external.org', 'carol@partner.io'],
  );
  assert.equal(deriveDisplayNameFromEmail('alice.smith@external.org'), 'Alice Smith');
});

test('extractEmailsFromBuffer extracts emails from compressed DOCX including split XML runs', () => {
  const docxXml = `<?xml version="1.0" encoding="UTF-8"?>
  <w:document><w:body>
    <w:p><w:r><w:t>dean.office</w:t></w:r><w:r><w:t>@university.edu</w:t></w:r></w:p>
    <w:p><w:r><w:t>Reach reviewer@industry-lab.com for feedback.</w:t></w:r></w:p>
  </w:body></w:document>`;
  const relsXml = `<Relationships><Relationship Target="mailto:sponsor@foundation.org"/></Relationships>`;
  const zipBuf = buildMinimalZip([
    { name: 'word/document.xml', content: Buffer.from(docxXml, 'utf8') },
    { name: 'word/_rels/document.xml.rels', content: Buffer.from(relsXml, 'utf8') },
  ]);

  const res = extractEmailsFromBuffer(zipBuf, 'faculty-list.docx');
  assert.equal(res.detectedFormat, 'Word Document (.docx)');
  assert.deepEqual(
    res.emails.map((e) => e.email).sort(),
    ['dean.office@university.edu', 'reviewer@industry-lab.com', 'sponsor@foundation.org'].sort(),
  );
});

test('extractEmailsFromBuffer extracts emails from PPTX slides', () => {
  const slideXml = `<p:sld><p:cSld><p:spTree><p:sp><p:txBody>
    <a:p><a:r><a:t>keynote.speaker@summit.org</a:t></a:r></a:p>
    <a:p><a:r><a:t>chair@ieee-conf.net</a:t></a:r></a:p>
  </p:txBody></p:sp></p:spTree></p:cSld></p:sld>`;
  const pptxBuf = buildMinimalZip([
    { name: 'ppt/slides/slide1.xml', content: Buffer.from(slideXml, 'utf8') },
  ]);

  const res = extractEmailsFromBuffer(pptxBuf, 'speakers.pptx');
  assert.equal(res.detectedFormat, 'PowerPoint Presentation (.pptx)');
  assert.deepEqual(
    res.emails.map((e) => e.email).sort(),
    ['chair@ieee-conf.net', 'keynote.speaker@summit.org'],
  );
});

test('extractEmailsFromBuffer extracts emails from PDF FlateDecode compressed streams', () => {
  const contentStream = 'BT /F1 12 Tf 72 720 Td (Contact: grants@research.org and ) Tj (board) (@) (council.edu) Tj ET';
  const compressedStream = zlib.deflateSync(Buffer.from(contentStream, 'latin1'));
  const pdfBuf = Buffer.concat([
    Buffer.from('%PDF-1.4\n1 0 obj << /Length ' + compressedStream.length + ' /Filter /FlateDecode >>\nstream\n', 'latin1'),
    compressedStream,
    Buffer.from('\nendstream\nendobj\n%%EOF', 'latin1'),
  ]);

  const res = extractEmailsFromBuffer(pdfBuf, 'grants-directory.pdf');
  assert.equal(res.detectedFormat, 'PDF Document');
  assert.deepEqual(
    res.emails.map((e) => e.email).sort(),
    ['board@council.edu', 'grants@research.org'],
  );
});

test('extractEmailsFromBuffer extracts emails from UTF-16LE legacy binary Office files and sanitizes filenames', () => {
  const legacyDocContent = Buffer.concat([
    Buffer.from([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]),
    Buffer.from('  alumni@global-tech.com  vendor@supplies.co  ', 'utf16le'),
  ]);
  const res = extractEmailsFromBuffer(legacyDocContent, '../../secret\\contacts.doc');
  assert.equal(res.fileName, 'contacts.doc');
  assert.equal(sanitizeUploadedFileName('C:\\fakepath\\list.bin'), 'list.bin');
  assert.deepEqual(
    res.emails.map((e) => e.email).sort(),
    ['alumni@global-tech.com', 'vendor@supplies.co'],
  );
});
