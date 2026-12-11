"use client";

import { useQuery } from "convex/react";
import { api } from "../../../../convex/_generated/api";
import { Skeleton } from "@/shared/components/ui/skeleton";
import { BackupPreflightReport } from "./BackupPreflightReport";

/**
 * Super-admin-only container. The server query calls `requireSuperAdmin`
 * independently; the tab is hidden for non-super-admins as UX, not as the
 * security boundary.
 */
export function BackupPanel() {
  const preflight = useQuery(api.admin.backupPreflight.getBackupPreflight);

  if (preflight === undefined) {
    return (
      <div className="space-y-3">
        <p role="status" className="text-sm">Memuat pemeriksaan backup…</p>
        <div className="space-y-3" aria-hidden="true">
          <Skeleton className="h-40 w-full" />
          <Skeleton className="h-56 w-full" />
        </div>
      </div>
    );
  }

  return (
    <BackupPreflightReport
      data={preflight}
      runtimeCloudUrl={process.env.NEXT_PUBLIC_CONVEX_URL ?? null}
      buildId={process.env.NEXT_PUBLIC_BUILD_ID ?? null}
    />
  );
}
