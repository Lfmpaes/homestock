// CSV building shared by every export. Rules:
// - Text cells are always quoted, with embedded quotes doubled, so commas, quotes, and line breaks are safe.
// - Text that starts with `=`, `+`, `-`, `@`, a tab, or a carriage return would be run as a formula by Excel,
//   LibreOffice, and Google Sheets, so it is prefixed with a single quote (formula injection, OWASP "CSV Injection").
// - Finite numbers are exempt and written bare: they are real numeric values (a negative quantity is `-3`, not a
//   formula) and cannot carry text. A numeric-looking *string* such as "-3" is still treated as text and prefixed.
// - Rows end with CRLF (RFC 4180).

export type CsvCell = string | number | boolean | null | undefined;

const FORMULA_TRIGGER = /^[=+\-@\t\r]/;

export function csvCell(value: CsvCell) {
  if (value === null || value === undefined) return '""';
  if (typeof value === "number") return Number.isFinite(value) ? String(value) : '""';
  if (typeof value === "boolean") return value ? '"true"' : '"false"';

  const safe = FORMULA_TRIGGER.test(value) ? `'${value}` : value;
  return `"${safe.replaceAll('"', '""')}"`;
}

export function toCsv(rows: CsvCell[][]) {
  return rows.map((row) => row.map(csvCell).join(",")).join("\r\n");
}
