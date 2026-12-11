/**
 * Freshness of the denormalized `adminStats` singleton.
 *
 * The aggregator runs hourly (`convex/crons.ts` →
 * `admin-stats-aggregator`), so a `computedAt` older than two hours means the
 * dashboard is reading a stale rollup, not a current count. `missing` is NOT
 * zero: it means the cron has never written the singleton on this deployment.
 * Keeping those three states distinct is what stops the UI from rendering a
 * confident `0` over data that was never counted.
 */
export const AGGREGATE_FRESH_MS = 2 * 60 * 60 * 1000;

export type AggregateState = "missing" | "fresh" | "stale";

export function aggregateState(
  computedAt: number | null | undefined,
  now: number = Date.now(),
  freshMs: number = AGGREGATE_FRESH_MS,
): AggregateState {
  if (
    computedAt === null ||
    computedAt === undefined ||
    !Number.isFinite(computedAt)
  ) {
    return "missing";
  }
  return now - computedAt <= freshMs ? "fresh" : "stale";
}

/**
 * Value to render for a KPI: an em dash when there is no aggregate, the real
 * number — including a true `0` — when there is one.
 */
export function aggregateValue(
  state: AggregateState,
  value: number,
): number | "—" {
  return state === "missing" ? "—" : value;
}

/** Short, locale-independent age label for a `computedAt` timestamp. */
export function formatAggregateAge(  computedAt: number | null | undefined,
  now: number = Date.now(),
): string {
  if (
    computedAt === null ||
    computedAt === undefined ||
    !Number.isFinite(computedAt)
  ) {
    return "belum pernah";
  }
  const delta = Math.max(0, now - computedAt);
  const minutes = Math.floor(delta / 60_000);
  if (minutes < 1) return "baru saja";
  if (minutes < 60) return `${minutes} menit lalu`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} jam lalu`;
  const days = Math.floor(hours / 24);
  return `${days} hari lalu`;
}

/** Deterministic UTC stamp, safe for SSR (no locale/timezone drift). */
export function formatAggregateUtc(
  computedAt: number | null | undefined,
): string {
  if (
    computedAt === null ||
    computedAt === undefined ||
    !Number.isFinite(computedAt)
  ) {
    return "belum pernah";
  }
  return `${new Date(computedAt).toISOString().slice(0, 16).replace("T", " ")} UTC`;
}
