/**
 * UI-side state for the Backup & Migrasi badge.
 *
 * `pinned` = the build currently rendered talks to the deployment the reviewed
 * source pins. `drift` = it talks somewhere else. `unknown` = the public env
 * was not inlined into this build, so no claim is possible. We never probe the
 * deployment from the browser to upgrade `unknown` into `pinned`.
 */
export type SourceBadgeState = "pinned" | "drift" | "unknown";

export type AggregateState = "missing" | "fresh" | "stale";

export const AGGREGATE_LABEL: Record<AggregateState, string> = {
  missing: "Belum ada agregat",
  fresh: "Agregat segar",
  stale: "Agregat tertinggal",
};

export function aggregateLabel(state: AggregateState): string {
  return AGGREGATE_LABEL[state];
}

function parseOrigin(raw: string | null | undefined): string | null {
  const value = raw?.trim();
  // Compare origins only. Do not guess what an invalid configured URL means.
  if (!value || !/^https?:\/\/[^/]/i.test(value) || /[\s\\?#]/.test(value)) return null;
  if (!/^https?:\/\/[^/]+\/?$/i.test(value) || value.includes("@")) return null;
  try {
    const url = new URL(value);
    return url.pathname === "/" ? url.origin : null;
  } catch {
    return null;
  }
}

export function sourceBadgeState(
  runtimeCloudUrl: string | null | undefined,
  pinnedCloudUrl: string,
): SourceBadgeState {
  const runtime = parseOrigin(runtimeCloudUrl);
  const pinned = parseOrigin(pinnedCloudUrl);
  if (!runtime || !pinned) return "unknown";
  return runtime === pinned ? "pinned" : "drift";
}

export function sourceBadgeLabel(state: SourceBadgeState): string {
  switch (state) {
    case "pinned":
      return "Sumber cocok";
    case "drift":
      return "Endpoint berbeda";
    default:
      return "Tidak terverifikasi";
  }
}
