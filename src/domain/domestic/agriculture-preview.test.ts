import { describe, expect, it } from 'vitest';

import pilot from '../../data/pilots/kaizu-agriculture.json';
import type { CastleState } from '../castle/castle-state';
import type { CastleId, ClanId, TaskId } from '../types/ids';

import { previewAgriculture } from './agriculture-preview';

const caps = { agricultureCapacity: 70, commerceCapacity: 65, defenseCapacity: 20, facilitySlots: 1 };
const castle: CastleState = {
  castleId: 'castle_kaizu' as CastleId, ownerClanId: 'clan_takeda' as ClanId,
  governorGeneralId: null, population: 0, agriculture: 40, commerce: 32, defense: 20,
  troopCount: 0, publicLoyalty: 0, security: 100, training: 0, devastation: 100,
  facilityIds: [], activeTaskIds: [],
};

describe('Kaizu agriculture preview', () => {
  it.each([[0, 6], [24, 6], [25, 7], [50, 8], [100, 10]])('politics %i gives %i', (politics, gain) => {
    expect(previewAgriculture(castle, caps, 80, politics, pilot)).toEqual({
      ok: true, cost: 80, durationDays: 18, gain,
    });
  });

  it('clips to capacity without changing the castle', () => {
    const limited = { ...castle, agriculture: 69 };
    expect(previewAgriculture(limited, caps, 240, 100, pilot)).toMatchObject({ ok: true, gain: 1 });
    expect(limited.agriculture).toBe(69);
  });

  it('rejects insufficient funds, full capacity and a busy castle', () => {
    expect(previewAgriculture(castle, caps, 79, 50, pilot)).toEqual({ ok: false, reason: 'insufficient_funds' });
    expect(previewAgriculture({ ...castle, agriculture: 70 }, caps, 240, 50, pilot)).toEqual({ ok: false, reason: 'capacity' });
    expect(previewAgriculture({ ...castle, activeTaskIds: ['task_busy' as TaskId] }, caps, 240, 50, pilot))
      .toEqual({ ok: false, reason: 'busy' });
  });

  it('rejects non-Kaizu inputs and invalid political ability', () => {
    expect(previewAgriculture({ ...castle, castleId: 'castle_kofu' as CastleId }, caps, 240, 50, pilot))
      .toEqual({ ok: false, reason: 'not_pilot_castle' });
    expect(previewAgriculture(castle, caps, 240, 101, pilot)).toEqual({ ok: false, reason: 'invalid_input' });
  });
});
