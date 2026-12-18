import { describe, expect, it } from "vitest";

import { makeInventoryV2 } from "../../../../test-utils/assessmentApiFixtures";
import { getMissingMetrics } from "../GetMissingMetrics";

describe("getMissingMetrics", () => {
  it("returns no missing metrics when there are no VMs", () => {
    const inventory = makeInventoryV2();
    inventory.data.vms.total = 0;

    expect(getMissingMetrics(inventory)).toEqual([]);
  });

  it("accepts complete metrics and the OS and NIC fallback fields", () => {
    const inventory = makeInventoryV2();
    Object.assign(inventory.data.vms, {
      cpuCores: { total: 4 },
      distributionByCpuTier: { "0-4": 1 },
      ramGB: { total: 8 },
      distributionByMemoryTier: { "5-16": 1 },
      os: { Linux: 1 },
      diskSizeTier: { "0-10": {} },
      diskTypes: { thin: {} },
      nicCount: { total: 1 },
    });
    Object.assign(inventory.data.infra, { hosts: [{}], networks: [{}] });

    expect(getMissingMetrics(inventory)).toEqual([]);
  });

  it("lists missing metrics in display order for an incomplete inventory", () => {
    const inventory = makeInventoryV2();
    Object.assign(inventory.data.vms, {
      cpuCores: { total: 0 },
      distributionByCpuTier: { "0-4": 1 },
      ramGB: { total: 8 },
      distributionByMemoryTier: {},
      os: {},
      osInfo: {},
      diskSizeTier: {},
      diskTypes: {},
      nicCount: { total: 0 },
      distributionByNicCount: {},
    });

    expect(getMissingMetrics(inventory)).toEqual([
      "CPU",
      "Memory",
      "Operating systems",
      "Disk size tiers",
      "Disk types",
      "Hosts",
      "Networks",
      "NIC count",
    ]);
  });
});
