const dateFormatter = new Intl.DateTimeFormat("es-CO", { timeZone: "UTC", dateStyle: "long" });
const dateTimeFormatter = new Intl.DateTimeFormat("es-CO", {
  timeZone: "America/Bogota", dateStyle: "long", timeStyle: "short",
});

export function calendarDate(value: string) {
  return dateFormatter.format(new Date(value));
}

export function localDateTime(value: Date) {
  return dateTimeFormatter.format(value);
}

export function officialLink(value: string) {
  try {
    const url = new URL(value);
    return url.protocol === "https:" && !url.username && !url.password && !url.port ? url.href : null;
  } catch {
    return null;
  }
}

const colombianDayFormatter = new Intl.DateTimeFormat("sv-SE", {
  timeZone: "America/Bogota", year: "numeric", month: "2-digit", day: "2-digit",
});

export function colombianDay(value: Date) {
  return colombianDayFormatter.format(value);
}
