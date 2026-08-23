/**
 * Shared export utilities for the admin dashboard.
 * Provides CSV and JSON download functions with proper escaping,
 * UTF-8 BOM for Excel compatibility, and CSV-injection protection.
 */

/**
 * Escape a single CSV field value.
 * - Wraps in double-quotes if it contains commas, quotes, or newlines
 * - Doubles internal double-quotes
 * - Prefixes formula-trigger characters (=, +, -, @) with a single quote
 */
function escapeCSVField(value: string): string {
  // CSV injection protection: prefix formula-trigger chars
  let safe = value;
  if (/^[=+\-@]/.test(safe)) {
    safe = "'" + safe;
  }

  // If the field contains comma, double-quote, or newline, wrap in quotes
  if (/[",\n\r]/.test(safe)) {
    safe = '"' + safe.replace(/"/g, '""') + '"';
  }

  return safe;
}

/**
 * Convert a cell value to a safe string.
 * null/undefined become empty string; numbers and booleans are stringified.
 */
function toCSVString(value: string | number | boolean | null | undefined): string {
  if (value === null || value === undefined) return '';
  return String(value);
}

/**
 * Generate a date suffix for filenames in YYYY-MM-DD format.
 */
function dateSuffix(): string {
  return new Date().toISOString().slice(0, 10);
}

/**
 * Download data as a CSV file.
 *
 * @param filename - Base filename (without date suffix or .csv extension)
 * @param headers  - Column header labels
 * @param rows     - Array of rows, each row is an array of cell values
 */
export function downloadCSV(
  filename: string,
  headers: string[],
  rows: (string | number | boolean | null | undefined)[][]
): void {
  const escapedHeaders = headers.map(escapeCSVField);
  const escapedRows = rows.map(row => row.map(cell => escapeCSVField(toCSVString(cell))));

  // UTF-8 BOM for Excel compatibility (ensures ₦ and other Unicode render correctly)
  const BOM = '\uFEFF';
  const csvContent =
    BOM +
    escapedHeaders.join(',') + '\n' +
    escapedRows.map(r => r.join(',')).join('\n');

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${filename}-${dateSuffix()}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

/**
 * Download data as a JSON file.
 *
 * @param filename - Base filename (without date suffix or .json extension)
 * @param data     - Any JSON-serializable data
 */
export function downloadJSON(filename: string, data: unknown): void {
  const json = JSON.stringify(data, null, 2);
  const BOM = '\uFEFF';
  const blob = new Blob([BOM + json], { type: 'application/json;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${filename}-${dateSuffix()}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

/**
 * Build a multi-section CSV string and download it.
 * Each section has a title row and its own headers/rows.
 * Sections are separated by blank rows for readability.
 *
 * @param filename - Base filename
 * @param sections - Array of { title, headers, rows }
 */
export function downloadMultiSectionCSV(
  filename: string,
  sections: { title: string; headers: string[]; rows: (string | number | boolean | null | undefined)[][] }[]
): void {
  const BOM = '\uFEFF';
  const parts: string[] = [];

  sections.forEach((section, idx) => {
    // Section title as a single-cell row
    parts.push(escapeCSVField(section.title));

    // Headers
    parts.push(section.headers.map(escapeCSVField).join(','));

    // Data rows
    section.rows.forEach(row => {
      parts.push(row.map(cell => escapeCSVField(toCSVString(cell))).join(','));
    });

    // Blank row between sections (not after the last one)
    if (idx < sections.length - 1) {
      parts.push('');
    }
  });

  const csvContent = BOM + parts.join('\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${filename}-${dateSuffix()}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
