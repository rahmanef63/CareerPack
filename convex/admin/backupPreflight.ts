import { query } from "../_generated/server";
import { requireSuperAdmin } from "../_shared/auth";
import { aggregateState, type AggregateState } from "../_shared/adminAggregate";

/**
 * Read-only migration preflight for the Admin Panel's "Backup & Migrasi" tab.
 *
 * Reads ONE document (the `adminStats` singleton) and returns no table counts,
 * rows, file names, or secrets. Every value is either an explicit
 * unknown/manual state or an origin read from runtime configuration. No
 * hostname is hardcoded, and no backup status is invented: without a receipt
 * source the UI must say "not connected / check dashboard".
 *
 * The guard is server-side: `requireSuperAdmin` throws for everyone except the
 * `SUPER_ADMIN_EMAIL` account, so the tab's client-side visibility is only UX.
 * No export, import, env change, cron Resume, or deletion happens here.
 */

type CheckState = "pass" | "warn" | "blocked" | "manual";
type QueueStatus = "manual" | "owner-gate" | "deferred" | "blocked";

function aggregateCheckState(state: AggregateState): CheckState {
  if (state === "missing") return "blocked";
  if (state === "stale") return "warn";
  return "pass";
}

/** First non-empty env var from the runtime configuration, never a literal. */
function configuredOrigin(...names: string[]): string | null {
  for (const name of names) {
    const value = process.env[name];
    if (value && value.trim().length > 0) return value.trim();
  }
  return null;
}

