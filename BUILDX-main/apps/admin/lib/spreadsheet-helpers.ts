import { countPhoneDigits, validatePhoneNumber } from '@/lib/analytics';
import type {
  ImportColumnMappingItem,
  ImportDestinationField,
  ImportMappedRecord,
  ImportValidationIssue,
  ImportValidationSummary,
  ParsedSpreadsheetColumn,
  SpreadsheetColumnDataType,
  SpreadsheetWorksheetData,
} from '@/types/buildx';

export const DEFAULT_IMPORT_DESTINATION_FIELDS: ImportDestinationField[] = [
  {
    key: 'name',
    label: 'Student / Recipient Name',
    required: true,
    aliases: ['name', 'full name', 'student name', 'faculty name', 'participant name', 'recipient name', 'attendee'],
  },
  {
    key: 'email',
    label: 'Recipient Email',
    required: true,
    aliases: ['email', 'email address', 'mail', 'mail id', 'e-mail', 'student email', 'recipient email'],
  },
  {
    key: 'roll_number',
    label: 'Roll Number / Student ID',
    required: false,
    aliases: ['roll', 'roll no', 'roll number', 'student id', 'usn', 'reg no', 'registration number', 'id'],
  },
  {
    key: 'phone',
    label: 'Phone Number',
    required: false,
    aliases: ['phone', 'phone number', 'contact', 'contact number', 'mobile', 'mobile number', 'tel'],
  },
  {
    key: 'department',
    label: 'Department / Branch',
    required: false,
    aliases: ['department', 'dept', 'department code', 'branch', 'stream'],
  },
  {
    key: 'certificate_category',
    label: 'Certificate Category',
    required: false,
    aliases: ['certificate category', 'category', 'award', 'certificate type', 'achievement'],
  },
];

const EMAIL_VALID_REGEX = /^[a-zA-Z0-9][a-zA-Z0-9._%+-]{0,63}@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,24}$/;

export function isValidEmailAddress(value: string): boolean {
  const clean = value.trim();
  if (!clean || clean.length > 254) return false;
  return EMAIL_VALID_REGEX.test(clean);
}

export function isValidPhoneNumber(value: string): boolean {
  return validatePhoneNumber(value, { required: false }) === null;
}

export function sanitizeFieldKey(raw: string): string {
  const normalized = raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
  return normalized || 'custom_field';
}

function detectColumnType(values: string[]): SpreadsheetColumnDataType {
  const nonEmpty = values.filter((v) => v.trim().length > 0);
  if (nonEmpty.length === 0) return 'empty';
  const emailHits = nonEmpty.filter((v) => isValidEmailAddress(v)).length;
  if (emailHits / nonEmpty.length >= 0.6) return 'email';
  const phoneHits = nonEmpty.filter(
    (v) => isValidPhoneNumber(v) && countPhoneDigits(v) >= 7,
  ).length;
  if (phoneHits / nonEmpty.length >= 0.6) return 'phone';
  const dateHits = nonEmpty.filter((v) =>
    /^\d{4}-\d{2}-\d{2}|^\d{1,2}[/-]\d{1,2}[/-]\d{2,4}$/.test(v.trim()),
  ).length;
  if (dateHits / nonEmpty.length >= 0.6) return 'date';
  const numHits = nonEmpty.filter((v) => /^-?\d+(\.\d+)?$/.test(v.trim())).length;
  if (numHits / nonEmpty.length >= 0.7) return 'number';
  return 'text';
}

export function suggestDestinationField(
  headerName: string,
  detectedType: SpreadsheetColumnDataType,
  destinationFields: ImportDestinationField[] = DEFAULT_IMPORT_DESTINATION_FIELDS,
): string {
  const normalized = headerName.trim().toLowerCase().replace(/[_-]+/g, ' ');
  // 1. Exact alias/label match first so 'Organization Name' -> 'organization' rather than generic 'name'
  for (const field of destinationFields) {
    if (
      normalized === field.label.toLowerCase() ||
      field.aliases.some((alias) => normalized === alias)
    ) {
      return field.key;
    }
  }
  // 2. Longest substring match next so compound aliases beat short tokens like 'name' or 'id'
  let bestKey = '';
  let bestLen = 0;
  for (const field of destinationFields) {
    for (const alias of field.aliases) {
      if (normalized.includes(alias) && alias.length > bestLen) {
        bestLen = alias.length;
        bestKey = field.key;
      }
    }
  }
  if (bestKey) return bestKey;
  if (detectedType === 'email') return 'email';
  if (detectedType === 'phone') return 'phone';
  return '';
}

