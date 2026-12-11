"use client";

import type { FunctionReturnType } from "convex/server";
import {
  AlertTriangle,
  Archive,
  Clock,
  HardDrive,
  ListChecks,
  ShieldCheck,
} from "lucide-react";
import { api } from "../../../../convex/_generated/api";
import { Badge } from "@/shared/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/shared/components/ui/card";
import { CodeBlock } from "@/shared/components/ui/copy-button";
import { formatAggregateAge, formatAggregateUtc } from "../../../../convex/_shared/adminAggregate";
import {
  aggregateLabel,
  sourceBadgeLabel,
  sourceBadgeState,
  type SourceBadgeState,
} from "../lib/backupPreflight";

export type BackupPreflight = FunctionReturnType<
  typeof api.admin.backupPreflight.getBackupPreflight
>;

type CheckState = BackupPreflight["checks"][number]["state"];

const STATE_CLS: Record<string, string> = {
  pass: "border-success/40 bg-success/15 text-success-text",
  pinned: "border-success/40 bg-success/15 text-success-text",
  fresh: "border-success/40 bg-success/15 text-success-text",
  warn: "border-warning/40 bg-warning/20 text-warning-text",
  stale: "border-warning/40 bg-warning/20 text-warning-text",
  blocked: "border-destructive/40 bg-destructive/15 text-destructive-text",
  missing: "border-destructive/40 bg-destructive/15 text-destructive-text",
  drift: "border-warning/40 bg-warning/20 text-warning-text",
  manual: "border-border bg-muted text-muted-foreground",
  unknown: "border-border bg-muted text-muted-foreground",
};

const CHECK_LABEL: Record<CheckState, string> = {
  pass: "lolos",
  warn: "perhatian",
  blocked: "tertahan",
  manual: "manual",
};

const QUEUE_LABEL: Record<
  BackupPreflight["queuePlan"][number]["status"],
  string
> = {
  manual: "manual",
  "owner-gate": "persetujuan owner",
  deferred: "ditunda",
  blocked: "tertahan",
};

