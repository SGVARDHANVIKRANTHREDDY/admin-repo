import zlib from 'node:zlib';
import { savePrivateMediaAsset } from '@/lib/email-attachments';

const MAX_ZIP_ENTRIES = 400;
const MAX_ENTRY_BYTES = 12 * 1024 * 1024;
const MAX_TOTAL_BYTES = 40 * 1024 * 1024;

function parsePptxZipEntries(buffer: Buffer): Map<string, Buffer> {
  const entries = new Map<string, Buffer>();
  let eocdOffset = -1;
  const minOffset = Math.max(0, buffer.length - 65558);
  for (let i = buffer.length - 22; i >= minOffset; i -= 1) {
    if (buffer.readUInt32LE(i) === 0x06054b50) {
      eocdOffset = i;
      break;
    }
  }
  if (eocdOffset === -1) {
    throw new Error('Invalid PPTX file: missing ZIP end-of-central-directory.');
  }

  const totalEntries = buffer.readUInt16LE(eocdOffset + 10);
  const centralDirOffset = buffer.readUInt32LE(eocdOffset + 16);
  let cursor = centralDirOffset;
  let totalBytes = 0;

  for (let idx = 0; idx < totalEntries && idx < MAX_ZIP_ENTRIES; idx += 1) {
    if (cursor + 46 > buffer.length || buffer.readUInt32LE(cursor) !== 0x02014b50) break;
    const compressionMethod = buffer.readUInt16LE(cursor + 10);
    const compressedSize = buffer.readUInt32LE(cursor + 20);
    const uncompressedSize = buffer.readUInt32LE(cursor + 24);
    const nameLen = buffer.readUInt16LE(cursor + 28);
    const extraLen = buffer.readUInt16LE(cursor + 30);
    const commentLen = buffer.readUInt16LE(cursor + 32);
    const localHeaderOffset = buffer.readUInt32LE(cursor + 42);

    const entryName = buffer
      .toString('utf8', cursor + 46, cursor + 46 + nameLen)
      .replace(/\\/g, '/');
    cursor += 46 + nameLen + extraLen + commentLen;

    if (entryName.toLowerCase().includes('vbaproject')) {
      throw new Error('PPTX files containing VBA macros are blocked for security.');
    }
    if (uncompressedSize > MAX_ENTRY_BYTES) continue;
    if (localHeaderOffset + 30 > buffer.length) continue;
    if (buffer.readUInt32LE(localHeaderOffset) !== 0x04034b50) continue;

    const lhNameLen = buffer.readUInt16LE(localHeaderOffset + 26);
    const lhExtraLen = buffer.readUInt16LE(localHeaderOffset + 28);
    const dataStart = localHeaderOffset + 30 + lhNameLen + lhExtraLen;
    const dataEnd = dataStart + compressedSize;
    if (dataEnd > buffer.length) continue;

    const slice = buffer.subarray(dataStart, dataEnd);
    let out: Buffer;
    if (compressionMethod === 0) {
      out = Buffer.from(slice);
    } else if (compressionMethod === 8) {
      out = zlib.inflateRawSync(slice, { maxOutputLength: MAX_ENTRY_BYTES });
    } else {
      continue;
    }

    totalBytes += out.byteLength;
    if (totalBytes > MAX_TOTAL_BYTES) {
      throw new Error('PPTX archive exceeds maximum allowed decompressed size.');
    }
    entries.set(entryName, out);
  }

  return entries;
}

export interface PptxExtractResult {
  extractedAssetId?: string;
  extractedPreviewUrl?: string;
  extractedMimeType?: string;
  backgroundColor?: string;
  detectedTextRuns: string[];
  note: string;
}

