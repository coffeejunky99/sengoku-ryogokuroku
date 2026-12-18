import kaizuAgriculture from '../../data/pilots/kaizu-agriculture.json';
import type { CastleState } from '../castle/castle-state';
import { createGameDate, type GameDate } from '../time/game-date';

const MONTH_START_DAY = 1;
const AGRICULTURE_DIVISOR = 2;

export interface CreditedMonth {
  readonly year: number;
  readonly month: number;
}

export interface KaizuLedger {
  readonly treasury: number;
  readonly lastCreditedMonth: CreditedMonth | null;
}

/** Returns the same ledger on a non-eligible date or a replay. */
export function creditKaizuMonth(
  castle: CastleState, ledger: KaizuLedger, date: GameDate,
): KaizuLedger {
  if (castle.castleId !== kaizuAgriculture.castleId) return ledger;
  const { year, month, day } = createGameDate(date.year, date.month, date.day);
  if (day !== MONTH_START_DAY) return ledger;

  const previous = ledger.lastCreditedMonth;
  if (previous) {
    createGameDate(previous.year, previous.month, MONTH_START_DAY);
    if ((year - previous.year || month - previous.month) <= 0) return ledger;
  }
  const { agriculture, commerce } = castle;
  const { treasury } = ledger;
  if (![agriculture, commerce, treasury].every((value) => Number.isFinite(value) && value >= 0)) {
    throw new RangeError('Invalid Kaizu monthly credit input.');
  }
  const nextTreasury = treasury + Math.floor(agriculture / AGRICULTURE_DIVISOR) + commerce;
  if (!Number.isFinite(nextTreasury)) throw new RangeError('Invalid Kaizu monthly credit total.');
  return { treasury: nextTreasury, lastCreditedMonth: { year, month } };
}
