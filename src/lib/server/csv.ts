import "server-only";

/**
 * Build a CSV file. Cells that a spreadsheet would treat as a formula
 * (starting with = + - @ or a tab) are prefixed with an apostrophe, so a
 * name typed by a user can never run as a formula on the admin's computer.
 */
function cell(v: unknown): string {
  let s = v == null ? "" : String(v);
  if (/^[=+\-@\t\r]/.test(s) && !/^-?\d+(\.\d+)?$/.test(s)) s = `'${s}`;
  if (/[",\n\r]/.test(s)) s = `"${s.replace(/"/g, '""')}"`;
  return s;
}

export function toCsv(header: string[], rows: unknown[][]): string {
  return [header, ...rows].map((r) => r.map(cell).join(",")).join("\r\n") + "\r\n";
}
