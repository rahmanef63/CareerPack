import { describe, expect, it } from "vitest";
import {
  AGGREGATE_FRESH_MS,
  aggregateState,
  aggregateValue,
  formatAggregateAge,
  formatAggregateUtc,
} from "./adminAggregate";

const NOW = Date.UTC(2026, 11, 10, 12, 0, 0);

describe("aggregateState", () => {
  it("treats null/undefined/NaN as missing, never as zero", () => {
    expect(aggregateState(null, NOW)).toBe("missing");
    expect(aggregateState(undefined, NOW)).toBe("missing");
    expect(aggregateState(Number.NaN, NOW)).toBe("missing");
  });

  it("is fresh inside the two-hour window, including the boundary", () => {
    expect(aggregateState(NOW - 30_000, NOW)).toBe("fresh");
    expect(aggregateState(NOW - AGGREGATE_FRESH_MS, NOW)).toBe("fresh");
  });

  it("is stale one millisecond beyond the window", () => {
    expect(aggregateState(NOW - AGGREGATE_FRESH_MS - 1, NOW)).toBe("stale");
    expect(aggregateState(NOW - 3 * 60 * 60 * 1000, NOW)).toBe("stale");
  });
});

describe("aggregateValue", () => {
  it("renders an em dash when no aggregate exists", () => {
    expect(aggregateValue("missing", 0)).toBe("—");
    expect(aggregateValue("missing", 44)).toBe("—");
  });

  it("keeps a real zero and a real count when the aggregate exists", () => {
    expect(aggregateValue("fresh", 0)).toBe(0);
    expect(aggregateValue("fresh", 44)).toBe(44);
    expect(aggregateValue("stale", 47)).toBe(47);
  });
});

describe("aggregate labels", () => {
  it("formats a deterministic age", () => {
    expect(formatAggregateAge(null, NOW)).toBe("belum pernah");
    expect(formatAggregateAge(NOW - 30_000, NOW)).toBe("baru saja");
    expect(formatAggregateAge(NOW - 5 * 60_000, NOW)).toBe("5 menit lalu");
    expect(formatAggregateAge(NOW - 3 * 60 * 60_000, NOW)).toBe("3 jam lalu");
    expect(formatAggregateAge(NOW - 2 * 24 * 60 * 60_000, NOW)).toBe(
      "2 hari lalu",
    );
  });

  it("formats a UTC stamp without locale drift", () => {
    expect(formatAggregateUtc(NOW)).toBe("2026-12-10 12:00 UTC");
    expect(formatAggregateUtc(null)).toBe("belum pernah");
  });
});
