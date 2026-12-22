import { addGameDays, createGameDate, InvalidGameDateError, type GameDate } from '../time/game-date';

/** Validate the command's supplied date and ensure its completion date is representable. */
export function createTaskDates(
  input: unknown, durationDays: number,
): { readonly startedAt: GameDate; readonly completesAt: GameDate } | null {
  if (typeof input !== 'object' || input === null || Array.isArray(input) ||
      !('year' in input) || !('month' in input) || !('day' in input) ||
      typeof input.year !== 'number' || typeof input.month !== 'number' || typeof input.day !== 'number') {
    return null;
  }
  try {
    const startedAt = createGameDate(input.year, input.month, input.day);
    return { startedAt, completesAt: addGameDays(startedAt, durationDays) };
  } catch (error) {
    if (error instanceof InvalidGameDateError) return null;
    throw error;
  }
}
