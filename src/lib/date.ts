import { Temporal } from "@js-temporal/polyfill";

export const DEFAULT_TIMEZONE = "Africa/Kinshasa";

export function validTimezone(timezone: string) {
  try {
    new Intl.DateTimeFormat("fr", { timeZone: timezone }).format();
    return !/^[+-]/.test(timezone);
  } catch {
    return false;
  }
}

export function fromLocal(value: string, timezone: string) {
  const local = Temporal.PlainDateTime.from(value);
  return new Date(local.toZonedDateTime(timezone, { disambiguation: "reject" }).epochMilliseconds);
}

export function localInput(date: Date, timezone: string) {
  return Temporal.Instant.fromEpochMilliseconds(+date).toZonedDateTimeISO(timezone)
    .toPlainDateTime().toString({ smallestUnit: "minute" });
}

export function weddingDate(value: string) {
  return new Intl.DateTimeFormat("fr-FR", { dateStyle: "long", timeZone: "UTC" }).format(new Date(value + "T12:00:00Z"));
}

export function eventDate(value: string, timezone: string) {
  return new Intl.DateTimeFormat("fr-FR", { dateStyle: "long", timeStyle: "short", timeZone: timezone })
    .format(new Date(value));
}
