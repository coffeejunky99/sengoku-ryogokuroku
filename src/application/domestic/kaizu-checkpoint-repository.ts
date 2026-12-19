import { readKaizuCheckpoint } from './kaizu-restore-contract';

/** Trial-only staging port. Replacing current must be atomic and leave the old value on failure. */
export interface KaizuTrialMemorySlot {
  readonly readCurrent: () => string | null;
  readonly stage: (wire: string) => void;
  readonly readStaged: () => string | null;
  readonly replaceCurrentWithStaged: () => void;
  readonly clearStaged: () => void;
}

export function createKaizuTrialMemorySlot(): KaizuTrialMemorySlot {
  let current: string | null = null;
  let staged: string | null = null;
  return {
    readCurrent: () => current,
    stage: (wire) => { staged = wire; },
    readStaged: () => staged,
    replaceCurrentWithStaged: () => {
      if (staged === null) throw new Error('Missing staged Kaizu checkpoint.');
      current = staged;
      staged = null;
    },
    clearStaged: () => { staged = null; },
  };
}

export function storeKaizuTrialCheckpoint(slot: KaizuTrialMemorySlot, wire: string): boolean {
  try {
    readKaizuCheckpoint(wire);
    slot.stage(wire);
    const staged = slot.readStaged();
    // Exact comparison detects substitutions that still satisfy the trial schema.
    if (staged !== wire) return false;
    slot.replaceCurrentWithStaged();
    return true;
  } catch {
    return false;
  } finally {
    slot.clearStaged();
  }
}

export function readKaizuTrialCheckpoint(slot: KaizuTrialMemorySlot): string | null {
  try {
    const wire = slot.readCurrent();
    if (wire === null) return null;
    readKaizuCheckpoint(wire);
    return wire;
  } catch {
    return null;
  }
}
