const DAY_MS = 24 * 60 * 60 * 1000;

export function getRentalDateKeys(startDate, endDate) {
  const start = new Date(`${startDate}T00:00:00.000Z`);
  const end = new Date(`${endDate}T00:00:00.000Z`);
  const dates = [];

  for (let time = start.getTime(); time < end.getTime(); time += DAY_MS) {
    dates.push(new Date(time).toISOString().slice(0, 10));
  }

  if (!dates.length) dates.push(start.toISOString().slice(0, 10));
  return dates;
}

export function getDateKeyInTimeZone(date, timeZone) {
  const parts = new Intl.DateTimeFormat("en", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
  return `${values.year}-${values.month}-${values.day}`;
}

export function getIndiaDateKey(date = new Date()) {
  return getDateKeyInTimeZone(date, "Asia/Kolkata");
}
