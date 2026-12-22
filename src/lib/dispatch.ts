/**
 * PART 2 - implement this.
 *
 * Return the UK calendar date ("YYYY-MM-DD") on which an order that our
 * prescriber approved at `approvedAt` will be dispatched by the pharmacy.
 *
 * Rules:
 *  - The pharmacy dispatches Monday to Friday only.
 *  - Orders approved BEFORE 12:00 (midday) UK time on a dispatch day go out
 *    the same day. At 12:00 or later, they go out on the next dispatch day.
 *  - `closures` lists extra closed dates ("YYYY-MM-DD", UK dates), e.g. bank
 *    holidays and Christmas. A closed date is never a dispatch day.
 *  - "UK time" means Europe/London, so remember GMT in winter and BST
 *    (GMT+1) in summer. The server itself runs in UTC.
 *
 * You may not add new npm dependencies for this part.
 */
export function nextDispatchDate(
  approvedAt: Date,
  closures: string[] = [],
): string {
  const closureSet = new Set(closures);

  // Get the approval time in UK local time (handles GMT/BST automatically)
  const ukParts = getUkParts(approvedAt);

  // Start from the approval date in UK time
  let candidate = new Date(
    Date.UTC(ukParts.year, ukParts.month - 1, ukParts.day),
  );

  // If it's before midday on a valid dispatch day, same-day dispatch
  if (ukParts.hour < 12 && isWeekday(candidate) && !closureSet.has(formatDate(candidate))) {
    return formatDate(candidate);
  }

  // Otherwise move to the next day and find the next valid dispatch day
  candidate = addDays(candidate, 1);
  while (!isWeekday(candidate) || closureSet.has(formatDate(candidate))) {
    candidate = addDays(candidate, 1);
  }

  return formatDate(candidate);
}

/** Get year, month, day, hour in Europe/London timezone using Intl. */
function getUkParts(date: Date): {
  year: number;
  month: number;
  day: number;
  hour: number;
} {
  const formatter = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Europe/London",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    hour12: false,
  });
  const parts = formatter.formatToParts(date);
  const get = (type: string) =>
    Number(parts.find((p) => p.type === type)!.value);
  return {
    year: get("year"),
    month: get("month"),
    day: get("day"),
    hour: get("hour"),
  };
}

function isWeekday(date: Date): boolean {
  const day = date.getUTCDay();
  return day >= 1 && day <= 5;
}

function addDays(date: Date, days: number): Date {
  return new Date(date.getTime() + days * 24 * 60 * 60 * 1000);
}

function formatDate(date: Date): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, "0");
  const d = String(date.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}
