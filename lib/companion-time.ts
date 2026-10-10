import "server-only";

export const DEFAULT_COMPANION_TIMEZONE = "Asia/Yangon";

/** Reject offsets and POSIX abbreviations; retain named IANA zones and UTC. */
export function resolveCompanionTimezone(value?: string | null): string {
  const timezone = value ?? DEFAULT_COMPANION_TIMEZONE;
  if (!/^(?:UTC|[A-Za-z_]+(?:\/[A-Za-z0-9_+.-]+)+)$/.test(timezone)) {
    throw new Error("Invalid Companion timezone.");
  }
  try { new Intl.DateTimeFormat("en-US", { timeZone: timezone }).format(0); }
  catch { throw new Error("Invalid Companion timezone."); }
  return timezone;
}

/** One clock snapshot per chat submission, reused through tool follow-ups. */
export function buildCompanionClock(timezone?: string | null, now: Date = new Date()): string {
  const zone = resolveCompanionTimezone(timezone);
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: zone, calendar: "gregory", numberingSystem: "latn",
    year: "numeric", month: "2-digit", day: "2-digit", weekday: "long",
    hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23",
    timeZoneName: "longOffset",
  }).formatToParts(now);
  const part = (type: Intl.DateTimeFormatPartTypes) => parts.find(p => p.type === type)?.value;
  return `AUTHORITATIVE SERVER CLOCK (snapshot for this request)
UTC timestamp: ${now.toISOString()}
Parent timezone: ${zone}
Parent local date: ${part("year")}-${part("month")}-${part("day")}
Parent local weekday: ${part("weekday")}
Parent local time (24-hour): ${part("hour")}:${part("minute")}:${part("second")}
UTC offset: ${part("timeZoneName")}
Use this clock for current date/time; previous messages are historical, not a current clock.`;
}
