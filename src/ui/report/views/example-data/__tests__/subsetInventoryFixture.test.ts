import { describe, expect, it } from "vitest";

import { getExampleInventory } from "../inventoryFixture";
import { getExampleSubsetInventories } from "../subsetInventoryFixture";

describe("getExampleSubsetInventories", () => {
  it("returns three demo groups with VM counts matching the design mockup", () => {
    const subsets = getExampleSubsetInventories(getExampleInventory());

    expect(subsets).toHaveLength(3);
    expect(subsets.map((subset) => subset.name)).toEqual([
      "Group 1",
      "Group 2",
      "Group 3",
    ]);
    expect(subsets.map((subset) => subset.vmsCount)).toEqual([350, 180, 100]);
  });

  it("scopes each subset inventory to a single cluster view", () => {
    const subsets = getExampleSubsetInventories(getExampleInventory());

    expect(
      (subsets[0].inventory.data as { clusters?: Record<string, unknown> })
        .clusters,
    ).toHaveProperty("domain-c34");
    const vmsTotal = (subset: (typeof subsets)[number]) =>
      (
        subset.inventory.data.vcenter as
          { vms?: { total?: number } } | undefined
      )?.vms?.total;
    expect(vmsTotal(subsets[0])).toBe(350);
    expect(vmsTotal(subsets[1])).toBe(180);
    expect(vmsTotal(subsets[2])).toBe(100);
  });
});
