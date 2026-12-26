import { describe, expect, it } from 'vitest';

import { InvalidGameDateError, addDay, addGameDays, compareGameDates, createGameDate, isLeapYear, nextMonthBoundary } from './game-date';

describe('GameDate', () => {
  it('adds one day without depending on JavaScript Date', () => {
    expect(addDay(createGameDate(1561, 9, 1))).toEqual({ year: 1561, month: 9, day: 2 });
  });

  it('crosses a month boundary', () => {
    expect(addDay(createGameDate(1561, 9, 30))).toEqual({ year: 1561, month: 10, day: 1 });
  });

  it('crosses a year boundary', () => {
    expect(addDay(createGameDate(1561, 12, 31))).toEqual({ year: 1562, month: 1, day: 1 });
  });

  it.each([
    [1600, true],
    [2000, true],
    [1900, false],
    [2100, false],
    [2024, true],
    [2023, false],
  ])('applies Gregorian leap-year rules to %i', (year, expected) => {
    expect(isLeapYear(year)).toBe(expected);
  });

  it('includes February 29 in a leap year', () => {
    expect(addDay(createGameDate(1600, 2, 28))).toEqual({ year: 1600, month: 2, day: 29 });
    expect(addDay(createGameDate(1600, 2, 29))).toEqual({ year: 1600, month: 3, day: 1 });
  });

  it('moves directly from February 28 to March 1 in a common year', () => {
    expect(addDay(createGameDate(1900, 2, 28))).toEqual({ year: 1900, month: 3, day: 1 });
  });

  it.each([
    [0, 1, 1],
    [1561, 0, 1],
    [1561, 13, 1],
    [1561, 9, 0],
    [1561, 9, 31],
    [1900, 2, 29],
    [1561.5, 9, 1],
  ])('rejects an invalid date (%s, %s, %s)', (year, month, day) => {
    expect(() => createGameDate(year, month, day)).toThrow(InvalidGameDateError);
  });
});


describe('domestic task calendar operations', () => {
  it.each([
    [1561, 9, 30, 18, 1561, 10, 18],
    [1561, 12, 20, 24, 1562, 1, 13],
    [1600, 2, 28, 2, 1600, 3, 1],
    [1900, 2, 28, 2, 1900, 3, 2],
    [1561, 9, 1, 0, 1561, 9, 1],
  ])('adds game days deterministically (%i-%i-%i plus %i)', (year, month, day, count, endYear, endMonth, endDay) => {
    const start = createGameDate(year, month, day);
    const end = createGameDate(endYear, endMonth, endDay);
    expect(addGameDays(start, count)).toEqual(end);
    expect(start).toEqual({ year, month, day });
    expect(compareGameDates(addGameDays(start, count), end)).toBe(0);
    if (count > 0) {
      expect(compareGameDates(start, end)).toBeLessThan(0);
      expect(compareGameDates(end, start)).toBeGreaterThan(0);
    }
  });

  it.each([-1, 0.5, Infinity, NaN])('rejects invalid day counts (%s)', (days) => {
    expect(() => addGameDays(createGameDate(1561, 9, 1), days)).toThrow(InvalidGameDateError);
  });

  it.each([Number.MAX_SAFE_INTEGER + 1, Number.MAX_VALUE])('rejects an unrepresentable year %s', (year) => {
    expect(() => createGameDate(year, 1, 1)).toThrow(InvalidGameDateError);
    expect(() => isLeapYear(year)).toThrow(InvalidGameDateError);
  });

  it('refuses to advance beyond the exact integer calendar range', () => {
    const end = createGameDate(Number.MAX_SAFE_INTEGER, 12, 31);
    expect(() => addDay(end)).toThrow(InvalidGameDateError);
  });

  it('matches the existing single-day calendar through centuries and leap days', () => {
    const dates = [createGameDate(1599, 11, 22), createGameDate(1899, 11, 22),
      createGameDate(1999, 11, 22), createGameDate(1, 1, 1)];
    for (const start of dates) {
      let expected = start;
      for (let days = 1; days <= 500; days += 1) {
        expected = addDay(expected);
        if (days % 17 === 0 || days === 500) expect(addGameDays(start, days)).toEqual(expected);
      }
    }
  });

  it('advances a very large exact duration by whole 400-year cycles', () => {
    const cycles = 10_000_000_000;
    const start = createGameDate(1600, 2, 29);
    expect(addGameDays(start, cycles * 146097)).toEqual(createGameDate(1600 + cycles * 400, 2, 29));
    expect(addGameDays(start, cycles * 146097 + 1)).toEqual(createGameDate(1600 + cycles * 400, 3, 1));
  });

  it('keeps exact high years and rejects an overflow without iterating the duration', () => {
    const max = Number.MAX_SAFE_INTEGER;
    expect(addGameDays(createGameDate(max - 400, 12, 31), 146097)).toEqual(createGameDate(max, 12, 31));
    expect(() => addGameDays(createGameDate(max - 400, 12, 31), 146098)).toThrow(InvalidGameDateError);
    expect(() => addGameDays(createGameDate(max, 12, 31), Number.MAX_SAFE_INTEGER)).toThrow(InvalidGameDateError);
  });

  it('rejects invalid dates even if a duration is zero or a comparison could short-circuit', () => {
    const invalid = { year: 1561, month: 9, day: 31 };
    expect(() => addGameDays(invalid, 0)).toThrow(InvalidGameDateError);
    expect(() => compareGameDates(invalid, createGameDate(1562, 1, 1))).toThrow(InvalidGameDateError);
    expect(() => compareGameDates(createGameDate(1562, 1, 1), invalid)).toThrow(InvalidGameDateError);
  });
});

describe('next month boundary for read-only planning', () => {
  it.each([
    [1561, 9, 1, 1561, 10, 30],
    [1561, 9, 30, 1561, 10, 1],
    [1561, 12, 31, 1562, 1, 1],
    [1600, 2, 28, 1600, 3, 2],
    [1900, 2, 28, 1900, 3, 1],
    [1600, 2, 29, 1600, 3, 1],
  ])('finds the strictly next month from %i/%i/%i', (year, month, day, nextYear, nextMonth, remainingDays) => {
    const input = createGameDate(year, month, day);
    expect(nextMonthBoundary(input)).toEqual({ date: { year: nextYear, month: nextMonth, day: 1 }, remainingDays });
    expect(input).toEqual({ year, month, day });
  });
  it('does not invent a date beyond the exact integer limit', () => {
    expect(nextMonthBoundary(createGameDate(Number.MAX_SAFE_INTEGER, 12, 1))).toBeNull();
    expect(() => nextMonthBoundary({ year: 1561, month: 9, day: 31 })).toThrow(InvalidGameDateError);
  });
});