export async function extractPptxSlideBackground(
  buffer: Buffer,
  fileName: string,
): Promise<PptxExtractResult> {
  const entries = parsePptxZipEntries(buffer);
  if (!entries.has('ppt/presentation.xml')) {
    throw new Error('Uploaded file is not a valid PowerPoint (.pptx) presentation.');
  }

  const slideXml = entries.get('ppt/slides/slide1.xml')?.toString('utf8') ?? '';
  const relsXml = entries.get('ppt/slides/_rels/slide1.xml.rels')?.toString('utf8') ?? '';

  // Map slide relationship IDs -> media target paths
  const relTargetMap = new Map<string, string>();
  const relRegex = /<Relationship[^>]+Id="([^"]+)"[^>]+Target="([^"]+)"/g;
  let relMatch: RegExpExecArray | null;
  while ((relMatch = relRegex.exec(relsXml)) !== null) {
    const target = relMatch[2].replace(/^\.\.\//, 'ppt/');
    relTargetMap.set(relMatch[1], target.startsWith('ppt/') ? target : `ppt/slides/${target}`);
  }

  // Prefer r:embed inside <p:bg> or first <a:blip r:embed="..."> on slide 1, then largest raster media in ppt/media/
  const candidateTargets: string[] = [];
  const bgMatch = slideXml.match(/<p:bg>[\s\S]*?r:embed="([^"]+)"[\s\S]*?<\/p:bg>/);
  if (bgMatch?.[1] && relTargetMap.has(bgMatch[1])) {
    candidateTargets.push(relTargetMap.get(bgMatch[1])!);
  }

  const blipRegex = /r:embed="([^"]+)"/g;
  let blipMatch: RegExpExecArray | null;
  while ((blipMatch = blipRegex.exec(slideXml)) !== null) {
    const t = relTargetMap.get(blipMatch[1]);
    if (t && !candidateTargets.includes(t)) candidateTargets.push(t);
  }

  // Fallback: largest PNG or JPEG in ppt/media/
  const mediaFallback = [...entries.entries()]
    .filter(([name]) => /\.(png|jpe?g)$/i.test(name) && name.startsWith('ppt/media/'))
    .sort((a, b) => b[1].byteLength - a[1].byteLength)
    .map(([name]) => name);

  for (const m of mediaFallback) {
    if (!candidateTargets.includes(m)) candidateTargets.push(m);
  }

  // Find raster PNG/JPG candidate
  let chosenBuffer: Buffer | null = null;
  let chosenExt = 'png';
  for (const target of candidateTargets) {
    const buf = entries.get(target);
    if (!buf) continue;
    const ext = target.split('.').pop()?.toLowerCase() ?? '';
    if (ext === 'png' || ext === 'jpg' || ext === 'jpeg') {
      chosenBuffer = buf;
      chosenExt = ext === 'jpeg' ? 'jpg' : ext;
      break;
    }
  }

  // Parse solid fill color if present on slide background
  const colorMatch = slideXml.match(/<p:bg>[\s\S]*?<a:srgbClr val="([0-9A-Fa-f]{6})"/);
  const backgroundColor = colorMatch?.[1] ? `#${colorMatch[1].toUpperCase()}` : undefined;

  // Collect static text runs from slide 1 for reference
  const detectedTextRuns: string[] = [];
  const textRegex = /<a:t>([^<]+)<\/a:t>/g;
  let textMatch: RegExpExecArray | null;
  while ((textMatch = textRegex.exec(slideXml)) !== null) {
    const clean = textMatch[1].trim();
    if (clean && detectedTextRuns.length < 15) detectedTextRuns.push(clean);
  }

  if (chosenBuffer) {
    const baseName = fileName.replace(/\.[^.]+$/, '');
    const saved = await savePrivateMediaAsset({
      fileName: `${baseName}-slide1.${chosenExt}`,
      mimeType: chosenExt === 'png' ? 'image/png' : 'image/jpeg',
      buffer: chosenBuffer,
      assetKind: 'cert_background',
    });
    return {
      extractedAssetId: saved.id,
      extractedPreviewUrl: `/api/certificates/templates/assets?id=${encodeURIComponent(saved.id)}`,
      extractedMimeType: saved.mimeType,
      backgroundColor,
      detectedTextRuns,
      note: `Extracted slide 1 artwork (${saved.fileName}) from PowerPoint file cleanly.`,
    };
  }

  return {
    backgroundColor,
    detectedTextRuns,
    note:
      'PowerPoint slide parsed, but no embedded PNG/JPEG background image was found (vector-only slide). For pixel-identical vector rendering, upload a PNG/JPG export or overlay elements on the institutional frame.',
  };
}
