// Calendar export so payment reminders land in any calendar app:
// an .ics file (Apple Calendar, Outlook, Google, Proton, Fastmail...) plus
// one-click "add to Google / Outlook" links for single events.
import type { Frequency } from "./types";

export interface CalendarEvent {
  uid: string;
  title: string;
  date: string; // YYYY-MM-DD (all-day)
  description?: string;
  frequency: Frequency;
  /** remind this many days before (default 2) */
  alarmDaysBefore?: number;
}

const RRULE: Partial<Record<Frequency, string>> = {
  WEEKLY: "FREQ=WEEKLY",
  BIWEEKLY: "FREQ=WEEKLY;INTERVAL=2",
  MONTHLY: "FREQ=MONTHLY",
  SEMIMONTHLY: "FREQ=MONTHLY", // second date is exported as its own event
  QUARTERLY: "FREQ=MONTHLY;INTERVAL=3",
  YEARLY: "FREQ=YEARLY",
};

const compact = (iso: string) => iso.replaceAll("-", "");
const escape = (s: string) => s.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
const nextDay = (iso: string) => {
  const [y, m, d] = iso.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + 1));
  return dt.toISOString().slice(0, 10);
};

/** Fold long lines at 75 octets as RFC 5545 requires. */
function fold(line: string) {
  if (line.length <= 74) return line;
  const parts: string[] = [];
  let rest = line;
  parts.push(rest.slice(0, 74));
  rest = rest.slice(74);
  while (rest.length > 0) {
    parts.push(" " + rest.slice(0, 73));
    rest = rest.slice(73);
  }
  return parts.join("\r\n");
}

export function buildICS(events: CalendarEvent[], now = new Date()): string {
  const stamp = now.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
  const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//FinBud//Payment Reminders//EN", "CALSCALE:GREGORIAN", "METHOD:PUBLISH", "X-WR-CALNAME:FinBud payments"];
  for (const e of events) {
    lines.push(
      "BEGIN:VEVENT",
      `UID:${e.uid}@finbud.app`,
      `DTSTAMP:${stamp}`,
      `DTSTART;VALUE=DATE:${compact(e.date)}`,
      `DTEND;VALUE=DATE:${compact(nextDay(e.date))}`,
      `SUMMARY:${escape(e.title)}`,
    );
    if (e.description) lines.push(`DESCRIPTION:${escape(e.description)}`);
    const rule = RRULE[e.frequency];
    if (rule) lines.push(`RRULE:${rule}`);
    const days = e.alarmDaysBefore ?? 2;
    lines.push("BEGIN:VALARM", "ACTION:DISPLAY", `DESCRIPTION:${escape(e.title)}`, `TRIGGER:-P${days}D`, "END:VALARM");
    lines.push("BEGIN:VALARM", "ACTION:DISPLAY", `DESCRIPTION:${escape(e.title)} is due today`, "TRIGGER:PT9H", "END:VALARM");
    lines.push("END:VEVENT");
  }
  lines.push("END:VCALENDAR");
  return lines.map(fold).join("\r\n") + "\r\n";
}

export function googleCalendarUrl(e: CalendarEvent) {
  const params = new URLSearchParams({
    action: "TEMPLATE",
    text: e.title,
    dates: `${compact(e.date)}/${compact(nextDay(e.date))}`,
    details: e.description ?? "Reminder from FinBud",
  });
  const rule = RRULE[e.frequency];
  if (rule) params.set("recur", `RRULE:${rule}`);
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

export function outlookCalendarUrl(e: CalendarEvent) {
  const params = new URLSearchParams({
    path: "/calendar/action/compose",
    rru: "addevent",
    subject: e.title,
    startdt: e.date,
    enddt: nextDay(e.date),
    allday: "true",
    body: e.description ?? "Reminder from FinBud",
  });
  return `https://outlook.live.com/calendar/0/deeplink/compose?${params.toString()}`;
}
