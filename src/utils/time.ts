export const DAY = 24 * 3600_000; // milliseconds

/** `2026-12-30`, where the machine is. */
export function toDay(time: number): string {
  return new Date(time).toLocaleDateString("sv");
}