export const getBackupPreflight = query({
  args: {},
  handler: async (ctx) => {
    await requireSuperAdmin(ctx);

    // O(1) singleton read. Never scan `users`/`files`/`cvs` for a migration
    // count: an unbounded count is both expensive and misleading.
    const stats = await ctx.db
      .query("adminStats")
      .withIndex("by_key", (q) => q.eq("key", "global"))
      .first();

    const state = aggregateState(stats?.computedAt ?? null);

    return {
      generatedAt: Date.now(),
      source: {
        repo: "rahmanef63/CareerPack",
        // Configuration-derived only. Null means "not connected", not a guess.
        cloudOrigin: configuredOrigin("CONVEX_CLOUD_ORIGIN", "CONVEX_CLOUD_URL"),
        siteOrigin: configuredOrigin("CONVEX_SITE_ORIGIN", "CONVEX_SITE_URL"),
        deployment: configuredOrigin("CONVEX_DEPLOYMENT"),
      },
      aggregate: {
        present: stats !== null,
        state,
        computedAt: stats?.computedAt ?? null,
      },
      checks: [
        {
          id: "source-config",
          label: "Sumber dari konfigurasi",
          state: "manual" as CheckState,
          detail:
            "Panel membandingkan NEXT_PUBLIC_CONVEX_URL dari build dengan CONVEX_CLOUD_ORIGIN/CONVEX_CLOUD_URL dari backend. Tidak ada hostname yang di-hardcode; jika konfigurasi kosong, statusnya tidak terverifikasi.",
        },
        {
          id: "historical-backup",
          label: "Status historical backup",
          state: "manual" as CheckState,
          detail:
            "Tidak terhubung. Status snapshot historical tidak bisa diklaim dari aplikasi dan arsip bisa kedaluwarsa; cek dashboard/owner receipt.",
        },
        {
          id: "aggregate",
          label: "Agregat admin",
          state: aggregateCheckState(state),
          detail:
            state === "missing"
              ? "Belum ada adminStats. Angka 0 di dashboard berarti 'belum dihitung', bukan 'tabel kosong'."
              : `Agregat ${state}. Nilainya rollup, bukan hitungan baris saat ini.`,
        },
        {
          id: "export-archive",
          label: "Arsip export live + file storage",
          state: "manual" as CheckState,
          detail:
            "Belum ada receipt arsip live di aplikasi. Export wajib --include-file-storage, target eksplisit, dan disimpan di luar repo.",
        },
        {
          id: "restore-drill",
          label: "Restore ke deployment kosong terisolasi",
          state: "blocked" as CheckState,
          detail:
            "Wajib import ke deployment throwaway yang terbukti kosong, lalu export balik dan bandingkan tabel/dokumen/blob.",
        },
        {
          id: "cron-quiesce",
          label: "Cron pruning / deletion",
          state: "manual" as CheckState,
          detail:
            "Jadwal berisi pembersihan demo user, job lama, tabel append-only, dan revocation. Jangan Resume setelah pause tanpa persetujuan owner dan arsip target terverifikasi.",
        },
        {
          id: "cutover",
          label: "Cutover env frontend",
          state: "blocked" as CheckState,
          detail:
            "Ditunda sampai restore terverifikasi dan owner menyetujui. Bukan bagian dari panel ini.",
        },
      ],
      commands: [
        {
          id: "export",
          label: "Export target eksplisit (di luar repo)",
          command: "PROD_ENV_FILE=<ENV_FILE> ./scripts/backup-prod.sh",
          note: "Pilih env file target secara eksplisit; jangan default ke historical self-hosted atau Cloud. Script memverifikasi manifest + setiap baris JSON, lalu prune hanya setelah arsip baru valid. Arsip berisi PII: jangan commit.",
        },
        {
          id: "provision",
          label: "Buat deployment throwaway terisolasi",
          command:
            "bunx convex dev --once --configure new --team <TEAM> --project <THROWAWAY>",
          note: "Jalankan di direktori temp dengan convex/ disalin. Jangan pakai project produksi.",
        },
        {
          id: "import-empty",
          label: "Import ke deployment kosong (tanpa replace)",
          command: "bunx convex import --env-file <ISOLATED_ENV> <ARCHIVE>.zip",
          note: "Tanpa --replace-all. Jika target tidak kosong, hentikan dan pakai deployment throwaway lain.",
        },
        {
          id: "roundtrip",
          label: "Export balik dari deployment isolasi",
          command:
            "bunx convex export --env-file <ISOLATED_ENV> --include-file-storage --path roundtrip.zip",
          note: "Bandingkan jumlah tabel/dokumen/blob dengan arsip sumber sebelum menyatakan restore berhasil.",
        },
        {
          id: "health",
          label: "Cek health deployment isolasi",
          command: "curl -fsS https://<ISOLATED_SITE>/api/health",
          note: "Harus HTTP 200 dengan db=true. Health 200 saja belum membuktikan isi data.",
        },
      ],
      queuePlan: [
        {
          step: "Backup historical: status tidak terhubung; cek dashboard/owner receipt (arsip bisa kedaluwarsa)",
          status: "manual" as QueueStatus,
        },
        {
          step: "Verifikasi endpoint live dari konfigurasi build, bukan hostname hardcoded",
          status: "manual" as QueueStatus,
        },
        {
          step: "Owner menyetujui jendela backup dan target cutover",
          status: "owner-gate" as QueueStatus,
        },
        {
          step: "Runner privat di luar Convex menjalankan export target eksplisit + verifikasi",
          status: "deferred" as QueueStatus,
        },
        {
          step: "Arsip disimpan owner-only di luar repo; enkripsi bila keluar host",
          status: "deferred" as QueueStatus,
        },
        {
          step: "Deployment throwaway kosong dibuat dan schema di-push",
          status: "deferred" as QueueStatus,
        },
        {
          step: "Import ke deployment kosong, export balik, bandingkan",
          status: "deferred" as QueueStatus,
        },
        {
          step: "Cutover env frontend hanya setelah owner melihat laporan",
          status: "blocked" as QueueStatus,
        },
      ],
      guardrails: [
        "Status backup historical tidak bisa diklaim dari aplikasi; arsip bisa kedaluwarsa. Cek dashboard/owner receipt.",
        "Runtime UI tidak menghardcode hostname live/source. Sumber berasal dari NEXT_PUBLIC_CONVEX_URL dan CONVEX_CLOUD_ORIGIN/CONVEX_SITE_ORIGIN.",
        "Jangan pakai totalUsers, storage, atau angka agregat lain sebagai validasi migrasi — itu rollup maksimal 1 jam dan bukan hitungan baris.",
        "Jangan import dengan --replace-all ke deployment produksi. Restore hanya ke deployment kosong terisolasi.",
        "Jangan Resume cron setelah pause tanpa persetujuan owner dan arsip target terverifikasi; jadwal berisi job pruning/deletion.",
        "Panel ini tidak punya tombol backup. Semua perintah hanya untuk disalin dan dijalankan manual oleh owner/runner, tanpa default ke historical.",
        "Arsip berisi PII. Simpan di luar repo, owner-only, dan enkripsi sebelum keluar host.",
      ],
    };
  },
});
