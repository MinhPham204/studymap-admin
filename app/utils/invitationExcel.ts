import * as XLSX from 'xlsx';

export type InvitationImportRole = 'STUDENT' | 'TEACHER';
export type InvitationRowStatus = 'VALID' | 'INVALID' | 'DUPLICATE' | 'CONFLICT';

export interface InvitationImportRow {
  key: string;
  rowNumber: number;
  email: string;
  role: string;
  status: InvitationRowStatus;
  message: string;
}

export interface InvitationRowInput {
  key: string;
  rowNumber: number;
  email: string;
  role: string;
}

export const MAX_INVITATION_FILE_BYTES = 5 * 1024 * 1024;
export const MAX_INVITATION_ROWS = 2000;
const VALID_ROLES = new Set<InvitationImportRole>(['STUDENT', 'TEACHER']);
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const IMPORTABLE_EXPORT_COLUMNS = new Set([
  'row', 'invitation status', 'email status', 'error code', 'message',
]);

export class InvitationWorkbookError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'InvitationWorkbookError';
  }
}

export function validateInvitationRows(inputs: InvitationRowInput[]): InvitationImportRow[] {
  const rows: InvitationImportRow[] = inputs.map((input) => {
    const email = input.email.trim().toLowerCase();
    const role = input.role.trim().toUpperCase();
    const messages: string[] = [];

    if (!email) messages.push('Email is required.');
    else if (email.length > 254 || !EMAIL_PATTERN.test(email)) messages.push('Enter a valid email address.');
    if (role && !VALID_ROLES.has(role as InvitationImportRole)) messages.push('Role must be STUDENT or TEACHER.');

    return { ...input, email, role, status: messages.length ? 'INVALID' as const : 'VALID' as const, message: messages.join(' ') };
  });

  const indexesByEmail = new Map<string, number[]>();
  rows.forEach((row, index) => {
    if (!row.email || !EMAIL_PATTERN.test(row.email)) return;
    const indexes = indexesByEmail.get(row.email) ?? [];
    indexes.push(index);
    indexesByEmail.set(row.email, indexes);
  });

  for (const indexes of indexesByEmail.values()) {
    if (indexes.length < 2) continue;
    const roles = new Set(indexes.map((index) => rows[index].role));
    if (roles.size > 1) {
      for (const index of indexes) {
        rows[index] = { ...rows[index], status: 'CONFLICT', message: 'This email has conflicting roles in the file.' };
      }
      continue;
    }
    for (const index of indexes.slice(1)) {
      rows[index] = { ...rows[index], status: 'DUPLICATE', message: 'A previous row already contains this email.' };
    }
  }

  return rows;
}

export async function parseInvitationWorkbook(file: File): Promise<InvitationImportRow[]> {
  if (!file.name.toLowerCase().endsWith('.xlsx')) throw new InvitationWorkbookError('Choose an .xlsx workbook.');
  if (file.size <= 0 || file.size > MAX_INVITATION_FILE_BYTES) throw new InvitationWorkbookError('The workbook must be smaller than 5 MB.');

  const workbook = XLSX.read(await file.arrayBuffer(), { type: 'array', cellFormula: true, sheetRows: MAX_INVITATION_ROWS + 2 });
  const sheetName = workbook.SheetNames[0];
  if (!sheetName) throw new InvitationWorkbookError('The workbook has no worksheet.');

  const sheet = workbook.Sheets[sheetName];
  const matrix = XLSX.utils.sheet_to_json<unknown[]>(sheet, { header: 1, defval: '', blankrows: true, raw: false });
  const headerRow = matrix[0]?.map((value) => String(value ?? '').trim().toLowerCase()) ?? [];
  const emailColumn = headerRow.indexOf('email');
  const roleColumn = headerRow.indexOf('role');
  if (emailColumn < 0) throw new InvitationWorkbookError('The first row must include an Email column.');
  if (headerRow.filter((value) => value === 'email').length > 1 || headerRow.filter((value) => value === 'role').length > 1) {
    throw new InvitationWorkbookError('The workbook cannot contain duplicate Email or Role columns.');
  }
  if (headerRow.some((value) => value && value !== 'email' && value !== 'role' && !IMPORTABLE_EXPORT_COLUMNS.has(value))) {
    throw new InvitationWorkbookError('Use only the Email and Role columns from the template.');
  }

  const dataRows = matrix.slice(1);
  if (dataRows.length > MAX_INVITATION_ROWS) throw new InvitationWorkbookError(`A workbook can contain at most ${MAX_INVITATION_ROWS} data rows.`);
  const inputs: InvitationRowInput[] = [];

  dataRows.forEach((values, index) => {
    const emailValue = String(values[emailColumn] ?? '').trim();
    const roleValue = roleColumn < 0 ? '' : String(values[roleColumn] ?? '').trim();
    if (!emailValue && !roleValue) return;

    const rowNumber = index + 2;
    const formulaCells = [emailColumn, roleColumn].filter((column) => column >= 0).some((column) => {
      const cell = sheet[XLSX.utils.encode_cell({ r: rowNumber - 1, c: column })] as XLSX.CellObject | undefined;
      return Boolean(cell?.f);
    });
    inputs.push({
      key: `row-${rowNumber}`,
      rowNumber,
      email: formulaCells ? '' : emailValue,
      role: formulaCells ? 'FORMULA' : roleValue,
    });
  });

  return validateInvitationRows(inputs);
}

export function createInvitationTemplateWorkbook(): XLSX.WorkBook {
  const sheet = XLSX.utils.aoa_to_sheet([
    ['Email', 'Role'],
    ['student01@example.com', 'STUDENT'],
    ['teacher01@example.com', 'TEACHER'],
  ]);
  sheet['!cols'] = [{ wch: 34 }, { wch: 16 }];
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, sheet, 'Invitations');
  return workbook;
}

export function downloadInvitationTemplate(): void {
  XLSX.writeFile(createInvitationTemplateWorkbook(), 'studymap-invitation-template.xlsx');
}

export function createInvitationResultsWorkbook(rows: Array<Record<string, string>>): XLSX.WorkBook {
  const safe = (value: string | undefined) => {
    const text = value ?? '';
    return /^[\s\u0000-\u001f\ufeff]*[=+\-@]/.test(text) ? `'${text}` : text;
  };
  const headers = ['Row', 'Email', 'Role', 'Invitation Status', 'Email Status', 'Error Code', 'Message'];
  const sheet = XLSX.utils.aoa_to_sheet([
    headers,
    ...rows.map((row) => headers.map((header) => safe(row[header]))),
  ]);
  for (const address of Object.keys(sheet)) {
    if (address.startsWith('!')) continue;
    (sheet[address] as XLSX.CellObject).t = 's';
  }
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, sheet, 'Invitation Results');
  return workbook;
}

export function exportInvitationRows(rows: Array<Record<string, string>>, fileName: string): void {
  XLSX.writeFile(createInvitationResultsWorkbook(rows), fileName);
}
