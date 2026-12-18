import { describe, expect, it } from 'vitest';

import type { CastleState } from '../castle/castle-state';
import type { CastleId, ClanId } from '../types/ids';

import { creditKaizuMonth } from './kaizu-monthly-credit';

const castle: CastleState = {
  castleId: 'castle_kaizu' as CastleId, ownerClanId: 'clan_takeda' as ClanId,
  governorGeneralId: null, population: 0, agriculture: 41, commerce: 32, defense: 20,
  troopCount: 0, publicLoyalty: 0, security: 100, training: 0, devastation: 100,
  facilityIds: [], activeTaskIds: [],
};
const october = { year: 1561, month: 10, day: 1 };
const start = { treasury: 140, lastCreditedMonth: null };

describe('Kaizu month-start credit', () => {
  it('rounds down agriculture and never credits a restored month twice', () => {
    const credited = creditKaizuMonth(castle, start, october);
    expect(credited).toEqual({ treasury: 192, lastCreditedMonth: { year: 1561, month: 10 } });
    const restored = { ...credited, lastCreditedMonth: { year: 1561, month: 10 } };
    expect(creditKaizuMonth(castle, restored, october)).toBe(restored);
    expect(creditKaizuMonth(castle, restored, { ...october, day: 2 })).toBe(restored);
  });

  it('distinguishes years and refuses replay of an older month', () => {
    const lastYear = creditKaizuMonth(castle, start, { ...october, month: 12 });
    const nextYear = creditKaizuMonth(castle, lastYear, { year: 1562, month: 1, day: 1 });
    expect(nextYear).toEqual({ treasury: 244, lastCreditedMonth: { year: 1562, month: 1 } });
    expect(creditKaizuMonth(castle, nextYear, october)).toBe(nextYear);
  });

  it('does not generate a credit for another castle', () => {
    expect(creditKaizuMonth({ ...castle, castleId: 'castle_kofu' as CastleId }, start, october)).toBe(start);
  });
});