export function inspectWorksheetColumns(
  worksheet: SpreadsheetWorksheetData,
  headerRowIndex = 0,
  destinationFields: ImportDestinationField[] = DEFAULT_IMPORT_DESTINATION_FIELDS,
): ParsedSpreadsheetColumn[] {
  const safeHeaderIdx = Math.max(0, Math.min(headerRowIndex, Math.max(0, worksheet.rows.length - 1)));
  const headerRow = worksheet.rows[safeHeaderIdx] ?? [];
  const dataRows = worksheet.rows.slice(safeHeaderIdx + 1, safeHeaderIdx + 25);

  const usedDest = new Set<string>();
  return headerRow.map((cell, index) => {
    const headerName = (cell ?? '').trim() || `Column ${index + 1}`;
    const sampleValues = dataRows.map((r) => (r[index] ?? '').trim()).filter(Boolean);
    const detectedType = detectColumnType(sampleValues);
    let suggestedField = suggestDestinationField(headerName, detectedType, destinationFields);
    if (suggestedField && usedDest.has(suggestedField)) {
      suggestedField = '';
    }
    if (suggestedField) usedDest.add(suggestedField);

    return {
      index,
      headerName,
      sampleValues: sampleValues.slice(0, 3),
      detectedType,
      suggestedField,
    };
  });
}

export function buildAutoMappingsFromColumns(
  columns: ParsedSpreadsheetColumn[],
  destinationFields: ImportDestinationField[] = DEFAULT_IMPORT_DESTINATION_FIELDS,
): ImportColumnMappingItem[] {
  const fieldByKey = new Map(destinationFields.map((f) => [f.key, f]));
  return columns
    .filter((c) => Boolean(c.suggestedField))
    .map((c, order) => {
      const dest = fieldByKey.get(c.suggestedField);
      return {
        sourceColumnIndex: c.index,
        sourceHeader: c.headerName,
        destinationKey: c.suggestedField,
        destinationLabel: dest?.label ?? c.suggestedField,
        isCustomField: dest?.isCustom,
        order,
      };
    });
}

export function validateAndMapSpreadsheetRows(input: {
  worksheet: SpreadsheetWorksheetData;
  headerRowIndex: number;
  mappings: ImportColumnMappingItem[];
  requiredFields?: string[];
  checkDuplicateRollNumbers?: boolean;
}): ImportValidationSummary {
  const {
    worksheet,
    headerRowIndex,
    mappings,
    requiredFields = ['email', 'name'],
    checkDuplicateRollNumbers = false,
  } = input;

  const issues: ImportValidationIssue[] = [];
  const validRecords: ImportMappedRecord[] = [];

  const destCount = new Map<string, number>();
  for (const m of mappings) {
    if (!m.destinationKey) continue;
    destCount.set(m.destinationKey, (destCount.get(m.destinationKey) ?? 0) + 1);
  }
  const conflictedDests = Array.from(destCount.entries())
    .filter(([, cnt]) => cnt > 1)
    .map(([k]) => k);

  if (conflictedDests.length > 0) {
    issues.push({
      rowNumber: headerRowIndex + 1,
      type: 'mapping_conflict',
      field: conflictedDests.join(', '),
      message: `Mapping conflict: multiple spreadsheet columns are mapped to "${conflictedDests.join(', ')}".`,
      rawRow: {},
    });
  }

  const emailMapped = mappings.some((m) => m.destinationKey === 'email');
  if (requiredFields.includes('email') && !emailMapped) {
    issues.push({
      rowNumber: headerRowIndex + 1,
      type: 'missing_required',
      field: 'email',
      message: 'Recipient Email destination field must be mapped before importing.',
      rawRow: {},
    });
  }

  const safeHeaderIdx = Math.max(0, Math.min(headerRowIndex, Math.max(0, worksheet.rows.length - 1)));
  const headers = worksheet.rows[safeHeaderIdx] ?? [];
  const dataRows = worksheet.rows.slice(safeHeaderIdx + 1);

  const seenEmails = new Set<string>();
  const seenRolls = new Set<string>();
  let duplicateRows = 0;
  let invalidRows = 0;

  dataRows.forEach((cells, relIdx) => {
    const rowNumber = safeHeaderIdx + 2 + relIdx;
    const rawRow: Record<string, string> = {};
    headers.forEach((h, idx) => {
      rawRow[h || `Col ${idx + 1}`] = cells[idx] ?? '';
    });

    const isEmpty = cells.every((c) => !c || c.trim().length === 0);
    if (isEmpty) {
      issues.push({
        rowNumber,
        type: 'empty_row',
        message: `Row ${rowNumber} is completely empty.`,
        rawRow,
      });
      invalidRows += 1;
      return;
    }

    const mapped: Record<string, string> = {};
    const customFields: Record<string, string> = {};
    const orderedMappings = [...mappings].sort((a, b) => a.order - b.order);

    for (const m of orderedMappings) {
      if (!m.destinationKey) continue;
      const val = (cells[m.sourceColumnIndex] ?? '').trim();
      mapped[m.destinationKey] = val;
      if (
        m.isCustomField ||
        !['name', 'email', 'phone', 'roll_number', 'department', 'certificate_category'].includes(
          m.destinationKey,
        )
      ) {
        customFields[m.destinationKey] = val;
      }
    }

    let rowHasError = false;
    let rowIsDup = false;

    const emailVal = (mapped.email ?? '').trim();
    const nameVal = (mapped.name ?? '').trim();
    const phoneVal = (mapped.phone ?? '').trim();
    const rollVal = (mapped.roll_number ?? '').trim();
    const deptVal = (mapped.department ?? '').trim();

    if (requiredFields.includes('email')) {
      if (!emailVal) {
        issues.push({
          rowNumber,
          type: 'missing_required',
          field: 'email',
          message: `Row ${rowNumber}: Missing required Email address.`,
          rawRow,
        });
        rowHasError = true;
      } else if (!isValidEmailAddress(emailVal)) {
        issues.push({
          rowNumber,
          type: 'invalid_email',
          field: 'email',
          message: `Row ${rowNumber}: Invalid email "${emailVal}".`,
          rawRow,
        });
        rowHasError = true;
      } else {
        const lowerEmail = emailVal.toLowerCase();
        if (seenEmails.has(lowerEmail)) {
          issues.push({
            rowNumber,
            type: 'duplicate_email',
            field: 'email',
            message: `Row ${rowNumber}: Duplicate email "${emailVal}".`,
            rawRow,
          });
          rowIsDup = true;
          rowHasError = true;
        } else {
          seenEmails.add(lowerEmail);
        }
      }
    }

    if (requiredFields.includes('name') && mappings.some((m) => m.destinationKey === 'name') && !nameVal) {
      issues.push({
        rowNumber,
        type: 'missing_required',
        field: 'name',
        message: `Row ${rowNumber}: Missing required Name.`,
        rawRow,
      });
      rowHasError = true;
    }

    if (phoneVal && !isValidPhoneNumber(phoneVal)) {
      issues.push({
        rowNumber,
        type: 'invalid_phone',
        field: 'phone',
        message: `Row ${rowNumber}: Invalid phone number "${phoneVal}".`,
        rawRow,
      });
      rowHasError = true;
    }

    if (checkDuplicateRollNumbers && rollVal) {
      const lowerRoll = rollVal.toLowerCase();
      if (seenRolls.has(lowerRoll)) {
        issues.push({
          rowNumber,
          type: 'duplicate_roll',
          field: 'roll_number',
          message: `Row ${rowNumber}: Duplicate roll number "${rollVal}".`,
          rawRow,
        });
        rowIsDup = true;
        rowHasError = true;
      } else {
        seenRolls.add(lowerRoll);
      }
    }

    if (rowIsDup) duplicateRows += 1;
    if (rowHasError) {
      invalidRows += 1;
      return;
    }

    validRecords.push({
      rowNumber,
      name: nameVal || (emailVal ? emailVal.split('@')[0] : `Row ${rowNumber}`),
      email: emailVal,
      phone: phoneVal,
      rollNumber: rollVal,
      department: deptVal,
      certificateCategory: (mapped.certificate_category ?? '').trim() || undefined,
      customFields,
    });
  });

  return {
    totalRows: dataRows.length,
    validRows: validRecords.length,
    invalidRows,
    duplicateRows,
    readyToImport:
      conflictedDests.length === 0 &&
      (!requiredFields.includes('email') || emailMapped) &&
      validRecords.length > 0,
    issues,
    validRecords,
  };
}

