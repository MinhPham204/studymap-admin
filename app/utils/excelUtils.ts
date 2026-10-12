import * as XLSX from 'xlsx';

export interface ImportColumnConfig {
  key: string;
  header: string;
  required: boolean;
  validate?: (value: string) => string | null;
}

export interface ImportRow {
  [key: string]: unknown;
  _errors: string[];
  _rowIndex: number;
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function validateRow(
  row: Record<string, string>,
  columns: ImportColumnConfig[],
): string[] {
  const errors: string[] = [];

  for (const col of columns) {
    const value = (row[col.key] ?? '').trim();

    if (col.required && !value) {
      errors.push(`${col.header} is required`);
      continue;
    }

    if (value && col.validate) {
      const err = col.validate(value);
      if (err) errors.push(err);
    }
  }

  return errors;
}

export async function parseExcelFile(
  file: File,
  columns: ImportColumnConfig[],
): Promise<ImportRow[]> {
  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: 'array' });
  const sheetName = workbook.SheetNames[0];
  if (!sheetName) return [];

  const sheet = workbook.Sheets[sheetName];
  const jsonRows = XLSX.utils.sheet_to_json<Record<string, string>>(sheet, {
    defval: '',
  });

  // Build a header-to-key mapping (case-insensitive)
  const headerMap = new Map<string, string>();
  for (const col of columns) {
    headerMap.set(col.header.toLowerCase(), col.key);
  }

  const rows: ImportRow[] = jsonRows.map((raw, idx) => {
    // Map Excel headers to our keys
    const mapped: Record<string, string> = {};
    for (const [excelHeader, value] of Object.entries(raw)) {
      const key = headerMap.get(excelHeader.toLowerCase());
      if (key) {
        mapped[key] = String(value).trim();
      }
    }

    // Default status to "active" if not provided
    if (!mapped['status']) {
      mapped['status'] = 'active';
    }

    const errors = validateRow(mapped, columns);
    return { ...mapped, _errors: errors, _rowIndex: idx + 2 }; // +2: 1-indexed + header row
  });

  // Duplicate email detection
  const emailCount = new Map<string, number>();
  for (const row of rows) {
    const email = (row['email'] as string)?.toLowerCase();
    if (email) {
      emailCount.set(email, (emailCount.get(email) ?? 0) + 1);
    }
  }
  for (const row of rows) {
    const email = (row['email'] as string)?.toLowerCase();
    if (email && (emailCount.get(email) ?? 0) > 1) {
      row._errors.push('Duplicate email in file');
    }
  }

  return rows;
}

export function generateExcelFile(
  data: Record<string, string>[],
  columns: ImportColumnConfig[],
  fileName: string,
): void {
  const headers = columns.map((c) => c.header);
  const wsData = [
    headers,
    ...data.map((row) => columns.map((c) => row[c.key] ?? '')),
  ];

  const ws = XLSX.utils.aoa_to_sheet(wsData);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Data');
  XLSX.writeFile(wb, fileName);
}

export function downloadTemplate(
  columns: ImportColumnConfig[],
  fileName: string,
): void {
  const headers = columns.map((c) => c.header);
  const example = columns.map((c) => {
    if (c.key === 'name') return 'John Doe';
    if (c.key === 'email') return 'john@example.com';
    if (c.key === 'status') return 'active';
    return '';
  });

  const ws = XLSX.utils.aoa_to_sheet([headers, example]);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Template');
  XLSX.writeFile(wb, fileName);
}

// Common column configs for reuse
export const emailValidator = (value: string): string | null => {
  if (!EMAIL_REGEX.test(value)) return 'Invalid email format';
  return null;
};

export const nameValidator = (value: string): string | null => {
  if (value.length < 2) return 'Name must be at least 2 characters';
  return null;
};

export const statusValidator = (value: string): string | null => {
  if (!['active', 'inactive'].includes(value.toLowerCase()))
    return 'Status must be "active" or "inactive"';
  return null;
};
