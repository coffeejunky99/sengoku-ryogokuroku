export interface GameDate {
  readonly year: number;
  readonly month: number;
  readonly day: number;
}

export class InvalidGameDateError extends Error {
  public constructor(message: string) {
    super(message);
    this.name = 'InvalidGameDateError';
  }
}

const MONTHS_PER_YEAR = 12;
const FEBRUARY = 2;
const APRIL = 4;
const JUNE = 6;
const SEPTEMBER = 9;
const NOVEMBER = 11;
const DAYS_IN_COMMON_FEBRUARY = 28;
const DAYS_IN_LEAP_FEBRUARY = 29;
const DAYS_IN_THIRTY_DAY_MONTH = 30;
const DAYS_IN_THIRTY_ONE_DAY_MONTH = 31;
const LEAP_YEAR_INTERVAL = 4;
const LEAP_YEAR_CENTURY_INTERVAL = 100;
const LEAP_YEAR_CYCLE = 400;

const THIRTY_DAY_MONTHS = new Set([APRIL, JUNE, SEPTEMBER, NOVEMBER]);

export function isLeapYear(year: number): boolean {
  requirePositiveInteger(year, 'year');

  return (
    year % LEAP_YEAR_CYCLE === 0 ||
    (year % LEAP_YEAR_INTERVAL === 0 && year % LEAP_YEAR_CENTURY_INTERVAL !== 0)
  );
}

export function createGameDate(year: number, month: number, day: number): GameDate {
  requirePositiveInteger(year, 'year');
  requireIntegerInRange(month, 'month', 1, MONTHS_PER_YEAR);
  requireIntegerInRange(day, 'day', 1, getDaysInMonth(year, month));

  return { year, month, day };
}

export function addDay(date: GameDate): GameDate {
  const validDate = createGameDate(date.year, date.month, date.day);
  const daysInCurrentMonth = getDaysInMonth(validDate.year, validDate.month);

  if (validDate.day < daysInCurrentMonth) {
    return createGameDate(validDate.year, validDate.month, validDate.day + 1);
  }

  if (validDate.month < MONTHS_PER_YEAR) {
    return createGameDate(validDate.year, validDate.month + 1, 1);
  }

  return createGameDate(validDate.year + 1, 1, 1);
}

/** Next month boundary strictly after the current date. It does not award income.
 * No representable following month exists at the exact-integer calendar limit. */
export function nextMonthBoundary(date: GameDate): { readonly date: GameDate; readonly remainingDays: number } | null {
  const current = createGameDate(date.year, date.month, date.day);
  if (current.year === Number.MAX_SAFE_INTEGER && current.month === MONTHS_PER_YEAR) return null;
  const lastDay = getDaysInMonth(current.year, current.month);
  return {
    date: addDay(createGameDate(current.year, current.month, lastDay)),
    remainingDays: lastDay - current.day + 1,
  };
}

/** Compare validated calendar dates, independent of the device clock. */
export function compareGameDates(a: GameDate, b: GameDate): number {
  const first = createGameDate(a.year, a.month, a.day);
  const second = createGameDate(b.year, b.month, b.day);
  return first.year - second.year || first.month - second.month || first.day - second.day;
}

/** The same calculation is used by task creation and checkpoint validation. */
export function addGameDays(date: GameDate, days: number): GameDate {
  if (!Number.isSafeInteger(days) || days < 0) {
    throw new InvalidGameDateError('days must be a non-negative safe integer.');
  }
  const start = createGameDate(date.year, date.month, date.day);
  // Convert to an exact ordinal first. The entire safe-integer year range
  // has more days than Number can represent; BigInt prevents rounding.
  const before = BigInt(start.year) - 1n;
  let ordinal = before * 365n + before / 4n - before / 100n + before / 400n;
  for (let month = 1; month < start.month; month += 1) {
    ordinal += BigInt(getDaysInMonth(start.year, month));
  }
  ordinal += BigInt(start.day - 1) + BigInt(days);

  // A Gregorian 400-year cycle is exactly 146,097 days. Decompose the
  // ordinal into whole cycles; only the remainder requires iteration.
  // This bounds work independently of the supplied duration.
  const cycleDays = 146097n;
  const maxYear = BigInt(Number.MAX_SAFE_INTEGER);
  let year = ordinal / cycleDays * 400n + 1n;
  let remainder = ordinal % cycleDays;
  if (year > maxYear) throw new InvalidGameDateError('Completion year exceeds the safe integer range.');
  let yearLength = BigInt(isLeapYear(Number(year)) ? 366 : 365);
  while (remainder >= yearLength) {
    remainder -= yearLength;
    year += 1n;
    if (year > maxYear) throw new InvalidGameDateError('Completion year exceeds the safe integer range.');
    yearLength = BigInt(isLeapYear(Number(year)) ? 366 : 365);
  }
  const exactYear = Number(year);
  let month = 1;
  while (remainder >= BigInt(getDaysInMonth(exactYear, month))) {
    remainder -= BigInt(getDaysInMonth(exactYear, month));
    month += 1;
  }
  return createGameDate(exactYear, month, Number(remainder) + 1);
}

function getDaysInMonth(year: number, month: number): number {
  if (month === FEBRUARY) {
    return isLeapYear(year) ? DAYS_IN_LEAP_FEBRUARY : DAYS_IN_COMMON_FEBRUARY;
  }

  return THIRTY_DAY_MONTHS.has(month)
    ? DAYS_IN_THIRTY_DAY_MONTH
    : DAYS_IN_THIRTY_ONE_DAY_MONTH;
}

function requirePositiveInteger(value: number, field: string): void {
  if (!Number.isSafeInteger(value) || value <= 0) {
    throw new InvalidGameDateError(`${field} must be a positive safe integer.`);
  }
}

function requireIntegerInRange(
  value: number,
  field: string,
  minimum: number,
  maximum: number,
): void {
  if (!Number.isInteger(value) || value < minimum || value > maximum) {
    throw new InvalidGameDateError(
      `${field} must be an integer between ${String(minimum)} and ${String(maximum)}.`,
    );
  }
}
