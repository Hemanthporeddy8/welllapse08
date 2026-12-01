// Date helpers that always work on the viewer's local calendar day,
// so "today" never drifts across timezones.

export function localDay(d: Date = new Date()): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function parseDay(iso: string): Date {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

export const todayKey = () => localDay();

export function shiftDay(iso: string, delta: number): string {
  const d = parseDay(iso);
  d.setDate(d.getDate() + delta);
  return localDay(d);
}

export function dayLabel(iso: string): string {
  return parseDay(iso)
    .toLocaleDateString("en-GB", { day: "2-digit", month: "short" })
    .toUpperCase();
}

export function fullDay(iso: string): string {
  return parseDay(iso).toLocaleDateString("en-GB", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

/** Local calendar day of a timestamp (Date or ISO string). */
export function dayOf(ts: string | Date): string {
  return localDay(ts instanceof Date ? ts : new Date(ts));
}