export function extractTemplatePlaceholders(template: string): string[] {
  const keys = new Set<string>();
  const regex = /\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(template)) !== null) {
    keys.add(match[1].toLowerCase());
  }
  return Array.from(keys);
}

export function findMissingPlaceholdersInRecords(
  templates: string[],
  records: ImportMappedRecord[],
): string[] {
  if (records.length === 0) return [];
  const usedKeys = new Set<string>();
  for (const t of templates) {
    for (const k of extractTemplatePlaceholders(t)) usedKeys.add(k);
  }
  const missing: string[] = [];
  for (const key of usedKeys) {
    const hasValueInAny = records.some((r) => {
      if (key === 'name' || key === 'student_name') return Boolean(r.name?.trim());
      if (key === 'email') return Boolean(r.email?.trim());
      if (key === 'phone') return Boolean(r.phone?.trim());
      if (key === 'roll_number') return Boolean(r.rollNumber?.trim());
      if (key === 'department') return Boolean(r.department?.trim());
      if (key === 'certificate_type' || key === 'certificate_category') {
        return Boolean(r.certificateCategory?.trim());
      }
      return Boolean(r.customFields[key]?.trim());
    });
    if (!hasValueInAny) missing.push(key);
  }
  return missing;
}

export function buildRecordPlaceholderMap(
  record: ImportMappedRecord,
): Record<string, string | undefined> {
  return {
    ...record.customFields,
    name: record.name,
    student_name: record.name,
    email: record.email,
    phone: record.phone,
    roll_number: record.rollNumber,
    department: record.department,
    certificate_type: record.certificateCategory,
    certificate_category: record.certificateCategory,
  };
}

export function renderPersonalizedTemplate(
  template: string,
  values: Record<string, string | undefined>,
): string {
  return template.replace(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g, (_, rawKey: string) => {
    const k = rawKey.toLowerCase();
    const val = values[k] ?? values[rawKey];
    return typeof val === 'string' && val.trim().length > 0 ? val : '';
  });
}
