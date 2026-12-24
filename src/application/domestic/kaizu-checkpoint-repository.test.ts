import { describe, expect, it } from 'vitest';

import type { CastleState } from '../../domain/castle/castle-state';
import type { CastleId, ClanId } from '../../domain/types/ids';

import {
  createKaizuTrialMemorySlot,
  readKaizuTrialCheckpoint,
  storeKaizuTrialCheckpoint,
} from './kaizu-checkpoint-repository';
import { serializeKaizuCheckpoint } from './kaizu-restore-contract';

const castle: CastleState = {
  castleId: 'castle_kaizu' as CastleId, ownerClanId: 'clan_takeda' as ClanId,
  governorGeneralId: null, population: 0, agriculture: 40, commerce: 32, defense: 0,
  troopCount: 0, publicLoyalty: 0, security: 0, training: 0, devastation: 0,
  facilityIds: [], activeTaskIds: [],
};
const capacities = { agricultureCapacity: 70, commerceCapacity: 65, defenseCapacity: 0, facilitySlots: 0 };

function checkpoint(treasury: number): string {
  return serializeKaizuCheckpoint({
    date: { year: 1561, month: 10, day: 1 }, pendingTicks: 0, castle, capacities, task: null,
    lastCreditedMonth: { year: 1561, month: 10 }, treasury,
  });
}

describe('Kaizu trial memory slot', () => {
  it('writes only verified data and does not transfer it to another memory slot', () => {
    const slot = createKaizuTrialMemorySlot();
    expect(readKaizuTrialCheckpoint(slot)).toBeNull();
    expect(storeKaizuTrialCheckpoint(slot, checkpoint(192))).toBe(true);
    expect(readKaizuTrialCheckpoint(slot)).toBe(checkpoint(192));
    expect(storeKaizuTrialCheckpoint(slot, checkpoint(240))).toBe(true);
    expect(readKaizuTrialCheckpoint(slot)).toBe(checkpoint(240));
    expect(slot.readStaged()).toBeNull();
    expect(readKaizuTrialCheckpoint(createKaizuTrialMemorySlot())).toBeNull();
  });

  it('rejects invalid input without replacing the last good value', () => {
    const slot = createKaizuTrialMemorySlot();
    expect(storeKaizuTrialCheckpoint(slot, checkpoint(192))).toBe(true);
    expect(storeKaizuTrialCheckpoint(slot, '{}')).toBe(false);
    expect(readKaizuTrialCheckpoint(slot)).toBe(checkpoint(192));
  });

  it('rejects duplicate property data without replacing the last good checkpoint', () => {
    const slot = createKaizuTrialMemorySlot();
    const saved = checkpoint(192);
    expect(storeKaizuTrialCheckpoint(slot, saved)).toBe(true);
    const ambiguous = saved.replace('"treasury":192', '"treasury":999,"treasury":192');
    expect(ambiguous).not.toBe(saved);
    expect(storeKaizuTrialCheckpoint(slot, ambiguous)).toBe(false);
    expect(readKaizuTrialCheckpoint(slot)).toBe(saved);
    expect(readKaizuTrialCheckpoint({ ...slot, readCurrent: () => ambiguous })).toBeNull();
  });

  it('refuses even schema-valid substitutions during read-back and clears staging', () => {
    const slot = createKaizuTrialMemorySlot();
    expect(storeKaizuTrialCheckpoint(slot, checkpoint(192))).toBe(true);
    const substituted = { ...slot, readStaged: () => checkpoint(244) };
    expect(storeKaizuTrialCheckpoint(substituted, checkpoint(240))).toBe(false);
    expect(readKaizuTrialCheckpoint(slot)).toBe(checkpoint(192));
    expect(slot.readStaged()).toBeNull();
  });

  it('keeps the previous record when replacement fails, and can retry explicitly', () => {
    const slot = createKaizuTrialMemorySlot();
    expect(storeKaizuTrialCheckpoint(slot, checkpoint(192))).toBe(true);
    const fails = { ...slot, replaceCurrentWithStaged: (): never => { throw new Error('test failure'); } };
    expect(storeKaizuTrialCheckpoint(fails, checkpoint(240))).toBe(false);
    expect(readKaizuTrialCheckpoint(slot)).toBe(checkpoint(192));
    expect(slot.readStaged()).toBeNull();
    expect(storeKaizuTrialCheckpoint(slot, checkpoint(240))).toBe(true);
  });

  it('keeps the committed result even if the separate cleanup operation is unavailable', () => {
    const slot = createKaizuTrialMemorySlot();
    const cleanupUnavailable = { ...slot, clearStaged: (): never => { throw new Error('cleanup failure'); } };
    expect(storeKaizuTrialCheckpoint(cleanupUnavailable, checkpoint(192))).toBe(true);
    expect(readKaizuTrialCheckpoint(slot)).toBe(checkpoint(192));
    expect(slot.readStaged()).toBeNull();
  });

  it('preserves the last good checkpoint when promotion and cleanup both fail', () => {
    const slot = createKaizuTrialMemorySlot();
    expect(storeKaizuTrialCheckpoint(slot, checkpoint(192))).toBe(true);
    const unavailable = {
      ...slot,
      replaceCurrentWithStaged: (): never => { throw new Error('promotion failure'); },
      clearStaged: (): never => { throw new Error('cleanup failure'); },
    };
    expect(storeKaizuTrialCheckpoint(unavailable, checkpoint(240))).toBe(false);
    expect(readKaizuTrialCheckpoint(slot)).toBe(checkpoint(192));
    expect(storeKaizuTrialCheckpoint(slot, checkpoint(244))).toBe(true);
    expect(readKaizuTrialCheckpoint(slot)).toBe(checkpoint(244));
    expect(slot.readStaged()).toBeNull();
  });

  it('reports an unavailable memory reader without losing the last known good checkpoint', () => {
    const slot = createKaizuTrialMemorySlot();
    const saved = checkpoint(192);
    expect(storeKaizuTrialCheckpoint(slot, saved)).toBe(true);
    const temporarilyUnavailable = {
      ...slot,
      readCurrent: (): never => { throw new Error('test read failure'); },
    };
    expect(readKaizuTrialCheckpoint(temporarilyUnavailable)).toBeNull();
    expect(readKaizuTrialCheckpoint(slot)).toBe(saved);
    expect(slot.readStaged()).toBeNull();
  });

  it('rejects an invalid already stored value', () => {
    const slot = createKaizuTrialMemorySlot();
    expect(readKaizuTrialCheckpoint({ ...slot, readCurrent: () => '{}' })).toBeNull();
  });
});
