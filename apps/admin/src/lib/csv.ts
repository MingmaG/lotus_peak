/**
 * Rows → CSV, for a download the office opens in a spreadsheet.
 *
 * Thirty lines rather than a dependency. Two things it does that a naive
 * `join(',')` does not:
 *
 * - **Quotes every cell** and doubles the quotes inside, so a message with a
 *   comma or a line break in it stays one cell.
 * - **Defuses formulas.** These cells are typed by the public — an enquiry's
 *   name and message — and a spreadsheet runs a cell that starts with `=`,
 *   `+`, `-` or `@` as a formula. A leading apostrophe makes it text again,
 *   which is the mitigation OWASP recommends for CSV injection.
 *
 * A byte-order mark goes first so Excel reads it as UTF-8; without it a
 * traveller called Søren arrives as SÃ¸ren.
 */

type Cell = string | number | boolean | null | undefined;

function cell(value: Cell): string {
  if (value === null || value === undefined) return '""';
  let text = String(value);
  if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return `"${text.replace(/"/g, '""')}"`;
}

export function toCsv(header: string[], rows: Cell[][]): string {
  return '﻿' + [header, ...rows].map((row) => row.map(cell).join(',')).join('\r\n') + '\r\n';
}
