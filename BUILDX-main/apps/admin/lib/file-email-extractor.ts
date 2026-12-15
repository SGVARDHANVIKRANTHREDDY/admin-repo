import zlib from 'node:zlib';

export interface ExtractedEmailEntry {
  email: string;
  name: string;
  source: string;
}

export interface FileEmailExtractionResult {
  fileName: string;
  fileSize: number;
  detectedFormat: string;
  emails: ExtractedEmailEntry[];
}

const MAX_ZIP_ENTRIES = 400;
const MAX_ENTRY_DECOMPRESSED_BYTES = 10 * 1024 * 1024;
const MAX_TOTAL_DECOMPRESSED_BYTES = 45 * 1024 * 1024;
const MAX_PDF_STREAMS = 400;

const EMAIL_SEARCH_REGEX = /[a-zA-Z0-9][a-zA-Z0-9._%+-]{0,63}@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,24}/g;

const NON_EMAIL_TLDS = new Set([
  'png',
  'jpg',
  'jpeg',
  'gif',
  'svg',
  'webp',
  'bmp',
  'ico',
  'tif',
  'tiff',
  'css',
  'js',
  'mjs',
  'ts',
  'tsx',
  'jsx',
  'map',
  'woff',
  'woff2',
  'ttf',
  'eot',
  'mp3',
  'mp4',
  'wav',
  'webm',
  'avi',
  'mov',
  'exe',
  'dll',
  'so',
  'bin',
]);

export function sanitizeUploadedFileName(rawName: string): string {
  const base = rawName.split(/[\\/]/).pop() ?? 'uploaded-file';
  return base.replace(/[\x00-\x1f\x7f]/g, '').slice(0, 180) || 'uploaded-file';
}

function isLikelyValidEmail(candidate: string): boolean {
  if (!candidate || candidate.length > 254) return false;
  const atIndex = candidate.indexOf('@');
  if (atIndex <= 0) return false;
  const local = candidate.slice(0, atIndex);
  const domain = candidate.slice(atIndex + 1);
  if (!local || !domain || domain.startsWith('.') || domain.endsWith('.') || domain.includes('..')) {
    return false;
  }
  const labels = domain.split('.');
  if (labels.length < 2) return false;
  const tld = labels[labels.length - 1].toLowerCase();
  if (NON_EMAIL_TLDS.has(tld)) return false;
  if (labels.some((label) => !label || label.startsWith('-') || label.endsWith('-'))) {
    return false;
  }
  return true;
}

export function deriveDisplayNameFromEmail(email: string): string {
  const local = email.split('@')[0] ?? email;
  const cleaned = local
    .replace(/[._-]+/g, ' ')
    .replace(/\d+$/g, '')
    .trim();
  if (!cleaned) return email;
  return cleaned
    .split(/\s+/)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
}

