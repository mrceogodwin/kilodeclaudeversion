/**
 * Adaptive poll cadence for chat / cinema talk.
 * Active tab + recent input -> snappy; idle -> slow; hidden -> stop.
 * Realtime can be added later without changing the polling contract.
 */
export const CHAT_POLL_ACTIVE_MS = 90_000;
export const CHAT_POLL_IDLE_MS = 180_000;
export const CINEMA_POLL_ACTIVE_MS = 90_000;
export const CINEMA_POLL_IDLE_MS = 180_000;
export const POLL_IDLE_AFTER_MS = 35_000;

export const ACTIVITY_EVENTS = ["pointerdown", "keydown", "touchstart"] as const;

export function pollDelayMs(
  lastActivityAt: number,
  activeMs: number,
  idleMs: number,
  now = Date.now(),
): number {
  if (typeof document !== "undefined" && document.hidden) return 0;
  return now - lastActivityAt < POLL_IDLE_AFTER_MS ? activeMs : idleMs;
}
