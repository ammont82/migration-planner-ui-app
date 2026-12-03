import { describe, expect, it } from "vitest";

import type { AssessmentSnapshot } from "../AssessmentSnapshot";
import { hasUsefulData } from "../SnapshotParser";

const buildSnapshot = (
  createdAt: string,
  data: Partial<AssessmentSnapshot>,
): AssessmentSnapshot => ({
  createdAt,
  ...data,
});

const buildLegacySnapshot = (
  createdAt: string,
  data: Record<string, unknown>,
): AssessmentSnapshot => ({
  createdAt,
  ...data,
});

describe("hasUsefulData", () => {
  it("returns false when snapshots are empty", () => {
    expect(hasUsefulData(undefined)).toBe(false);
    expect(hasUsefulData([])).toBe(false);
  });

  it("returns true when clusters is present and non-null", () => {
    const snapshots = [
      buildSnapshot("2024-01-01T00:00:00Z", {
        inventory: {
          vcenterId: "vcenter-1",
          clusters: {},
        },
      }),
    ];

    expect(hasUsefulData(snapshots)).toBe(true);
  });

  it("returns false when clusters is null even if legacy inventory data exists", () => {
    const snapshots = [
      buildSnapshot("2024-01-01T00:00:00Z", {
        inventory: {
          vcenterId: "vcenter-1",
          clusters: null,
          infra: { totalHosts: 7 },
        } as unknown as AssessmentSnapshot["inventory"],
      }),
    ];

    expect(hasUsefulData(snapshots)).toBe(false);
  });

  it("returns true when legacy inventory.infra or inventory.vms exists", () => {
    const snapshots = [
      buildSnapshot("2024-01-01T00:00:00Z", {
        inventory: {
          infra: { totalHosts: 7 },
          vms: { total: 217 },
        } as unknown as AssessmentSnapshot["inventory"],
      }),
    ];

    expect(hasUsefulData(snapshots)).toBe(true);
  });

  it("returns true when legacy top-level infra or vms exists", () => {
    const snapshots = [
      buildLegacySnapshot("2024-01-01T00:00:00Z", {
        infra: { totalHosts: 3 },
        vms: { total: 12 },
      }),
    ];

    expect(hasUsefulData(snapshots)).toBe(true);
  });

  it("returns false when latest snapshot lacks inventory data", () => {
    const snapshots = [
      buildLegacySnapshot("2024-01-01T00:00:00Z", {
        inventory: { infra: { totalHosts: 1 } },
      }),
      buildSnapshot("2024-01-02T00:00:00Z", {
        inventory: {
          vcenterId: "vcenter-1",
          clusters: null,
        } as unknown as AssessmentSnapshot["inventory"],
      }),
    ];

    expect(hasUsefulData(snapshots)).toBe(false);
  });
});