function decodeHtmlAndUrlEntities(text: string): string {
  return text
    .replace(/&#64;|&#x40;/gi, '@')
    .replace(/&#46;|&#x2e;/gi, '.')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/%40/gi, '@')
    .replace(/mailto:/gi, ' ');
}

function extractXmlTextPreservingParagraphs(xml: string): string {
  // Replace paragraph/row/cell boundaries with newlines so adjacent cells don't concatenate,
  // while stripping inline tags (e.g. <w:t>alice</w:t><w:t>@domain.com</w:t>) cleanly.
  const withBlockBreaks = xml.replace(
    /<\/?(?:w:p|w:tr|w:tc|w:br|a:p|a:br|text:p|text:h|table:table-row|table:table-cell|p|div|li|tr|td|th|br|row|si|t)(?:\s[^>]*)?>/gi,
    (tag) => {
      const lower = tag.toLowerCase();
      // For OOXML <w:t>, <a:t>, or <t> keep inline runs joined so split email runs stay intact
      if (lower === '<w:t>' || lower.startsWith('<w:t ') || lower === '</w:t>') return '';
      if (lower === '<a:t>' || lower.startsWith('<a:t ') || lower === '</a:t>') return '';
      if (lower === '<t>' || lower.startsWith('<t ') || lower === '</t>') return '';
      return '\n';
    },
  );
  // Keep attributes (like Target="mailto:...") readable by extracting them before stripping tags
  const attrValues: string[] = [];
  const attrRegex = /(?:Target|href|HREF)\s*=\s*["']([^"']+)["']/g;
  let attrMatch: RegExpExecArray | null;
  while ((attrMatch = attrRegex.exec(xml)) !== null) {
    attrValues.push(attrMatch[1]);
  }
  const stripped = withBlockBreaks.replace(/<[^>]+>/g, '');
  return `${stripped}\n${attrValues.join('\n')}`;
}

function addEmailsFromText(
  rawText: string,
  sourceLabel: string,
  seen: Map<string, ExtractedEmailEntry>,
) {
  if (!rawText) return;
  const decoded = decodeHtmlAndUrlEntities(rawText);
  // Also strip RTF control words if the snippet looks like RTF
  const normalized = decoded.includes('{\\rtf')
    ? decoded.replace(/\\[a-z]+-?\d*\s?/gi, ' ').replace(/[{}]/g, ' ')
    : decoded;

  const matches = normalized.match(EMAIL_SEARCH_REGEX);
  if (!matches) return;

  for (const rawMatch of matches) {
    const cleaned = rawMatch.replace(/^\.+|\.+$/g, '');
    if (!isLikelyValidEmail(cleaned)) continue;
    const key = cleaned.toLowerCase();
    if (!seen.has(key)) {
      seen.set(key, {
        email: cleaned,
        name: deriveDisplayNameFromEmail(cleaned),
        source: sourceLabel,
      });
    }
  }
}

interface ZipEntryBuffer {
  name: string;
  data: Buffer;
}

function extractZipEntries(buffer: Buffer): ZipEntryBuffer[] {
  const entries: ZipEntryBuffer[] = [];
  let totalDecompressed = 0;

  // Locate End of Central Directory (EOCD: 0x06054b50) scanning backwards from the end
  let eocdOffset = -1;
  const minOffset = Math.max(0, buffer.length - 65557);
  for (let i = buffer.length - 22; i >= minOffset; i -= 1) {
    if (
      buffer[i] === 0x50 &&
      buffer[i + 1] === 0x4b &&
      buffer[i + 2] === 0x05 &&
      buffer[i + 3] === 0x06
    ) {
      eocdOffset = i;
      break;
    }
  }

  if (eocdOffset !== -1) {
    const centralDirSize = buffer.readUInt32LE(eocdOffset + 12);
    const centralDirOffset = buffer.readUInt32LE(eocdOffset + 16);
    const centralDirEnd = Math.min(buffer.length, centralDirOffset + centralDirSize);
    let ptr = centralDirOffset;

    while (ptr + 46 <= centralDirEnd && entries.length < MAX_ZIP_ENTRIES) {
      if (buffer.readUInt32LE(ptr) !== 0x02014b50) break;
      const compressionMethod = buffer.readUInt16LE(ptr + 10);
      const compressedSize = buffer.readUInt32LE(ptr + 20);
      const uncompressedSize = buffer.readUInt32LE(ptr + 24);
      const fileNameLen = buffer.readUInt16LE(ptr + 28);
      const extraLen = buffer.readUInt16LE(ptr + 30);
      const commentLen = buffer.readUInt16LE(ptr + 32);
      const localHeaderOffset = buffer.readUInt32LE(ptr + 42);
      const entryName = buffer
        .subarray(ptr + 46, ptr + 46 + fileNameLen)
        .toString('utf8');

      ptr += 46 + fileNameLen + extraLen + commentLen;

      if (entryName.endsWith('/') || uncompressedSize > MAX_ENTRY_DECOMPRESSED_BYTES) {
        continue;
      }

      if (
        localHeaderOffset + 30 <= buffer.length &&
        buffer.readUInt32LE(localHeaderOffset) === 0x04034b50
      ) {
        const localNameLen = buffer.readUInt16LE(localHeaderOffset + 26);
        const localExtraLen = buffer.readUInt16LE(localHeaderOffset + 28);
        const dataStart = localHeaderOffset + 30 + localNameLen + localExtraLen;
        const dataEnd = Math.min(buffer.length, dataStart + compressedSize);
        if (dataStart <= dataEnd) {
          const slice = buffer.subarray(dataStart, dataEnd);
          try {
            let output: Buffer | null = null;
            if (compressionMethod === 0) {
              output = slice;
            } else if (compressionMethod === 8) {
              output = zlib.inflateRawSync(slice, {
                maxOutputLength: MAX_ENTRY_DECOMPRESSED_BYTES,
              });
            }
            if (output && totalDecompressed + output.length <= MAX_TOTAL_DECOMPRESSED_BYTES) {
              totalDecompressed += output.length;
              entries.push({ name: entryName, data: output });
            }
          } catch {
            // Skip malformed or encrypted zip entry safely
          }
        }
      }
    }

    if (entries.length > 0) return entries;
  }

  // Fallback: scan local file headers sequentially if EOCD wasn't valid
  let offset = 0;
  while (offset + 30 <= buffer.length && entries.length < MAX_ZIP_ENTRIES) {
    if (buffer.readUInt32LE(offset) !== 0x04034b50) {
      offset += 1;
      continue;
    }
    const compressionMethod = buffer.readUInt16LE(offset + 8);
    const compressedSize = buffer.readUInt32LE(offset + 18);
    const fileNameLen = buffer.readUInt16LE(offset + 26);
    const extraLen = buffer.readUInt16LE(offset + 28);
    const entryName = buffer
      .subarray(offset + 30, offset + 30 + fileNameLen)
      .toString('utf8');
    const dataStart = offset + 30 + fileNameLen + extraLen;
    if (compressedSize > 0 && dataStart + compressedSize <= buffer.length) {
      const slice = buffer.subarray(dataStart, dataStart + compressedSize);
      try {
        let output: Buffer | null = null;
        if (compressionMethod === 0) output = slice;
        else if (compressionMethod === 8) {
          output = zlib.inflateRawSync(slice, { maxOutputLength: MAX_ENTRY_DECOMPRESSED_BYTES });
        }
        if (output && totalDecompressed + output.length <= MAX_TOTAL_DECOMPRESSED_BYTES) {
          totalDecompressed += output.length;
          entries.push({ name: entryName, data: output });
        }
      } catch {
        // Ignore invalid compressed chunk
      }
      offset = dataStart + compressedSize;
    } else {
      offset += 4;
    }
  }

  return entries;
}

function unescapePdfStringLiterals(raw: string): string {
  // Normalize PDF escaped parentheses and join adjacent TJ text fragments like (alice)(@)(test.com)
  const unescaped = raw
    .replace(/\\([()\\])/g, '$1')
    .replace(/\\n/g, '\n')
    .replace(/\\r/g, '\r')
    .replace(/\\t/g, ' ');
  return unescaped.replace(/\)\s*(?:-?\d+(?:\.\d+)?\s*)*\(/g, '');
}

function extractTextFromPdfBuffer(buffer: Buffer): string[] {
  const latin1 = buffer.toString('latin1');
  const collected: string[] = [unescapePdfStringLiterals(latin1)];

  const streamRegex = /stream\r?\n([\s\S]*?)endstream/g;
  let match: RegExpExecArray | null;
  let count = 0;

  while ((match = streamRegex.exec(latin1)) !== null && count < MAX_PDF_STREAMS) {
    count += 1;
    const rawStream = Buffer.from(match[1], 'latin1');
    if (rawStream.length === 0) continue;

    let decoded: Buffer | null = null;
    try {
      decoded = zlib.inflateSync(rawStream, { maxOutputLength: MAX_ENTRY_DECOMPRESSED_BYTES });
    } catch {
      try {
        decoded = zlib.inflateRawSync(rawStream, { maxOutputLength: MAX_ENTRY_DECOMPRESSED_BYTES });
      } catch {
        decoded = null;
      }
    }

    if (decoded) {
      const utf8Chunk = decoded.toString('utf8');
      const latinChunk = decoded.toString('latin1');
      collected.push(unescapePdfStringLiterals(utf8Chunk));
      collected.push(unescapePdfStringLiterals(latinChunk));
    }
  }

  return collected;
}

function detectFileFormat(fileName: string, buffer: Buffer): string {
  const ext = fileName.includes('.') ? fileName.split('.').pop()?.toLowerCase() ?? '' : '';
  if (buffer.length >= 4 && buffer.subarray(0, 4).toString('latin1') === '%PDF') {
    return 'PDF Document';
  }
  if (
    buffer.length >= 4 &&
    buffer[0] === 0x50 &&
    buffer[1] === 0x4b &&
    (buffer[2] === 0x03 || buffer[2] === 0x05)
  ) {
    if (ext === 'docx') return 'Word Document (.docx)';
    if (ext === 'pptx') return 'PowerPoint Presentation (.pptx)';
    if (ext === 'xlsx') return 'Excel Workbook (.xlsx)';
    if (ext === 'odt' || ext === 'ods' || ext === 'odp') return `OpenDocument (.${ext})`;
    return ext ? `Compressed Archive (.${ext})` : 'ZIP Archive';
  }
  if (
    buffer.length >= 8 &&
    buffer[0] === 0xd0 &&
    buffer[1] === 0xcf &&
    buffer[2] === 0x11 &&
    buffer[3] === 0xe0
  ) {
    if (ext === 'doc') return 'Legacy Word (.doc)';
    if (ext === 'ppt') return 'Legacy PowerPoint (.ppt)';
    if (ext === 'xls') return 'Legacy Excel (.xls)';
    return 'Legacy Office Document';
  }
  if (buffer.length >= 2 && buffer[0] === 0x1f && buffer[1] === 0x8b) {
    return 'Gzip File';
  }
  if (ext) return `.${ext.toUpperCase()} File`;
  return 'Uploaded File';
}

export function extractEmailsFromBuffer(
  buffer: Buffer,
  rawFileName: string,
): FileEmailExtractionResult {
  const fileName = sanitizeUploadedFileName(rawFileName);
  const detectedFormat = detectFileFormat(fileName, buffer);
  const seen = new Map<string, ExtractedEmailEntry>();

  // 1. Handle GZIP-compressed files
  if (buffer.length >= 2 && buffer[0] === 0x1f && buffer[1] === 0x8b) {
    try {
      const gunzipped = zlib.gunzipSync(buffer, {
        maxOutputLength: MAX_TOTAL_DECOMPRESSED_BYTES,
      });
      const nested = extractEmailsFromBuffer(gunzipped, fileName.replace(/\.gz$/i, ''));
      for (const entry of nested.emails) {
        const key = entry.email.toLowerCase();
        if (!seen.has(key)) seen.set(key, entry);
      }
    } catch {
      // Fall through to raw scanning
    }
  }

  // 2. Handle ZIP-based containers (.docx, .pptx, .xlsx, .odt, .ods, .odp, .zip, etc.)
  const isZip =
    buffer.length >= 4 &&
    buffer[0] === 0x50 &&
    buffer[1] === 0x4b &&
    (buffer[2] === 0x03 || buffer[2] === 0x05);

  if (isZip) {
    const entries = extractZipEntries(buffer);
    for (const entry of entries) {
      const lower = entry.name.toLowerCase();
      if (/\.(png|jpe?g|gif|webp|bmp|emf|wmf|ico|woff2?|ttf|mp3|mp4)$/i.test(lower)) {
        continue;
      }
      const utf8Text = entry.data.toString('utf8');
      if (lower.endsWith('.xml') || lower.endsWith('.rels') || lower.endsWith('.html') || lower.endsWith('.xhtml')) {
        addEmailsFromText(extractXmlTextPreservingParagraphs(utf8Text), entry.name, seen);
      } else {
        addEmailsFromText(utf8Text, entry.name, seen);
      }
    }
  }

  // 3. Handle PDF streams and literal text
  if (
    buffer.subarray(0, 8).toString('latin1').includes('%PDF') ||
    fileName.toLowerCase().endsWith('.pdf')
  ) {
    const pdfChunks = extractTextFromPdfBuffer(buffer);
    for (const chunk of pdfChunks) {
      addEmailsFromText(chunk, fileName, seen);
    }
  }

  // 4. Universal text & binary multi-encoding scan (UTF-8, Latin1, UTF-16LE, UTF-16BE)
  const utf8Raw = buffer.toString('utf8');
  if (/<[a-zA-Z][^>]*>/.test(utf8Raw)) {
    addEmailsFromText(extractXmlTextPreservingParagraphs(utf8Raw), fileName, seen);
  }
  addEmailsFromText(utf8Raw, fileName, seen);
  addEmailsFromText(buffer.toString('latin1'), fileName, seen);

  // Scan UTF-16LE (common in legacy .doc/.xls/.ppt and Windows exports with null bytes)
  if (buffer.length >= 4 && buffer.includes(0x00)) {
    const utf16LeText = buffer.toString('utf16le').replace(/\x00/g, '');
    addEmailsFromText(utf16LeText, fileName, seen);

    // Swap bytes for UTF-16BE check when file contains null bytes / BOM
    if (buffer[0] === 0xfe && buffer[1] === 0xff) {
      const swapped = Buffer.allocUnsafe(buffer.length - (buffer.length % 2));
      for (let i = 0; i + 1 < buffer.length; i += 2) {
        swapped[i] = buffer[i + 1];
        swapped[i + 1] = buffer[i];
      }
      addEmailsFromText(swapped.toString('utf16le').replace(/\x00/g, ''), fileName, seen);
    }
  }

  return {
    fileName,
    fileSize: buffer.length,
    detectedFormat,
    emails: Array.from(seen.values()),
  };
}
