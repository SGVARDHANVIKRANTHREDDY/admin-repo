import zlib from 'node:zlib';
import { readPrivateMediaAsset } from '@/lib/email-attachments';
import { generateQrMatrix } from '@/lib/qr-matrix';
import { renderPersonalizedTemplate } from '@/lib/spreadsheet-engine';
import type { CertificateTemplate, CertificateTemplateElement } from '@/types/buildx';

interface PdfImageObject {
  width: number;
  height: number;
  bitsPerComponent: number;
  colorSpace: 'DeviceRGB' | 'DeviceGray';
  filter: 'DCTDecode' | 'FlateDecode';
  data: Buffer;
  alphaData?: Buffer;
}

function hexToRgbTuple(hex: string): [number, number, number] {
  const clean = hex.replace('#', '').trim();
  if (/^[0-9a-fA-F]{6}$/.test(clean)) {
    const r = parseInt(clean.slice(0, 2), 16) / 255;
    const g = parseInt(clean.slice(2, 4), 16) / 255;
    const b = parseInt(clean.slice(4, 6), 16) / 255;
    return [Number(r.toFixed(3)), Number(g.toFixed(3)), Number(b.toFixed(3))];
  }
  return [0.06, 0.09, 0.16];
}

function pdfEscapeText(text: string): string {
  // Strip unsupported non-WinAnsi chars to keep PDF standard Type1 fonts valid
  const ascii = text.replace(/[^\x20-\x7e]/g, ' ');
  return ascii.replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');
}

function mapPdfFontKey(
  family: CertificateTemplateElement['fontFamily'],
  weight: CertificateTemplateElement['fontWeight'],
): string {
  const bold = weight === 'bold';
  if (family === 'Times') return bold ? 'F4' : 'F3';
  if (family === 'Courier') return bold ? 'F6' : 'F5';
  return bold ? 'F2' : 'F1';
}

function estimateTextWidthPt(
  text: string,
  fontSize: number,
  family: CertificateTemplateElement['fontFamily'],
  bold: boolean,
): number {
  const factor = family === 'Courier' ? 0.6 : bold ? 0.56 : 0.52;
  return text.length * fontSize * factor;
}

function wrapTextLines(
  text: string,
  maxWidthPt: number,
  fontSize: number,
  family: CertificateTemplateElement['fontFamily'],
  bold: boolean,
): string[] {
  const paragraphs = text.split(/\r?\n/);
  const lines: string[] = [];
  for (const para of paragraphs) {
    const words = para.split(/\s+/).filter(Boolean);
    if (words.length === 0) {
      lines.push('');
      continue;
    }
    let current = words[0];
    for (let i = 1; i < words.length; i++) {
      const candidate = `${current} ${words[i]}`;
      if (estimateTextWidthPt(candidate, fontSize, family, bold) <= maxWidthPt) {
        current = candidate;
      } else {
        lines.push(current);
        current = words[i];
      }
    }
    lines.push(current);
  }
  return lines;
}

function parseJpegForPdf(buf: Buffer): PdfImageObject | null {
  if (buf.length < 4 || buf[0] !== 0xff || buf[1] !== 0xd8) return null;
  let offset = 2;
  while (offset + 4 < buf.length) {
    if (buf[offset] !== 0xff) {
      offset += 1;
      continue;
    }
    const marker = buf[offset + 1];
    if (marker === 0xd9 || marker === 0xda) break;
    const len = buf.readUInt16BE(offset + 2);
    if (marker >= 0xc0 && marker <= 0xc3 && offset + 9 < buf.length) {
      const bitsPerComponent = buf[offset + 4];
      const height = buf.readUInt16BE(offset + 5);
      const width = buf.readUInt16BE(offset + 7);
      const components = buf[offset + 9];
      return {
        width,
        height,
        bitsPerComponent,
        colorSpace: components === 1 ? 'DeviceGray' : 'DeviceRGB',
        filter: 'DCTDecode',
        data: buf,
      };
    }
    offset += 2 + Math.max(2, len);
  }
  return null;
}

