// RFC 4180 CSV: quote a field when it holds a comma, quote or line break.

function field(value: unknown): string {
  const text = value === null || value === undefined ? "" : String(value);
  // A leading =, +, -, @, tab or carriage return makes spreadsheets run the cell as a formula.
  const safe = /^[=+\-@\t\r]/.test(text) ? `'${text}` : text;
  return /[",\r\n]/.test(safe) ? `"${safe.replaceAll('"', '""')}"` : safe;
}

/** With a byte order mark, so Excel reads the file as UTF-8 and keeps umlauts intact. */
export function toCsv<T>(rows: T[], columns: { header: string; value: (row: T) => unknown }[]): string {
  const lines = [columns.map((c) => field(c.header)).join(",")];
  for (const row of rows) lines.push(columns.map((c) => field(c.value(row))).join(","));
  return "﻿" + lines.join("\r\n") + "\r\n";
}
