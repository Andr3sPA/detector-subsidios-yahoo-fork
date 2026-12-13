import { createHash } from "node:crypto";
import type { calendarEvents } from "./opportunity-calendar";
import { officialLink } from "./round-display";

type CalendarEvent = ReturnType<typeof calendarEvents>[number];

function utcTimestamp(value: Date) {
  return value.toISOString().replace(/[-:]|\.\d{3}/g, "");
}

function calendarText(value: string) {
  return value.replace(/\\/g, "\\\\").replace(/\r\n|\r|\n/g, "\\n").replace(/[,;]/g, "\\$&");
}

function foldLine(line: string) {
  if (Buffer.byteLength(line) <= 75) return line;

  const parts: string[] = [];
  let part = "";
  let bytes = 0;
  for (const character of line) {
    const size = Buffer.byteLength(character);
    if (bytes + size > 75) {
      parts.push(part);
      part = " ";
      bytes = 1;
    }
    part += character;
    bytes += size;
  }
  parts.push(part);
  return parts.join("\r\n");
}

export function calendarDownload({ round, kind, day, time }: CalendarEvent, now: Date) {
  if (!day) return null;
  const label = kind === "opening" ? "Apertura" : "Cierre";
  const summary = `${label} de ${round.programName} · ${round.edition}`;
  const description = time ? round.entityName : `${round.entityName}. La hora oficial está por confirmar.`;
  const url = officialLink(round.sourceUrl);
  const uid = createHash("sha256").update(JSON.stringify([round.programSlug, round.edition, kind])).digest("hex");
  const lines = [
    "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Detector de Subsidios Colombia//Calendario//ES",
    "BEGIN:VEVENT", `UID:${uid}`, `DTSTAMP:${utcTimestamp(now)}`,
    time ? `DTSTART:${utcTimestamp(time)}` : `DTSTART;VALUE=DATE:${day.replaceAll("-", "")}`,
    `SUMMARY:${calendarText(summary)}`, `DESCRIPTION:${calendarText(description)}`, "TRANSP:TRANSPARENT",
    ...(url ? [`URL:${url}`] : []), "END:VEVENT", "END:VCALENDAR",
  ];
  const data = Buffer.from(lines.map(foldLine).join("\r\n") + "\r\n").toString("base64");
  return {
    href: `data:text/calendar;charset=utf-8;base64,${data}`,
    filename: `${round.programSlug.replace(/[^a-z0-9-]/gi, "-")}-${label.toLowerCase()}-${day}.ics`,
    summary,
  };
}
