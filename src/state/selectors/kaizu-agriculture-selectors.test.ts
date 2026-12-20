import { beforeEach, describe, expect, it } from 'vitest';

import type { CastleState } from '../../domain/castle/castle-state';
import { SIMULATION_TICKS_PER_GAME_DAY } from '../../domain/time/simulation-constants';
import type { CastleId, ClanId, FacilityId, GeneralId, TaskId } from '../../domain/types/ids';
import { useGameStore } from '../game-store';

import { selectKaizuAgriculture } from './kaizu-agriculture-selectors';

const castleId = 'castle_kaizu' as CastleId;
const caps = { agricultureCapacity: 70, commerceCapacity: 65, defenseCapacity: 20, facilitySlots: 1 };
const castle: CastleState = {
  castleId, ownerClanId: 'clan_takeda' as ClanId,
  governorGeneralId: null, population: 0, agriculture: 40, commerce: 32, defense: 20,
  troopCount: 0, publicLoyalty: 0, security: 100, training: 0, devastation: 100,
  facilityIds: [], activeTaskIds: [],
};
const request = { id: 'task_first' as TaskId, assignedGeneralId: 'general_test' as GeneralId, politics: 50 };
const store = useGameStore.getState;
const view = () => selectKaizuAgriculture(store(), castleId, request.politics);
const advanceDays = (days: number): void => { store().consumeSimulationTicks(days * SIMULATION_TICKS_PER_GAME_DAY); };

describe('Kaizu agriculture read-only view', () => {
  beforeEach(() => { store().resetTime(); });

  it('never exposes an inactive pilot, a missing selection, or other castles', () => {
    expect(view()).toBeNull();
    store().initializeKaizuAgriculture(castle, caps, 240);
    expect(selectKaizuAgriculture(store(), null, 50)).toBeNull();
    expect(selectKaizuAgriculture(store(), 'castle_kofu' as CastleId, 50)).toBeNull();
  });

  it('shows an estimate without mutating the balance or order', () => {
    store().initializeKaizuAgriculture(castle, caps, 240);
    expect(view()).toEqual({
      agriculture: 40, agricultureCapacity: 70, commerce: 32, commerceCapacity: 65, treasury: 240,
      monthlyIncomeAtCurrentStats: 52,
      preview: { ok: true, cost: 80, durationDays: 18, gain: 8 },
      commercePreview: { ok: true, cost: 100, durationDays: 24, gain: 7 },
      order: { status: 'none' },
    });
    expect(store().kaizuAgriculture?.task).toBeNull();
  });

  it.each(['facility_market', 'facility_port'])(
    'does not expose or allow the no-facility commerce pilot with %s',
    (facilityId) => {
      expect(store().initializeKaizuAgriculture({ ...castle, facilityIds: [facilityId as FacilityId] }, caps, 240)).toBe(true);
      const before = store().kaizuAgriculture;
      expect(view()).toMatchObject({
        treasury: 240, commerce: 32, preview: { ok: true },
        commercePreview: { ok: false, reason: 'unsupported_configuration' }, order: { status: 'none' },
      });
      const { id, assignedGeneralId } = request;
      expect(store().orderKaizuCommerce({ id, assignedGeneralId })).toBe(false);
      expect(store().kaizuAgriculture).toBe(before);
      expect(store().orderKaizuAgriculture(request)).toBe(true);
      expect(view()).toMatchObject({ treasury: 160, order: { status: 'active', type: 'develop_agriculture' } });
    },
  );

  it('unlocks both estimates only after earned income is sufficient, without spending until ordered', () => {
    expect(store().initializeKaizuAgriculture(castle, caps, 0)).toBe(true);
    const unavailable = { ok: false, reason: 'insufficient_funds' };
    expect(view()).toMatchObject({ treasury: 0, preview: unavailable, commercePreview: unavailable });
    advanceDays(30);
    expect(view()).toMatchObject({ treasury: 52, preview: unavailable, commercePreview: unavailable });
    advanceDays(30);
    expect(view()).toMatchObject({ treasury: 52, preview: unavailable, commercePreview: unavailable });
    advanceDays(1);
    const before = store();
    expect(view()).toMatchObject({
      treasury: 104, preview: { ok: true, cost: 80 }, commercePreview: { ok: true, cost: 100 },
      order: { status: 'none' },
    });
    expect(store()).toBe(before);
  });

  it('projects dates across a month boundary and completion on the due day', () => {
    store().initializeKaizuAgriculture(castle, caps, 240);
    advanceDays(29);
    store().orderKaizuAgriculture(request);
    const dueDate = { year: 1561, month: 10, day: 18 };
    expect(view()).toMatchObject({
      treasury: 160, preview: { ok: false, reason: 'busy' },
      order: { status: 'active', type: 'develop_agriculture', dueDate, remainingDays: 18 },
    });
    advanceDays(17);
    expect(view()?.order).toEqual({ status: 'active', type: 'develop_agriculture', dueDate, remainingDays: 1 });
    advanceDays(1);
    expect(view()).toMatchObject({
      agriculture: 48, treasury: 212, order: { status: 'completed', type: 'develop_agriculture', dueDate },
    });
  });
  it('identifies a commerce order and shows the actual commerce only after completion', () => {
    store().initializeKaizuAgriculture(castle, caps, 240);
    const { id, assignedGeneralId } = request;
    expect(store().orderKaizuCommerce({ id, assignedGeneralId })).toBe(true);
    advanceDays(23);
    expect(view()).toMatchObject({
      commerce: 32, agriculture: 40,
      order: { status: 'active', type: 'promote_commerce', remainingDays: 1 },
    });
    advanceDays(1);
    expect(view()).toMatchObject({
      commerce: 39, agriculture: 40,
      order: { status: 'completed', type: 'promote_commerce' },
    });
  });

  it('uses the pre-completion income when a commerce order finishes on month start', () => {
    store().initializeKaizuAgriculture(castle, caps, 240);
    advanceDays(6);
    const { id, assignedGeneralId } = request;
    expect(store().orderKaizuCommerce({ id, assignedGeneralId })).toBe(true);
    advanceDays(23);
    const before = store();
    expect(view()).toMatchObject({ treasury: 140, monthlyIncomeAtCurrentStats: 52 });
    expect(store()).toBe(before);
    advanceDays(1);
    expect(view()).toMatchObject({ treasury: 192, monthlyIncomeAtCurrentStats: 59 });
    advanceDays(1);
    expect(view()?.treasury).toBe(192);
  });

});
