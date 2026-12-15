import test from 'node:test';
import assert from 'node:assert/strict';
import { buildZipArchive } from './zip-builder';
import {
  buildAutoMappingsFromColumns,
  buildRecordPlaceholderMap,
  buildXlsxBufferFromRows,
  DEFAULT_IMPORT_DESTINATION_FIELDS,
  findMissingPlaceholdersInRecords,
  inspectWorksheetColumns,
  parseSpreadsheetBuffer,
  renderPersonalizedTemplate,
  validateAndMapSpreadsheetRows,
} from './spreadsheet-engine';

function createSyntheticXlsxBuffer(): Buffer {
  const workbookXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
  <workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
    <sheets>
      <sheet name="Participants" sheetId="1" r:id="rId1"/>
      <sheet name="Summary" sheetId="2" r:id="rId2"/>
    </sheets>
  </workbook>`;

  const relsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
  <Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
    <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>
    <Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet2.xml"/>
  </Relationships>`;

  const sharedStringsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
  <sst xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" count="7" uniqueCount="7">
    <si><t>Mail ID</t></si>
    <si><t>Full Name</t></si>
    <si><t>Roll No</t></si>
    <si><t>Contact Number</t></si>
    <si><t>ananya@buildx.edu</t></si>
    <si><t>Ananya Rao</t></si>
    <si><t>24CSE099</t></si>
  </sst>`;

  const sheet1Xml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
  <worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
    <sheetData>
      <row r="1">
        <c r="A1" t="s"><v>0</v></c>
        <c r="B1" t="s"><v>1</v></c>
        <c r="C1" t="s"><v>2</v></c>
        <c r="D1" t="s"><v>3</v></c>
      </row>
      <row r="2">
        <c r="A2" t="s"><v>4</v></c>
        <c r="B2" t="s"><v>5</v></c>
        <c r="C2" t="s"><v>6</v></c>
        <c r="D2" t="inlineStr"><is><t>+91 98490 55501</t></is></c>
      </row>
    </sheetData>
  </worksheet>`;

  const sheet2Xml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
  <worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
    <sheetData>
      <row r="1"><c r="A1" t="inlineStr"><is><t>Notes</t></is></c></row>
    </sheetData>
  </worksheet>`;

  return buildZipArchive([
    { fileName: 'xl/workbook.xml', data: Buffer.from(workbookXml, 'utf8') },
    { fileName: 'xl/_rels/workbook.xml.rels', data: Buffer.from(relsXml, 'utf8') },
    { fileName: 'xl/sharedStrings.xml', data: Buffer.from(sharedStringsXml, 'utf8') },
    { fileName: 'xl/worksheets/sheet1.xml', data: Buffer.from(sheet1Xml, 'utf8') },
    { fileName: 'xl/worksheets/sheet2.xml', data: Buffer.from(sheet2Xml, 'utf8') },
  ]);
}

test('parses multi-sheet XLSX and auto-detects arbitrary column names & ordering', () => {
  const xlsxBuf = createSyntheticXlsxBuffer();
  const parsed = parseSpreadsheetBuffer(xlsxBuf, 'registrations.xlsx');

  assert.equal(parsed.format, 'xlsx');
  assert.equal(parsed.worksheets.length, 2);
  assert.equal(parsed.worksheets[0].name, 'Participants');
  assert.equal(parsed.worksheets[0].rowCount, 2);

  const cols = inspectWorksheetColumns(parsed.worksheets[0], 0);
  const mappings = buildAutoMappingsFromColumns(cols, DEFAULT_IMPORT_DESTINATION_FIELDS);

  const mapByHeader = Object.fromEntries(mappings.map((m) => [m.sourceHeader, m.destinationKey]));
  assert.equal(mapByHeader['Mail ID'], 'email');
  assert.equal(mapByHeader['Full Name'], 'name');
  assert.equal(mapByHeader['Roll No'], 'roll_number');
  assert.equal(mapByHeader['Contact Number'], 'phone');

  const summary = validateAndMapSpreadsheetRows({
    worksheet: parsed.worksheets[0],
    headerRowIndex: 0,
    mappings,
  });
  assert.equal(summary.readyToImport, true);
  assert.equal(summary.validRows, 1);
  assert.equal(summary.validRecords[0].email, 'ananya@buildx.edu');
  assert.equal(summary.validRecords[0].rollNumber, '24CSE099');
});

test('blocks macro-enabled xlsm/xlsb and embedded vbaProject.bin', () => {
  assert.throws(
    () => parseSpreadsheetBuffer(Buffer.from('dummy'), 'macros.xlsm'),
    /Macro-enabled/,
  );

  const macroZip = buildZipArchive([
    { fileName: 'xl/vbaProject.bin', data: Buffer.from('vba', 'utf8') },
    { fileName: 'xl/workbook.xml', data: Buffer.from('<workbook/>', 'utf8') },
  ]);
  assert.throws(
    () => parseSpreadsheetBuffer(macroZip, 'sneaky.xlsx'),
    /macros/i,
  );
});

test('validates invalid emails, duplicates, missing required fields, and renders personalized placeholders', () => {
  const csv = [
    'Email Address,Student Name,Department,Roll No,Track',
    'kiran@buildx.edu,Kiran Kumar,ECE,24ECE010,Robotics',
    'bad-email,No Email Guy,CSE,24CSE002,AI',
    'kiran@buildx.edu,Duplicate Kiran,ECE,24ECE010,Robotics',
    ',Missing Email,ME,24ME005,CAD',
    'priya@buildx.edu,Priya Nair,IT,24IT019,Cloud',
  ].join('\n');

  const parsed = parseSpreadsheetBuffer(Buffer.from(csv, 'utf8'), 'guests.csv');
  const cols = inspectWorksheetColumns(parsed.worksheets[0], 0);
  const customTrackField = {
    key: 'track',
    label: 'Track',
    required: false,
    isCustom: true,
    aliases: ['track'],
  };
  const mappings = buildAutoMappingsFromColumns(
    inspectWorksheetColumns(parsed.worksheets[0], 0, [
      ...DEFAULT_IMPORT_DESTINATION_FIELDS,
      customTrackField,
    ]),
    [...DEFAULT_IMPORT_DESTINATION_FIELDS, customTrackField],
  );
  assert.ok(cols.length === 5);

  const validation = validateAndMapSpreadsheetRows({
    worksheet: parsed.worksheets[0],
    headerRowIndex: 0,
    mappings,
    checkDuplicateRollNumbers: true,
  });

  assert.equal(validation.totalRows, 5);
  assert.equal(validation.validRows, 2);
  assert.equal(validation.invalidRows, 3);
  assert.equal(validation.duplicateRows, 1);

  const first = validation.validRecords[0];
  const map = buildRecordPlaceholderMap(first);
  const rendered = renderPersonalizedTemplate(
    'Hello {{name}} ({{roll_number}}) from {{department}} in track {{track}}',
    map,
  );
  assert.equal(rendered, 'Hello Kiran Kumar (24ECE010) from ECE in track Robotics');

  const missing = findMissingPlaceholdersInRecords(
    ['Hi {{name}} - {{nonexistent_field}}'],
    validation.validRecords,
  );
  assert.deepEqual(missing, ['nonexistent_field']);
});

test('builds real XLSX template workbook and maps reordered uploaded headers accurately', () => {
  const xlsxBuf = buildXlsxBufferFromRows(
    [
      ['Organization Name', 'Mail ID', 'Roll No', 'Participant Name', 'Domain'],
      ['Google Developer Groups', 'aarav@buildx.edu', '24CS008', 'Aarav', 'AI & ML'],
    ],
    'Outreach',
  );
  const parsed = parseSpreadsheetBuffer(xlsxBuf, 'outreach-template.xlsx');
  assert.equal(parsed.worksheets[0]?.name, 'Outreach');
  assert.equal(parsed.worksheets[0]?.rowCount, 2);

  const customCols = [
    ...DEFAULT_IMPORT_DESTINATION_FIELDS,
    {
      key: 'organization',
      label: 'Organization Name',
      required: false,
      isCustom: true,
      aliases: ['organization name', 'organization'],
    },
    {
      key: 'domain',
      label: 'Domain',
      required: false,
      isCustom: true,
      aliases: ['domain'],
    },
  ];
  const cols = inspectWorksheetColumns(parsed.worksheets[0]!, 0, customCols);
  const auto = buildAutoMappingsFromColumns(cols, customCols);
  const mapByHeader = Object.fromEntries(auto.map((m) => [m.sourceHeader, m.destinationKey]));
  assert.equal(mapByHeader['Mail ID'], 'email');
  assert.equal(mapByHeader['Participant Name'], 'name');
  assert.equal(mapByHeader['Organization Name'], 'organization');
  assert.equal(mapByHeader['Domain'], 'domain');

  const check = validateAndMapSpreadsheetRows({
    worksheet: parsed.worksheets[0]!,
    headerRowIndex: 0,
    mappings: auto,
    requiredFields: ['email', 'name'],
  });
  assert.equal(check.readyToImport, true);
  assert.equal(check.validRecords[0]?.customFields.organization, 'Google Developer Groups');
  assert.equal(check.validRecords[0]?.customFields.domain, 'AI & ML');
});
