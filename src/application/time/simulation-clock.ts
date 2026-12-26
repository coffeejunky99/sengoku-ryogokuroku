import {
  MAX_SIMULATION_TICKS_PER_FRAME,
  SIMULATION_STEP_MS,
} from '../../domain/time/simulation-constants';
import type { TimeScale } from '../../domain/time/time-scale';

export class SimulationClock {
  private currentAccumulatorMs = 0;
  private currentTimeScale: TimeScale;

  public constructor(initialTimeScale: TimeScale = 0) {
    requireTimeScale(initialTimeScale);
    this.currentTimeScale = initialTimeScale;
  }

  public get accumulatorMs(): number {
    return this.currentAccumulatorMs;
  }

  public get timeScale(): TimeScale {
    return this.currentTimeScale;
  }

  /** An independent candidate preserves the remainder until a frame commits. */
  public copy(): SimulationClock {
    const result = new SimulationClock(this.currentTimeScale);
    result.currentAccumulatorMs = this.currentAccumulatorMs;
    return result;
  }

  public setTimeScale(timeScale: TimeScale): void {
    requireTimeScale(timeScale);
    this.currentTimeScale = timeScale;
  }

  public pauseAndClearAccumulator(): void {
    this.currentTimeScale = 0;
    this.currentAccumulatorMs = 0;
  }

  public update(deltaMs: number): number {
    if (!Number.isFinite(deltaMs) || deltaMs < 0) {
      throw new RangeError('deltaMs must be a finite, non-negative number.');
    }

    if (this.currentTimeScale === 0) {
      return 0;
    }

    const nextAccumulator = this.currentAccumulatorMs + deltaMs * this.currentTimeScale;
    // Reject an unrepresentable candidate before modifying the remainder.
    // This does not cap ordinary foreground backlog or change the speed rules.
    if (!Number.isFinite(nextAccumulator) || nextAccumulator > Number.MAX_SAFE_INTEGER) {
      throw new RangeError('Scaled frame time exceeds the representable accumulator range.');
    }

    const availableTicks = Math.floor(nextAccumulator / SIMULATION_STEP_MS);
    const generatedTicks = Math.min(availableTicks, MAX_SIMULATION_TICKS_PER_FRAME);
    this.currentAccumulatorMs = nextAccumulator - generatedTicks * SIMULATION_STEP_MS;

    return generatedTicks;
  }
}


function requireTimeScale(value: unknown): void {
  if (value !== 0 && value !== 1 && value !== 2 && value !== 4) {
    throw new RangeError('timeScale must be 0, 1, 2, or 4.');
  }
}
