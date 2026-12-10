import { describe, expect, it } from "vitest";
import {
  aggregateLabel,
  sourceBadgeLabel,
  sourceBadgeState,
} from "./backupPreflight";

const PINNED = "https://example.convex.cloud";

describe("sourceBadgeState", () => {
  it("is unknown when the build did not inline a Convex URL", () => {
    expect(sourceBadgeState(null, PINNED)).toBe("unknown");
    expect(sourceBadgeState(undefined, PINNED)).toBe("unknown");
    expect(sourceBadgeState("", PINNED)).toBe("unknown");
  });

  it("is pinned on an exact match, ignoring case and trailing slashes", () => {
    expect(sourceBadgeState(PINNED, PINNED)).toBe("pinned");
    expect(sourceBadgeState(`${PINNED}/`, PINNED)).toBe("pinned");
    expect(sourceBadgeState(PINNED.toUpperCase(), PINNED)).toBe("pinned");
  });

  it("is drift when the build points at a different deployment", () => {
    expect(
      sourceBadgeState(
        "https://other.convex.cloud",
        PINNED,
      ),
    ).toBe("drift");
  });

  it("labels each state for the badge", () => {
    expect(sourceBadgeLabel("pinned")).toBe("Sumber cocok");
    expect(sourceBadgeLabel("drift")).toBe("Endpoint berbeda");
    expect(sourceBadgeLabel("unknown")).toBe("Tidak terverifikasi");
  });

  it("labels missing, stale, and fresh aggregates differently", () => {
    expect(aggregateLabel("missing")).toBe("Belum ada agregat");
    expect(aggregateLabel("stale")).toBe("Agregat tertinggal");
    expect(aggregateLabel("fresh")).toBe("Agregat segar");
  });
});
