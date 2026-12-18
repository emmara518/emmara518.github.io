/**
 * <input type="datetime-local"> hands back a wall-clock string with no zone:
 * "2026-12-20T18:00". The API contract is z.string().datetime(), which rejects
 * it — so creating an exam with an availability window failed with a 422 and
 * the admin could not tell why.
 *
 * These helpers convert between that wall clock and a real instant, treating the
 * wall clock as Africa/Cairo. The offset is read from the browser's own tz
 * database for that date, so Egypt's DST (UTC+2 / UTC+3) is handled without
 * hardcoding a number.
 */

const ZONE = "Africa/Cairo";

function zoneOffsetMs(instant: number): number {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: ZONE,
    hour12: false,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).formatToParts(new Date(instant));
  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value ?? 0);
  const asUtc = Date.UTC(get("year"), get("month") - 1, get("day"), get("hour") % 24, get("minute"), get("second"));
  return asUtc - instant;
}

/** "2026-12-20T18:00" (Cairo wall clock) -> "2026-12-20T16:00:00.000Z" */
export function cairoWallClockToIso(local: string): string | undefined {
  if (!local) return undefined;
  const [datePart, timePart] = local.split("T");
  if (!datePart || !timePart) return undefined;
  const [y, m, d] = datePart.split("-").map(Number);
  const [hh, mm] = timePart.split(":").map(Number);
  if ([y, m, d, hh, mm].some((n) => !Number.isFinite(n))) return undefined;
  const guess = Date.UTC(y, m - 1, d, hh, mm);
  const offset = zoneOffsetMs(guess);
  return new Date(guess - offset).toISOString();
}

/** An instant back to the value a datetime-local input expects, in Cairo time. */
export function isoToCairoWallClock(iso: string | Date | null | undefined): string {
  if (!iso) return "";
  const instant = typeof iso === "string" ? new Date(iso) : iso;
  if (Number.isNaN(instant.getTime())) return "";
  const shifted = new Date(instant.getTime() + zoneOffsetMs(instant.getTime()));
  return shifted.toISOString().slice(0, 16);
}

export const CAIRO_ZONE_LABEL = "بتوقيت القاهرة";
