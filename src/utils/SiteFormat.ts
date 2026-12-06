/**
 * Formats money the way SpinTrip prints it: `$1,184` for whole dollars, `$321.77` otherwise. Never rounded.
 * @param cents - The amount in cents.
 * @param options - The currency and locale.
 * @returns The amount, such as `$1,184`.
 */
export const formatMoney = (cents: number, options: { currency: string; locale: string }) =>
  new Intl.NumberFormat(options.locale, {
    style: 'currency',
    currency: options.currency,
    minimumFractionDigits: cents % 100 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(cents / 100);

/**
 * Reads the parts of a date in one time zone.
 * @param date - The instant.
 * @param options - The locale, the time zone and which parts to read.
 * @returns The value of each part by type.
 */
const partsOf = (
  date: Date,
  options: { locale: string; timeZone: string } & Intl.DateTimeFormatOptions,
) => {
  const { locale, ...format } = options;

  return Object.fromEntries(
    new Intl.DateTimeFormat(locale, format)
      .formatToParts(date)
      .map((part) => [part.type, part.value]),
  );
};

/**
 * Formats a calendar day as SpinTrip prints it: `Fri 13 Mar`.
 * @param isoDate - The day, `YYYY-MM-DD`.
 * @param locale - The locale.
 * @returns The day.
 */
export const formatDay = (isoDate: string, locale: string) => {
  const parts = partsOf(new Date(`${isoDate.slice(0, 10)}T12:00:00Z`), {
    locale,
    timeZone: 'UTC',
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  });

  return `${parts.weekday} ${parts.day} ${parts.month}`.replaceAll('.', '');
};

/**
 * Formats the clock time of a local wall time, as flights send it: `6:45 AM`.
 * @param localDateTime - The local time, `YYYY-MM-DDTHH:mm[:ss]`, without a zone.
 * @param locale - The locale.
 * @returns The time.
 */
export const formatClock = (localDateTime: string, locale: string) =>
  new Intl.DateTimeFormat(locale, { hour: 'numeric', minute: '2-digit', timeZone: 'UTC' }).format(
    new Date(`${localDateTime.slice(0, 16)}:00Z`),
  );

/**
 * Formats a deadline in a place's own time, with its zone: `Fri 13 Mar, 3:04 PM PDT`.
 * @param instant - The deadline, as an ISO instant.
 * @param options - The time zone of the place and the locale.
 * @returns The deadline.
 */
export const formatDeadline = (instant: string, options: { timeZone: string; locale: string }) => {
  const date = new Date(instant);
  const day = partsOf(date, {
    locale: options.locale,
    timeZone: options.timeZone,
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  });
  const time = new Intl.DateTimeFormat(options.locale, {
    hour: 'numeric',
    minute: '2-digit',
    timeZone: options.timeZone,
    timeZoneName: 'short',
  }).format(date);

  return `${day.weekday} ${day.day} ${day.month}, ${time}`.replaceAll('.', '');
};

/**
 * Counts the nights between two days.
 * @param checkin - The first day, `YYYY-MM-DD`.
 * @param checkout - The last day, `YYYY-MM-DD`.
 * @returns The nights.
 */
export const nightsBetween = (checkin: string, checkout: string) =>
  Math.round(
    (Date.parse(`${checkout}T00:00:00Z`) - Date.parse(`${checkin}T00:00:00Z`)) / 86_400_000,
  );

/**
 * Adds days to a calendar day.
 * @param isoDate - The day, `YYYY-MM-DD`.
 * @param days - How many days to add.
 * @returns The new day, `YYYY-MM-DD`.
 */
export const addDays = (isoDate: string, days: number) =>
  new Date(Date.parse(`${isoDate}T00:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);
