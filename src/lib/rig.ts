/**
 * The clamp rig's state, with no canvas (Phase 4 Stage 4).
 *
 * A simulated current clamp reports a reading every TICK_MS while it is
 * on the wire. Taken off, the channel goes:
 *
 *   live → waiting (last reading kept, marked stale)
 *        → unavailable (no reading for DEMO_TIMEOUT_S; power is "—")
 *
 * The power is never shown as 0 for a reading that wasn't taken. The real
 * system (github.com/stevemensah333-rgb/current, server/service.mjs)
 * waits at least REAL_TIMEOUT_S; the demo uses 4 s so nobody waits.
 *
 * Pure: time is passed in, and the simulated value takes its noise as an
 * argument, so tests/rig.test.mjs can drive it without a canvas.
 */

export const DEMO_TIMEOUT_S = 4;
export const REAL_TIMEOUT_S = 15;
/** How often the simulated sensor reports, and the chart takes a sample. */
export const TICK_MS = 400;
/** Samples the chart keeps: 24 s at TICK_MS. */
export const SERIES_LENGTH = 60;
/** The chart's top, in watts. */
export const SERIES_MAX_W = 1600;

export type RigStatus = 'live' | 'waiting' | 'unavailable';

export interface RigState {
  clamped: boolean;
  /** When the last reading was taken (ms), or null before the first. */
  lastAt: number | null;
  /** The last reading's power in watts, or null before the first. */
  lastW: number | null;
  /** Chart samples, oldest first: a value, or a gap (null) marked unknown once unavailable. */
  series: { w: number | null; unknown: boolean }[];
}

export interface Readout {
  status: RigStatus;
  /** The power to show, or null for "—". In waiting, the stale last value. */
  w: number | null;
  /** Seconds since the last reading. */
  ageS: number;
}

export function createRig(): RigState {
  return { clamped: true, lastAt: null, lastW: null, series: [] };
}

/** A plausible kitchen-circuit load around 1.24 kW. `noise` is in [0, 1). */
export function simulatedWatts(now: number, noise: number): number {
  return Math.round(1240 + 60 * Math.sin(now / 900) + noise * 40);
}

export function setClamped(state: RigState, clamped: boolean): void {
  state.clamped = clamped;
}

/**
 * One tick: a clamped rig takes a reading; an unclamped one adds a gap
 * to the chart. Returns the readout after the tick.
 */
export function tick(state: RigState, now: number, noise: number, timeoutS = DEMO_TIMEOUT_S): Readout {
  if (state.clamped) {
    state.lastW = simulatedWatts(now, noise);
    state.lastAt = now;
    state.series.push({ w: state.lastW, unknown: false });
  } else {
    state.series.push({ w: null, unknown: read(state, now, timeoutS).status === 'unavailable' });
  }
  if (state.series.length > SERIES_LENGTH) state.series.splice(0, state.series.length - SERIES_LENGTH);
  return read(state, now, timeoutS);
}

/** What the readout shows at `now`, without taking a reading. */
export function read(state: RigState, now: number, timeoutS = DEMO_TIMEOUT_S): Readout {
  const ageS = state.lastAt === null ? Infinity : Math.max(0, (now - state.lastAt) / 1000);
  if (state.clamped && state.lastW !== null) return { status: 'live', w: state.lastW, ageS };
  if (ageS < timeoutS && state.lastW !== null) return { status: 'waiting', w: state.lastW, ageS };
  return { status: 'unavailable', w: null, ageS };
}

const WATTS = new Intl.NumberFormat('en-GB');

/** The readout's two lines of text. */
export function formatReadout(readout: Readout): { power: string; status: string } {
  switch (readout.status) {
    case 'live':
      return { power: `${WATTS.format(readout.w ?? 0)} W`, status: 'live' };
    case 'waiting':
      return {
        power: `${WATTS.format(readout.w ?? 0)} W (stale)`,
        status: `waiting · last reading ${readout.ageS.toFixed(1)} s ago`,
      };
    case 'unavailable':
      return {
        power: '—',
        status: Number.isFinite(readout.ageS)
          ? `UNAVAILABLE · no reading for ${Math.floor(readout.ageS)} s`
          : 'UNAVAILABLE · no reading yet',
      };
  }
}

/** What a screen reader hears when the status changes (not on every tick). */
export function announce(readout: Readout): string {
  switch (readout.status) {
    case 'live':
      return `Clamp on the wire. Live: ${formatReadout(readout).power}.`;
    case 'waiting':
      return 'Clamp off the wire. Waiting: the last reading is kept, marked stale.';
    case 'unavailable':
      return `Unavailable: no reading for ${DEMO_TIMEOUT_S} seconds. The power shows a dash, not zero.`;
  }
}