function paethPredictor(a: number, b: number, c: number): number {
  const p = a + b - c;
  const pa = Math.abs(p - a);
  const pb = Math.abs(p - b);
  const pc = Math.abs(p - c);
  if (pa <= pb && pa <= pc) return a;
  if (pb <= pc) return b;
  return c;
}

function parsePngForPdf(buf: Buffer): PdfImageObject | null {
  if (buf.length < 33 || buf.readUInt32BE(0) !== 0x89504e47) return null;
  let offset = 8;
  let width = 0;
  let height = 0;
  let bitDepth = 8;
  let colorType = 2;
  let interlace = 0;
  let palette: Buffer | null = null;
  const idatChunks: Buffer[] = [];

  while (offset + 8 <= buf.length) {
    const length = buf.readUInt32BE(offset);
    const type = buf.subarray(offset + 4, offset + 8).toString('ascii');
    const dataStart = offset + 8;
    const dataEnd = dataStart + length;
    if (dataEnd > buf.length) break;
    const chunk = buf.subarray(dataStart, dataEnd);

    if (type === 'IHDR' && chunk.length >= 13) {
      width = chunk.readUInt32BE(0);
      height = chunk.readUInt32BE(4);
      bitDepth = chunk[8];
      colorType = chunk[9];
      interlace = chunk[12];
    } else if (type === 'PLTE') {
      palette = chunk;
    } else if (type === 'IDAT') {
      idatChunks.push(chunk);
    } else if (type === 'IEND') {
      break;
    }
    offset = dataEnd + 4;
  }

  if (
    width <= 0 ||
    height <= 0 ||
    bitDepth !== 8 ||
    interlace !== 0 ||
    idatChunks.length === 0 ||
    width * height > 12_000_000
  ) {
    return null;
  }

  let bpp = 3;
  if (colorType === 0) bpp = 1;
  else if (colorType === 2) bpp = 3;
  else if (colorType === 3) bpp = 1;
  else if (colorType === 4) bpp = 2;
  else if (colorType === 6) bpp = 4;
  else return null;

  let inflated: Buffer;
  try {
    inflated = zlib.inflateSync(Buffer.concat(idatChunks));
  } catch {
    return null;
  }

  const stride = width * bpp;
  if (inflated.length < height * (stride + 1)) return null;

  const reconstructed = Buffer.alloc(height * stride);
  for (let y = 0; y < height; y++) {
    const rowStart = y * (stride + 1);
    const filter = inflated[rowStart];
    const srcOffset = rowStart + 1;
    const dstOffset = y * stride;

    for (let x = 0; x < stride; x++) {
      const raw = inflated[srcOffset + x];
      const a = x >= bpp ? reconstructed[dstOffset + x - bpp] : 0;
      const b = y > 0 ? reconstructed[dstOffset - stride + x] : 0;
      const c = y > 0 && x >= bpp ? reconstructed[dstOffset - stride + x - bpp] : 0;

      let val = raw;
      if (filter === 1) val = (raw + a) & 0xff;
      else if (filter === 2) val = (raw + b) & 0xff;
      else if (filter === 3) val = (raw + ((a + b) >> 1)) & 0xff;
      else if (filter === 4) val = (raw + paethPredictor(a, b, c)) & 0xff;
      reconstructed[dstOffset + x] = val;
    }
  }

  const rgbBuf = Buffer.alloc(width * height * 3);
  let hasAlpha = false;
  const alphaBuf = Buffer.alloc(width * height);

  for (let i = 0; i < width * height; i++) {
    if (colorType === 2) {
      rgbBuf[i * 3] = reconstructed[i * 3];
      rgbBuf[i * 3 + 1] = reconstructed[i * 3 + 1];
      rgbBuf[i * 3 + 2] = reconstructed[i * 3 + 2];
    } else if (colorType === 6) {
      hasAlpha = true;
      rgbBuf[i * 3] = reconstructed[i * 4];
      rgbBuf[i * 3 + 1] = reconstructed[i * 4 + 1];
      rgbBuf[i * 3 + 2] = reconstructed[i * 4 + 2];
      alphaBuf[i] = reconstructed[i * 4 + 3];
    } else if (colorType === 0) {
      const g = reconstructed[i];
      rgbBuf[i * 3] = g;
      rgbBuf[i * 3 + 1] = g;
      rgbBuf[i * 3 + 2] = g;
    } else if (colorType === 4) {
      hasAlpha = true;
      const g = reconstructed[i * 2];
      rgbBuf[i * 3] = g;
      rgbBuf[i * 3 + 1] = g;
      rgbBuf[i * 3 + 2] = g;
      alphaBuf[i] = reconstructed[i * 2 + 1];
    } else if (colorType === 3 && palette) {
      const idx = reconstructed[i] * 3;
      rgbBuf[i * 3] = palette[idx] ?? 255;
      rgbBuf[i * 3 + 1] = palette[idx + 1] ?? 255;
      rgbBuf[i * 3 + 2] = palette[idx + 2] ?? 255;
    }
  }

  return {
    width,
    height,
    bitsPerComponent: 8,
    colorSpace: 'DeviceRGB',
    filter: 'FlateDecode',
    data: zlib.deflateSync(rgbBuf),
    alphaData: hasAlpha ? zlib.deflateSync(alphaBuf) : undefined,
  };
}

