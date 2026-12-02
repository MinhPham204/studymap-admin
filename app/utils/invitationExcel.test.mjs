import assert from 'node:assert/strict';
import test from 'node:test';
import * as XLSX from 'xlsx';
import {
  InvitationWorkbookError,
  createInvitationResultsWorkbook,
  createInvitationTemplateWorkbook,
  parseInvitationWorkbook,
  validateInvitationRows,
} from './invitationExcel.ts';

function workbookFile(rows, name = 'users.xlsx') {
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, XLSX.utils.aoa_to_sheet(rows), 'Invitations');
  const bytes = XLSX.write(workbook, { type: 'buffer', bookType: 'xlsx' });
  return new File([bytes], name);
}

test('validates email, role, blank rows, and normalization', () => {
  const rows = validateInvitationRows([
    { key: 'one', rowNumber: 2, email: '  User@Example.com ', role: 'student' },
    { key: 'two', rowNumber: 3, email: '', role: 'ADMIN' },
  ]);
  assert.deepEqual(rows.map(({ email, role, status }) => ({ email, role, status })), [
    { email: 'user@example.com', role: 'STUDENT', status: 'VALID' },
    { email: '', role: 'ADMIN', status: 'INVALID' },
  ]);
});

test('keeps first duplicate with the same role and flags conflicting roles', () => {
  const rows = validateInvitationRows([
    { key: 'one', rowNumber: 2, email: 'a@example.com', role: 'STUDENT' },
    { key: 'two', rowNumber: 3, email: 'A@example.com', role: 'student' },
    { key: 'three', rowNumber: 4, email: 'b@example.com', role: 'STUDENT' },
    { key: 'four', rowNumber: 5, email: 'b@example.com', role: 'TEACHER' },
  ]);
  assert.deepEqual(rows.map((row) => row.status), ['VALID', 'DUPLICATE', 'CONFLICT', 'CONFLICT']);
});

test('parses Email and optional Role headers and ignores fully blank rows', async () => {
  const rows = await parseInvitationWorkbook(workbookFile([
    ['Email', 'Role'], ['student@example.com', 'STUDENT'], ['', ''], ['teacher@example.com', ''],
  ]));
  assert.deepEqual(rows.map(({ rowNumber, email, role, status }) => ({ rowNumber, email, role, status })), [
    { rowNumber: 2, email: 'student@example.com', role: 'STUDENT', status: 'VALID' },
    { rowNumber: 4, email: 'teacher@example.com', role: '', status: 'VALID' },
  ]);
});

test('rejects missing or unsupported headers and non-xlsx files', async () => {
  await assert.rejects(parseInvitationWorkbook(workbookFile([['Address'], ['a@example.com']])), InvitationWorkbookError);
  await assert.rejects(parseInvitationWorkbook(workbookFile([['Email', 'Name'], ['a@example.com', 'A']])), InvitationWorkbookError);
  await assert.rejects(parseInvitationWorkbook(workbookFile([['Email'], ['a@example.com']], 'users.xls')), InvitationWorkbookError);
});

test('reimports failed-row exports while ignoring result columns', async () => {
  const rows = await parseInvitationWorkbook(workbookFile([
    ['Row', 'Email', 'Role', 'Invitation Status', 'Email Status', 'Error Code', 'Message'],
    ['2', 'retry@example.com', 'TEACHER', 'FAILED', 'UNKNOWN', 'SMTP_SEND_FAILED', 'Try again'],
  ], 'failed.xlsx'));
  assert.equal(rows.length, 1);
  assert.equal(rows[0].email, 'retry@example.com');
  assert.equal(rows[0].role, 'TEACHER');
  assert.equal(rows[0].status, 'VALID');
});

test('does not accept formula cells as email or role values', async () => {
  const workbook = XLSX.utils.book_new();
  const sheet = XLSX.utils.aoa_to_sheet([['Email', 'Role'], ['safe@example.com', 'STUDENT']]);
  sheet.B2 = { t: 's', f: '"STUDENT"', v: 'STUDENT' };
  XLSX.utils.book_append_sheet(workbook, sheet, 'Invitations');
  const bytes = XLSX.write(workbook, { type: 'buffer', bookType: 'xlsx' });
  const rows = await parseInvitationWorkbook(new File([bytes], 'formula.xlsx'));
  assert.equal(rows[0].status, 'INVALID');
});

test('creates a readable template with only the supported columns and roles', () => {
  const workbook = createInvitationTemplateWorkbook();
  const bytes = XLSX.write(workbook, { type: 'buffer', bookType: 'xlsx' });
  const roundTrip = XLSX.read(bytes, { type: 'buffer' });
  const rows = XLSX.utils.sheet_to_json(roundTrip.Sheets.Invitations, { header: 1 });
  assert.deepEqual(rows[0], ['Email', 'Role']);
  assert.deepEqual(rows[1], ['student01@example.com', 'STUDENT']);
  assert.deepEqual(rows[2], ['teacher01@example.com', 'TEACHER']);
});

test('exports formula-like values as text and escapes spreadsheet triggers', () => {
  const workbook = createInvitationResultsWorkbook([{
    Row: '2', Email: '=HYPERLINK("https://example.com")', Role: 'STUDENT',
    'Invitation Status': 'FAILED', 'Email Status': 'UNKNOWN', 'Error Code': '', Message: '+SUM(1,1)',
  }]);
  const sheet = workbook.Sheets['Invitation Results'];
  assert.equal(sheet.B2.t, 's');
  assert.equal(sheet.B2.v, "'=HYPERLINK(\"https://example.com\")");
  assert.equal(sheet.G2.t, 's');
  assert.equal(sheet.G2.v, "'+SUM(1,1)");
});
