import { describe, expect, it } from "vitest";

import { makeInventoryV2 } from "../../../../test-utils/assessmentApiFixtures";
import { sizingWorkloadFromInventory } from "../sizingWorkloadFromInventory";

describe("sizingWorkloadFromInventory", () => {
  it("returns VM totals when inventory has migratable resources", () => {
    const inventory = makeInventoryV2();
    inventory.data.vms.total = 12;
    Object.assign(inventory.data.vms, {
      cpuCores: { total: 48 },
      ramGB: { total: 256 },
    });

    expect(sizingWorkloadFromInventory(inventory)).toEqual({
      totalVMs: 12,
      totalCPU: 48,
      totalMemory: 256,
    });
  });

  it("returns undefined when totals are zero", () => {
    const inventory = makeInventoryV2();
    inventory.data.vms.total = 0;

    expect(sizingWorkloadFromInventory(inventory)).toBeUndefined();
  });
});
