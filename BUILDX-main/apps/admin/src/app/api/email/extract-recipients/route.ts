import { NextRequest, NextResponse } from 'next/server';
import { guardMutation } from '@/lib/api-guard';
import {
  type ExtractedEmailEntry,
  extractEmailsFromBuffer,
} from '@/lib/file-email-extractor';

const MAX_FILES = 10;
const MAX_FILE_BYTES = 25 * 1024 * 1024;
const MAX_TOTAL_BYTES = 35 * 1024 * 1024;

export async function POST(req: NextRequest) {
  const denied = await guardMutation(req);
  if (denied) return denied;

  try {
    const formData = await req.formData();
    const rawEntries = [
      ...formData.getAll('files'),
      ...formData.getAll('file'),
    ];
    const files = rawEntries.filter((item): item is File => item instanceof File);

    if (files.length === 0) {
      return NextResponse.json(
        { error: 'Please upload at least one file to retrieve email addresses.' },
        { status: 400 },
      );
    }

    if (files.length > MAX_FILES) {
      return NextResponse.json(
        { error: `You can upload up to ${MAX_FILES} files at a time.` },
        { status: 400 },
      );
    }

    let totalBytes = 0;
    const seenEmails = new Map<string, ExtractedEmailEntry>();
    const fileSummaries: {
      fileName: string;
      fileSize: number;
      detectedFormat: string;
      extractedCount: number;
    }[] = [];

    for (const file of files) {
      if (file.size > MAX_FILE_BYTES) {
        return NextResponse.json(
          { error: `File "${file.name}" exceeds the 25 MB upload limit.` },
          { status: 400 },
        );
      }
      totalBytes += file.size;
      if (totalBytes > MAX_TOTAL_BYTES) {
        return NextResponse.json(
          { error: 'Total uploaded payload exceeds 35 MB limit.' },
          { status: 400 },
        );
      }

      const arrayBuffer = await file.arrayBuffer();
      const buffer = Buffer.from(arrayBuffer);
      const parsed = extractEmailsFromBuffer(buffer, file.name);

      fileSummaries.push({
        fileName: parsed.fileName,
        fileSize: parsed.fileSize,
        detectedFormat: parsed.detectedFormat,
        extractedCount: parsed.emails.length,
      });

      for (const entry of parsed.emails) {
        const key = entry.email.toLowerCase();
        if (!seenEmails.has(key)) {
          seenEmails.set(key, {
            email: entry.email,
            name: entry.name,
            source: parsed.fileName,
          });
        }
      }
    }

    const emails = Array.from(seenEmails.values());
    return NextResponse.json({
      files: fileSummaries,
      emails,
      totalExtracted: emails.length,
    });
  } catch {
    return NextResponse.json(
      { error: 'Unable to parse the uploaded file for email addresses.' },
      { status: 400 },
    );
  }
}
