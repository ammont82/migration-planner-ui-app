import { describe, expect, it } from "vitest";

import { makeInventoryV2 } from "../../../../test-utils/assessmentApiFixtures";
import { ALL_VMS_GROUP_ID } from "../groupViewModel";
import type { ReportGroupScopeRow } from "../reportGroupScope";
import {
  resolveRvtoolsEffectiveVcenterSubsetId,
  resolveRvtoolsScopedVcenterApiId,
  rvtoolsVcenterScopeInventories,
} from "../rvtoolsReportInventoryScope";

const subset = (id: string, vcenterId: string): ReportGroupScopeRow => ({
  id,
  name: id,
  vcenterId,
  vmsCount: 1,
  createdAt: new Date(),
  inventory: makeInventoryV2({ id: vcenterId }),
});

describe("rvtoolsReportInventoryScope", () => {
  it("returns vCenter scope rows only for rvtools source type", () => {
    expect(
      rvtoolsVcenterScopeInventories("rvtools", [
        { id: "vc-1", clusterCount: 1 },
      ]),
    ).toEqual([expect.objectContaining({ id: "vc-1", vcenterId: "vc-1" })]);
    expect(
      rvtoolsVcenterScopeInventories("source", [
        { id: "vc-1", clusterCount: 1 },
      ]),
    ).toEqual([]);
  });

  it("builds vCenter scope rows from v2 vCenter summaries", () => {
    expect(
      rvtoolsVcenterScopeInventories("rvtools", [
        { id: "vc-api-1", clusterCount: 2 },
        { id: "vc-api-2", clusterCount: 1 },
      ]),
    ).toEqual([
      expect.objectContaining({ id: "vc-api-1", vcenterId: "vc-api-1" }),
      expect.objectContaining({ id: "vc-api-2", vcenterId: "vc-api-2" }),
    ]);
  });

  it("auto-selects the only vCenter subset", () => {
    const subsets = [subset("s1", "vc-api-1")];
    expect(resolveRvtoolsEffectiveVcenterSubsetId(subsets, null)).toBe("s1");
    expect(
      resolveRvtoolsScopedVcenterApiId(
        subsets,
        resolveRvtoolsEffectiveVcenterSubsetId(subsets, null),
      ),
    ).toBe("vc-api-1");
  });

  it("requires explicit selection when multiple vCenters exist", () => {
    const subsets = [subset("s1", "vc-1"), subset("s2", "vc-2")];
    expect(resolveRvtoolsEffectiveVcenterSubsetId(subsets, null)).toBe(
      ALL_VMS_GROUP_ID,
    );
    expect(
      resolveRvtoolsScopedVcenterApiId(
        subsets,
        resolveRvtoolsEffectiveVcenterSubsetId(subsets, null),
      ),
    ).toBeUndefined();

    expect(resolveRvtoolsEffectiveVcenterSubsetId(subsets, "s2")).toBe("s2");
    expect(resolveRvtoolsScopedVcenterApiId(subsets, "s2")).toBe("vc-2");
  });
});
