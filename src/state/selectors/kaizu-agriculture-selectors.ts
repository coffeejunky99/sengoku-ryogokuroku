import kaizuAgriculture from '../../data/pilots/kaizu-agriculture.json';
import { previewAgriculture, type AgriculturePreview } from '../../domain/domestic/agriculture-preview';
import { previewCommerce, type CommercePreview } from '../../domain/domestic/commerce-task';
import { calculateKaizuMonthlyIncome } from '../../domain/domestic/kaizu-monthly-credit';
import { addDay, type GameDate } from '../../domain/time/game-date';
import type { CastleId } from '../../domain/types/ids';
import type { GameStateStore } from '../game-store';

type KaizuTaskType = 'develop_agriculture' | 'promote_commerce';

type KaizuOrderView =
  | { readonly status: 'none' }
  | { readonly status: 'active'; readonly type: KaizuTaskType; readonly dueDate: GameDate; readonly remainingDays: number }
  | { readonly status: 'completed'; readonly type: KaizuTaskType; readonly dueDate: GameDate };

export interface KaizuAgricultureView {
  readonly agriculture: number;
  readonly agricultureCapacity: number;
  readonly commerce: number;
  readonly commerceCapacity: number;
  readonly treasury: number;
  readonly monthlyIncomeAtCurrentStats: number;
  readonly preview: AgriculturePreview;
  readonly commercePreview: CommercePreview;
  readonly order: KaizuOrderView;
}

/** Only opted-in Kaizu data is projected; presentation code does not calculate rules. */
export function selectKaizuAgriculture(
  state: GameStateStore, selectedCastleId: CastleId | null, politics: number,
): KaizuAgricultureView | null {
  const pilot = state.kaizuAgriculture;
  if (selectedCastleId === null || selectedCastleId !== pilot?.castle.castleId) return null;

  const task = pilot.task;
  let order: KaizuOrderView = { status: 'none' };
  if (task?.status === 'active') {
    order = {
      status: 'active',
      type: task.type,
      dueDate: task.completesAt,
      remainingDays: remainingDays(task.startedAt, state.currentDate, task.completesAt),
    };
  } else if (task?.status === 'completed') {
    order = { status: 'completed', type: task.type, dueDate: task.completesAt };
  }

  return {
    agriculture: pilot.castle.agriculture,
    agricultureCapacity: pilot.capacities.agricultureCapacity,
    commerce: pilot.castle.commerce,
    commerceCapacity: pilot.capacities.commerceCapacity,
    treasury: pilot.treasury,
    monthlyIncomeAtCurrentStats: calculateKaizuMonthlyIncome(pilot.castle),
    preview: previewAgriculture(pilot.castle, pilot.capacities, pilot.treasury, politics, kaizuAgriculture),
    commercePreview: previewCommerce(pilot.castle, pilot.capacities, pilot.treasury),
    order,
  };
}

function remainingDays(start: GameDate, current: GameDate, due: GameDate): number {
  let cursor = isBefore(current, start) ? start : current;
  let days = 0;
  while (isBefore(cursor, due)) {
    cursor = addDay(cursor);
    days += 1;
  }
  return days;
}

function isBefore(a: GameDate, b: GameDate): boolean {
  return (a.year - b.year || a.month - b.month || a.day - b.day) < 0;
}
