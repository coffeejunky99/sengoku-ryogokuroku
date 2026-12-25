import { describe, expect, it } from 'vitest';

import { DOMESTIC_TASK_STATUSES, DOMESTIC_TASK_TYPES, isDomesticTaskRecord, isDomesticTaskState } from './domestic-task-state';

const task = Object.freeze({
  id: 'task_fixture', type: 'relief', castleId: 'castle_fixture', assignedGeneralId: 'general_fixture',
  startedAt: Object.freeze({ year: 1561, month: 12, day: 31 }),
  completesAt: Object.freeze({ year: 1562, month: 1, day: 1 }),
  cost: 0, status: 'queued',
});

describe('shared domestic task record schema (no gameplay rules)', () => {
  it('recognizes exactly the eight documented names and four documented states', () => {
    expect(DOMESTIC_TASK_TYPES).toEqual(['develop_agriculture', 'promote_commerce', 'relief', 'maintain_security',
      'fortify_castle', 'military_training', 'recruit_soldiers', 'build_facility']);
    expect(DOMESTIC_TASK_STATUSES).toEqual(['queued', 'active', 'completed', 'cancelled']);
    for (const type of DOMESTIC_TASK_TYPES) {
      for (const status of DOMESTIC_TASK_STATUSES) {
        expect(isDomesticTaskState({ ...task, type, status })).toBe(true);
      }
    }
  });

  it('allows same-day structural dates and hypothetical nonnegative costs without defining real costs', () => {
    expect(isDomesticTaskState({ ...task, completesAt: task.startedAt })).toBe(true);
    expect(isDomesticTaskState({ ...task, cost: 1.25, plannedGain: 999 })).toBe(true);
  });

  it.each([
    { id: 'castle_fixture' }, { castleId: 'clan_fixture' }, { assignedGeneralId: 'general_' },
    { type: 'unapproved_order' }, { status: 'done' }, { cost: -1 }, { cost: NaN }, { cost: Infinity }, { cost: '0' },
    { startedAt: null }, { startedAt: { year: 1561, month: 2, day: 29 } },
    { completesAt: { year: 1561, month: 12, day: 30 } },
    { completesAt: { year: Number.MAX_SAFE_INTEGER + 1, month: 1, day: 1 } },
    { completesAt: { year: 1562, month: 1 } },
  ])('rejects malformed common record %o', change => {
    expect(isDomesticTaskState({ ...task, ...change })).toBe(false);
  });

  it('rejects absent or inherited fields and non-record input', () => {
    expect(isDomesticTaskState(null)).toBe(false);
    expect(isDomesticTaskState([task])).toBe(false);
    expect(isDomesticTaskState(Object.create(task))).toBe(false);
    const { cost: omitted, ...missing } = task;
    expect(omitted).toBe(0);
    expect(isDomesticTaskState(missing)).toBe(false);
  });

  it('normalizes only matching unique task keys, not castle references or effects', () => {
    expect(isDomesticTaskRecord({})).toBe(true);
    expect(isDomesticTaskRecord({ task_fixture: task, task_other: { ...task, id: 'task_other' } })).toBe(true);
    expect(isDomesticTaskRecord({ task_other: task })).toBe(false);
    expect(isDomesticTaskRecord({ task_fixture: task, task_other: task })).toBe(false);
    expect(isDomesticTaskRecord({ task_fixture: { ...task, status: 'invalid' } })).toBe(false);
    expect(isDomesticTaskRecord([task])).toBe(false);
    expect(isDomesticTaskRecord(new Date())).toBe(false);
    expect(isDomesticTaskRecord(Object.create({ task_fixture: task }))).toBe(false);
  });
});