export function BackupPreflightReport({
  data,
  runtimeCloudUrl,
  buildId,
}: {
  data: BackupPreflight;
  runtimeCloudUrl: string | null;
  buildId: string | null;
}) {
  const badge: SourceBadgeState = sourceBadgeState(
    runtimeCloudUrl,
    data.source.cloudOrigin ?? "",
  );
  const aggregate = data.aggregate;

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader className="pb-3">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <CardTitle className="flex items-center gap-2 text-base">
                <ShieldCheck className="h-4 w-4 text-brand" />
                Sumber dari konfigurasi
              </CardTitle>
              <CardDescription>
                Read-only. Panel ini membaca satu dokumen agregat dan tidak
                mengekspor, mengimpor, atau mengubah data.
              </CardDescription>
            </div>
            <Badge className={STATE_CLS[badge]}>{sourceBadgeLabel(badge)}</Badge>
          </div>
        </CardHeader>
        <CardContent className="space-y-2 text-sm">
          <Row label="Repo" value={data.source.repo} />
          <Row
            label="Cloud origin (backend config)"
            value={data.source.cloudOrigin ?? "tidak tersedia"}
          />
          <Row
            label="Site origin (backend config)"
            value={data.source.siteOrigin ?? "tidak tersedia"}
          />
          <Row
            label="Deployment (backend config)"
            value={data.source.deployment ?? "tidak tersedia"}
          />
          <Row
            label="Endpoint build ini"
            value={runtimeCloudUrl ?? "tidak di-inline ke build"}
          />
          <Row label="Build ID" value={buildId ?? "tidak tersedia"} />
          <p className="pt-1 text-xs text-muted-foreground">
            Sumber dibaca dari konfigurasi build dan backend; tidak ada hostname
            yang di-hardcode. Status backup historical tidak diklaim di sini —
            cek dashboard/owner receipt karena arsip bisa kedaluwarsa.
          </p>
        </CardContent>
      </Card>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader className="pb-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <CardTitle className="flex items-center gap-2 text-base">
                <Clock className="h-4 w-4 text-brand" />
                {aggregateLabel(aggregate.state)}
              </CardTitle>
              <Badge className={STATE_CLS[aggregate.state]}>
                {aggregate.state}
              </Badge>
            </div>
            <CardDescription>
              Status rollup `adminStats`, bukan hitungan baris langsung.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-1 text-sm">
            <p>
              {aggregate.computedAt === null
                ? "Cron admin-stats-aggregator belum pernah menulis singleton ini. Angka 0 di dashboard berarti tidak ada agregat, bukan tabel kosong."
                : `Terakhir dihitung ${formatAggregateAge(aggregate.computedAt)} (${formatAggregateUtc(aggregate.computedAt)}).`}
            </p>
            <p className="text-xs text-muted-foreground">
              Ambang stale: 2 jam. Cron berjalan tiap jam; lewat dari itu angka
              bisa tertinggal.
            </p>
          </CardContent>
        </Card>

        <Card className="border-warning/40 bg-warning/10">
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-base">
              <AlertTriangle className="h-4 w-4 text-warning-text" />
              Bukan validasi migrasi
            </CardTitle>
          </CardHeader>
          <CardContent className="text-sm text-muted-foreground">
            Jangan memakai `totalUsers`, storage, atau angka agregat lain sebagai
            bukti migrasi berhasil. Rollup ini maksimal berumur satu jam dan
            tidak menghitung baris saat ini. Validasi migrasi hanya lewat
            perbandingan arsip export dengan deployment kosong yang direstore.
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="flex items-center gap-2 text-base">
            <HardDrive className="h-4 w-4 text-brand" />
            Preflight
          </CardTitle>
          <CardDescription>
            Status jujur, termasuk yang belum bisa dibuktikan dari aplikasi.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <ul className="space-y-3">
            {data.checks.map((check) => (
              <li key={check.id} className="flex items-start gap-3 text-sm">
                <Badge className={STATE_CLS[check.state]}>
                  {CHECK_LABEL[check.state]}
                </Badge>
                <div className="min-w-0">
                  <p className="font-medium">{check.label}</p>
                  <p className="text-muted-foreground">{check.detail}</p>
                </div>
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="flex items-center gap-2 text-base">
            <Archive className="h-4 w-4 text-brand" />
            Perintah resmi (salin manual)
          </CardTitle>
          <CardDescription>
            Tidak dieksekusi oleh panel dan tidak ada tombol backup. Ganti
            placeholder di {"`<...>`"} setelah owner menyetujui target.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {data.commands.map((command) => (
            <div key={command.id} className="space-y-1.5">
              <p className="text-sm font-medium">{command.label}</p>
              <CodeBlock value={command.command} label={`Salin: ${command.label}`} />
              <p className="text-xs text-muted-foreground">{command.note}</p>
            </div>
          ))}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="flex items-center gap-2 text-base">
            <ListChecks className="h-4 w-4 text-brand" />
            Rencana runner privat (di luar Convex)
          </CardTitle>
          <CardDescription>
            Antrean kerja, belum dijalankan. Data harus restore ke deployment
            kosong terisolasi sebelum cutover env.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <ol className="space-y-2 text-sm">
            {data.queuePlan.map((item, index) => (
              <li key={item.step} className="flex items-start gap-3">
                <span className="w-5 shrink-0 text-xs tabular-nums text-muted-foreground">
                  {index + 1}.
                </span>
                <span className="min-w-0 flex-1">{item.step}</span>
                <Badge className={STATE_CLS[item.status]}>
                  {QUEUE_LABEL[item.status]}
                </Badge>
              </li>
            ))}
          </ol>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base">Guardrail</CardTitle>
        </CardHeader>
        <CardContent>
          <ul className="list-disc space-y-1.5 pl-5 text-sm text-muted-foreground">
            {data.guardrails.map((rule) => (
              <li key={rule}>{rule}</li>
            ))}
          </ul>
        </CardContent>
      </Card>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col gap-0.5 sm:flex-row sm:gap-2">
      <span className="shrink-0 text-xs text-muted-foreground sm:w-40">
        {label}
      </span>
      <span className="min-w-0 break-all font-mono text-xs">{value}</span>
    </div>
  );
}
