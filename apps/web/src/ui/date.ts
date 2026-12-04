// The UI date form, month abbreviation, day, year (copy.md, 04:2.7, 04:4.13). The one place the page turns an
// ISO 8601 date or date-time into the UI form; the card, panel, epitaph and report use only this.
// The month abbreviations come from content/ (04:7.11). Pure: no clock, no time zone. The calendar
// date is the one written in the string, so a date-time is never moved to another zone.
import type { UiMonths } from "./content.js";

const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})(?:$|T)/;

export function formatUiDate(iso: string, months: UiMonths): string {
  const m = ISO_DATE.exec(iso);
  const month = m ? Number(m[2]) : 0;
  const day = m ? Number(m[3]) : 0;
  if (!m || month < 1 || month > 12 || day < 1 || day > 31) throw new RangeError("not an ISO 8601 date");
  return `${months[month - 1]} ${day}, ${m[1]}`;
}

// Spec 09: today's date in ISO form, for the letter's default date; the UI form comes from formatUiDate.
export function todayIso(now: Date = new Date()): string {
  return now.toISOString().slice(0, 10);
}