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

export function sourceBadgeState(
  runtimeCloudUrl: string | null | undefined,
  pinnedCloudUrl: string,
): SourceBadgeState {
  if (!runtimeCloudUrl || !pinnedCloudUrl) return "unknown";
  const normalize = (url: string) => url.trim().replace(/\/+$/, "").toLowerCase();
  return normalize(runtimeCloudUrl) === normalize(pinnedCloudUrl)
    ? "pinned"
    : "drift";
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
