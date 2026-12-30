/**
 * Phone app version numbers, such as "1.0.10". Each part compares as a
 * number, so 1.0.10 is newer than 1.0.9 and 2.1.01 is the same as 2.1.1
 * (as version_parts does in the database, migration 0048).
 */
export const VERSION_PATTERN = /^\d{1,4}(\.\d{1,4}){0,3}$/;

export function isVersion(v: unknown): v is string {
  return typeof v === "string" && VERSION_PATTERN.test(v);
}

/** 1 if a is newer, -1 if older, 0 if the same. */
export function compareVersions(a: string, b: string): number {
  const x = a.split(".").map((n) => parseInt(n, 10) || 0);
  const y = b.split(".").map((n) => parseInt(n, 10) || 0);
  for (let i = 0; i < Math.max(x.length, y.length); i++) {
    const d = (x[i] ?? 0) - (y[i] ?? 0);
    if (d) return d > 0 ? 1 : -1;
  }
  return 0;
}