function decodeImageBufferForPdf(buf: Buffer, mimeType: string): PdfImageObject | null {
  if (mimeType.includes('jpeg') || mimeType.includes('jpg')) {
    return parseJpegForPdf(buf);
  }
  if (mimeType.includes('png')) {
    return parsePngForPdf(buf);
  }
  return parsePngForPdf(buf) ?? parseJpegForPdf(buf);
}

export interface CertificateRenderValues {
  student_name: string;
  roll_number: string;
  email: string;
  department: string;
  event_name: string;
  event_date: string;
  certificate_type: string;
  certificate_id: string;
  verification_url: string;
  [customKey: string]: string | undefined;
}

export async function generateCertificatePdfBuffer(
  template: CertificateTemplate,
  values: CertificateRenderValues,
): Promise<Buffer> {
  const widthPt = template.widthPt || 842;
  const heightPt = template.heightPt || 595;

  const ops: string[] = [];

  // Load background asset if configured and valid image
  let bgImageObj: PdfImageObject | null = null;
  if (template.backgroundAssetId) {
    const media = await readPrivateMediaAsset(template.backgroundAssetId);
    if (media && !media.meta.mimeType.includes('pdf')) {
      bgImageObj = decodeImageBufferForPdf(media.buffer, media.meta.mimeType);
    }
  }

  if (bgImageObj) {
    ops.push(`q ${widthPt} 0 0 ${heightPt} 0 0 cm /ImBg Do Q`);
  } else {
    // Draw clean institutional BuildX landscape frame when no raster image background
    ops.push('0.984 0.992 1.000 rg');
    ops.push(`0 0 ${widthPt} ${heightPt} re f`);
    // Outer royal blue border
    ops.push('0.102 0.451 0.910 RG 3 w');
    ops.push(`20 20 ${widthPt - 40} ${heightPt - 40} re S`);
    // Inner hairline accent frame
    ops.push('0.576 0.773 0.992 RG 1 w');
    ops.push(`28 28 ${widthPt - 56} ${heightPt - 56} re S`);
    // Top decorative ribbon strip
    ops.push('0.102 0.451 0.910 rg');
    ops.push(`28 ${heightPt - 42} ${widthPt - 56} 14 re f`);
    // Subtle corner medallions
    ops.push('0.910 0.945 0.996 rg');
    ops.push(`28 28 36 36 re f`);
    ops.push(`${widthPt - 64} 28 36 36 re f`);
  }

  // Render elements
  const extraImages: Array<{ name: string; image: PdfImageObject }> = [];
  for (let idx = 0; idx < template.elements.length; idx++) {
    const el = template.elements[idx];
    const xPt = (el.xPercent / 100) * widthPt;
    const wPt = (el.widthPercent / 100) * widthPt;
    const hPt = (el.heightPercent / 100) * heightPt;
    const topYFromBottom = heightPt - (el.yPercent / 100) * heightPt;

    if (el.type === 'qr') {
      const qrSize = Math.max(48, Math.min(wPt, hPt || wPt));
      const qrMatrix = generateQrMatrix(values.verification_url || values.certificate_id);
      const modulesCount = qrMatrix.length;
      const paddingModules = 2;
      const cellPt = qrSize / (modulesCount + paddingModules * 2);
      const bottomY = topYFromBottom - qrSize;

      // White card behind QR
      ops.push('1 1 1 rg');
      ops.push(`${xPt.toFixed(2)} ${bottomY.toFixed(2)} ${qrSize.toFixed(2)} ${qrSize.toFixed(2)} re f`);
      ops.push('0.80 0.85 0.92 RG 0.8 w');
      ops.push(`${xPt.toFixed(2)} ${bottomY.toFixed(2)} ${qrSize.toFixed(2)} ${qrSize.toFixed(2)} re S`);
      ops.push('0.059 0.090 0.165 rg');

      for (let r = 0; r < modulesCount; r++) {
        for (let c = 0; c < modulesCount; c++) {
          if (qrMatrix[r][c]) {
            const rx = xPt + (c + paddingModules) * cellPt;
            const ry = bottomY + qrSize - (r + paddingModules + 1) * cellPt;
            ops.push(`${rx.toFixed(2)} ${ry.toFixed(2)} ${cellPt.toFixed(2)} ${cellPt.toFixed(2)} re f`);
          }
        }
      }
      continue;
    }

    if (el.type === 'logo' || el.type === 'signature') {
      // If content references an uploaded media asset id (`med-...`), embed it!
      if (el.content.startsWith('med-')) {
        const media = await readPrivateMediaAsset(el.content);
        if (media && !media.meta.mimeType.includes('pdf')) {
          const decoded = decodeImageBufferForPdf(media.buffer, media.meta.mimeType);
          if (decoded) {
            const name = `ImEl${idx}`;
            extraImages.push({ name, image: decoded });
            const bottomY = topYFromBottom - hPt;
            ops.push(`q ${wPt.toFixed(2)} 0 0 ${hPt.toFixed(2)} ${xPt.toFixed(2)} ${bottomY.toFixed(2)} cm /${name} Do Q`);
            continue;
          }
        }
      }

      if (el.type === 'signature') {
        const lineY = topYFromBottom - hPt * 0.55;
        ops.push('0.28 0.33 0.42 RG 1 w');
        ops.push(`${xPt.toFixed(2)} ${lineY.toFixed(2)} m ${(xPt + wPt).toFixed(2)} ${lineY.toFixed(2)} l S`);
        const sigText = renderPersonalizedTemplate(el.content || 'Authorized Signatory', values);
        const fontSize = Math.max(9, Math.min(el.fontSize || 11, 14));
        const fontKey = mapPdfFontKey(el.fontFamily, 'bold');
        const textW = estimateTextWidthPt(sigText, fontSize, el.fontFamily, true);
        const tx =
          el.align === 'center'
            ? xPt + Math.max(0, (wPt - textW) / 2)
            : el.align === 'right'
              ? xPt + Math.max(0, wPt - textW)
              : xPt;
        const [r, g, b] = hexToRgbTuple(el.color || '#1e293b');
        ops.push(`BT /${fontKey} ${fontSize} Tf ${r} ${g} ${b} rg 1 0 0 1 ${tx.toFixed(2)} ${(lineY - fontSize - 4).toFixed(2)} Tm (${pdfEscapeText(sigText)}) Tj ET`);
      } else {
        // Vector Build-X monogram emblem + label
        const text = renderPersonalizedTemplate(el.content || 'BuildX Institution', values);
        const badgeR = Math.min(18, hPt * 0.4);
        const cx = el.align === 'center' ? xPt + wPt / 2 : xPt + badgeR;
        const cy = topYFromBottom - badgeR - 2;
        ops.push('0.102 0.451 0.910 rg');
        ops.push(`${(cx - badgeR).toFixed(2)} ${(cy - badgeR).toFixed(2)} ${(badgeR * 2).toFixed(2)} ${(badgeR * 2).toFixed(2)} re f`);
        ops.push(`BT /F2 12 Tf 1 1 1 rg 1 0 0 1 ${(cx - 8).toFixed(2)} ${(cy - 4).toFixed(2)} Tm (BX) Tj ET`);
        const fontSize = Math.max(10, el.fontSize || 12);
        const textW = estimateTextWidthPt(text, fontSize, 'Helvetica', true);
        const tx = el.align === 'center' ? xPt + Math.max(0, (wPt - textW) / 2) : cx + badgeR + 8;
        const ty = el.align === 'center' ? cy - badgeR - 14 : cy - 4;
        const [r, g, b] = hexToRgbTuple(el.color || '#0f172a');
        ops.push(`BT /F2 ${fontSize} Tf ${r} ${g} ${b} rg 1 0 0 1 ${tx.toFixed(2)} ${ty.toFixed(2)} Tm (${pdfEscapeText(text)}) Tj ET`);
      }
      continue;
    }

    const rendered = renderPersonalizedTemplate(el.content ?? '', values);
    const fontSize = Math.max(8, Math.min(72, el.fontSize || 14));
    const isBold = el.fontWeight === 'bold';
    const letterSpacing = Number.isFinite(el.letterSpacing) ? Number(el.letterSpacing) : 0;
    const fontKey = mapPdfFontKey(el.fontFamily, el.fontWeight);
    const [r, g, b] = hexToRgbTuple(el.color || '#0f172a');
    const lines = wrapTextLines(rendered, Math.max(40, wPt), fontSize, el.fontFamily, isBold);
    const lineHeight = fontSize * 1.32;

    lines.forEach((line, lineIdx) => {
      const baseW = estimateTextWidthPt(line, fontSize, el.fontFamily, isBold);
      const lineW = baseW + Math.max(0, line.length - 1) * letterSpacing;
      const tx =
        el.align === 'center'
          ? xPt + Math.max(0, (wPt - lineW) / 2)
          : el.align === 'right'
            ? xPt + Math.max(0, wPt - lineW)
            : xPt;
      const ty = topYFromBottom - fontSize - lineIdx * lineHeight;
      if (ty > 16) {
        const tcOp = letterSpacing !== 0 ? `${letterSpacing.toFixed(2)} Tc ` : '0 Tc ';
        ops.push(
          `BT /${fontKey} ${fontSize} Tf ${tcOp}${r} ${g} ${b} rg 1 0 0 1 ${tx.toFixed(2)} ${ty.toFixed(2)} Tm (${pdfEscapeText(line)}) Tj ET`,
        );
      }
    });
  }

  // Assemble low-level PDF objects cleanly
  const contentStreamStr = ops.join('\n');
  const compressedStream = zlib.deflateSync(Buffer.from(contentStreamStr, 'latin1'));

  const objects: Array<{ id: number; body: Buffer }> = [];
  let nextObjId = 1;
  const allocId = () => nextObjId++;

  const catalogId = allocId(); // 1
  const pagesId = allocId(); // 2
  const pageId = allocId(); // 3
  const contentId = allocId(); // 4
  const fontIds = {
    F1: allocId(),
    F2: allocId(),
    F3: allocId(),
    F4: allocId(),
    F5: allocId(),
    F6: allocId(),
  };

  const xObjectEntries: string[] = [];
  const registerImageObject = (name: string, img: PdfImageObject) => {
    let smaskId: number | null = null;
    if (img.alphaData) {
      smaskId = allocId();
      const head = Buffer.from(
        `<< /Type /XObject /Subtype /Image /Width ${img.width} /Height ${img.height} /BitsPerComponent 8 /ColorSpace /DeviceGray /Filter /FlateDecode /Length ${img.alphaData.length} >>\nstream\n`,
        'ascii',
      );
      const tail = Buffer.from('\nendstream', 'ascii');
      objects.push({ id: smaskId, body: Buffer.concat([head, img.alphaData, tail]) });
    }
    const imgId = allocId();
    const smaskRef = smaskId ? ` /SMask ${smaskId} 0 R` : '';
    const head = Buffer.from(
      `<< /Type /XObject /Subtype /Image /Width ${img.width} /Height ${img.height} /BitsPerComponent ${img.bitsPerComponent} /ColorSpace /${img.colorSpace} /Filter /${img.filter}${smaskRef} /Length ${img.data.length} >>\nstream\n`,
      'ascii',
    );
    const tail = Buffer.from('\nendstream', 'ascii');
    objects.push({ id: imgId, body: Buffer.concat([head, img.data, tail]) });
    xObjectEntries.push(`/${name} ${imgId} 0 R`);
  };

  if (bgImageObj) registerImageObject('ImBg', bgImageObj);
  for (const extra of extraImages) registerImageObject(extra.name, extra.image);

  const fontDict = `/Font << /F1 ${fontIds.F1} 0 R /F2 ${fontIds.F2} 0 R /F3 ${fontIds.F3} 0 R /F4 ${fontIds.F4} 0 R /F5 ${fontIds.F5} 0 R /F6 ${fontIds.F6} 0 R >>`;
  const xObjDict = xObjectEntries.length > 0 ? ` /XObject << ${xObjectEntries.join(' ')} >>` : '';

  objects.push({
    id: catalogId,
    body: Buffer.from(`<< /Type /Catalog /Pages ${pagesId} 0 R >>`, 'ascii'),
  });
  objects.push({
    id: pagesId,
    body: Buffer.from(`<< /Type /Pages /Kids [${pageId} 0 R] /Count 1 >>`, 'ascii'),
  });
  objects.push({
    id: pageId,
    body: Buffer.from(
      `<< /Type /Page /Parent ${pagesId} 0 R /MediaBox [0 0 ${widthPt} ${heightPt}] /Resources << ${fontDict}${xObjDict} >> /Contents ${contentId} 0 R >>`,
      'ascii',
    ),
  });
  objects.push({
    id: contentId,
    body: Buffer.concat([
      Buffer.from(
        `<< /Filter /FlateDecode /Length ${compressedStream.length} >>\nstream\n`,
        'ascii',
      ),
      compressedStream,
      Buffer.from('\nendstream', 'ascii'),
    ]),
  });

  const baseFonts: Array<[number, string]> = [
    [fontIds.F1, 'Helvetica'],
    [fontIds.F2, 'Helvetica-Bold'],
    [fontIds.F3, 'Times-Roman'],
    [fontIds.F4, 'Times-Bold'],
    [fontIds.F5, 'Courier'],
    [fontIds.F6, 'Courier-Bold'],
  ];
  for (const [id, name] of baseFonts) {
    objects.push({
      id,
      body: Buffer.from(
        `<< /Type /Font /Subtype /Type1 /BaseFont /${name} /Encoding /WinAnsiEncoding >>`,
        'ascii',
      ),
    });
  }

  objects.sort((a, b) => a.id - b.id);

  const parts: Buffer[] = [Buffer.from('%PDF-1.4\n%\xFF\xFF\xFF\xFF\n', 'latin1')];
  const offsets: number[] = [0];
  let cursor = parts[0].length;

  for (const obj of objects) {
    offsets[obj.id] = cursor;
    const entry = Buffer.concat([
      Buffer.from(`${obj.id} 0 obj\n`, 'ascii'),
      obj.body,
      Buffer.from('\nendobj\n', 'ascii'),
    ]);
    parts.push(entry);
    cursor += entry.length;
  }

  const xrefStart = cursor;
  const maxId = objects[objects.length - 1]?.id ?? 0;
  const xrefLines = [`xref\n0 ${maxId + 1}\n`, '0000000000 65535 f \n'];
  for (let i = 1; i <= maxId; i++) {
    const off = offsets[i] ?? 0;
    xrefLines.push(`${String(off).padStart(10, '0')} 00000 n \n`);
  }
  const trailer = `trailer\n<< /Size ${maxId + 1} /Root ${catalogId} 0 R >>\nstartxref\n${xrefStart}\n%%EOF\n`;
  parts.push(Buffer.from(xrefLines.join('') + trailer, 'ascii'));

  return Buffer.concat(parts);
}
