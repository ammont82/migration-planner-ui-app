import { describe, expect, it } from "vitest";

import {
  makeClusterSummary,
  makeInventoryV2,
} from "../../../../test-utils/assessmentApiFixtures";
import {
  clusterInventoryMapFromSummaries,
  clusterSummariesFromVcenter,
  clusterSummaryToInventoryData,
} from "../clusterSummaryInventory";

describe("clusterSummaryInventory", () => {
  it("maps cluster summaries to inventory rows for the details table", () => {
    const summary = makeClusterSummary({
      vmCount: 12,
      hostCount: 3,
      vmotion: true,
      drs: false,
      vsan: true,
    });

    expect(clusterSummaryToInventoryData(summary)).toMatchObject({
      infra: {
        totalHosts: 3,
        hosts: [{ vmotionSupported: true }],
        datastores: [{ type: "vsan" }],
      },
      vms: { total: 12 },
      clusterFeatures: { drsEnabled: false },
    });
  });

  it("collects full summaries from vCenter payload", () => {
    const full = makeClusterSummary({ id: "c1" });
    const vcenter = {
      data: makeInventoryV2({ id: "vc-1" }),
      clusters: [full, { id: "id-only" }],
    } as Parameters<typeof clusterSummariesFromVcenter>[0];

    expect(clusterSummariesFromVcenter(vcenter)).toEqual([full]);
    expect(Object.keys(clusterInventoryMapFromSummaries([full]))).toEqual([
      "c1",
    ]);
  });
});
