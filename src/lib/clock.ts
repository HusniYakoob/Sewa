/** The current time, read outside render code (keeps the React purity rule happy). */
export function nowMs(): number {
  return Date.now();
}
