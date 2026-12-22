import type {
  AssessmentVCenterV2,
  Infra,
  InventoryData,
  VMs,
} from "@openshift-migration-advisor/planner-sdk";
import { describe, expect, it } from "vitest";

import {
  makeClusterSummary,
  makeInventoryV2,
} from "../../../../test-utils/assessmentApiFixtures";
import {
  buildClusterInventoryMapForOptions,
  buildClustersMapForOptions,
  buildClustersMapWithEmbeddedFallback,
  clusterIdsFromReportInventory,
  clusterIdsFromVcenterV2,
  clusterVmCountsFromVcenterInfra,
  mergeClusterIds,
  resolveEmbeddedClusterInventory,
  resolveGroupsInventoryForVcenter,
  vcenterV2ToReportSource,
} from "../assessmentV2Inventory";
import {
  type ReportInventorySource,
  reportInventorySourceFromV2,
} from "../groupInventoryFilter";
import type { ReportGroupScopeRow } from "../reportGroupScope";

describe("assessmentV2Inventory", () => {
  const vcenter: AssessmentVCenterV2 = {
    data: {
      id: "vc-1",
      vcenterVersion: "8.0.3.0",
      data: {
        infra: { totalHosts: 2 } as Infra,
        vms: { total: 10 } as VMs,
      },
    },
    clusters: [
      makeClusterSummary({ id: "cluster-a" }),
      makeClusterSummary({ id: "cluster-b" }),
    ],
  };

  it("maps vCenter v2 payload to report inventory source", () => {
    const source = vcenterV2ToReportSource(vcenter, {
      "cluster-a": { vms: { total: 4 } as VMs } as InventoryData,
    });

    expect(source.vcenterId).toBe("vc-1");
    expect(source.vcenterVersion).toBe("8.0.3.0");
    expect(source.vms?.total).toBe(10);
    expect(source.clusters?.["cluster-a"]?.vms?.total).toBe(4);
  });

  it("maps vmsPerCluster to cluster ids when lengths match", () => {
    const infra: Infra = {
      totalHosts: 2,
      hostPowerStates: {},
      networks: [],
      datastores: [],
      vmsPerCluster: [12, 34],
    };
    const map = clusterVmCountsFromVcenterInfra(
      ["cluster-a", "cluster-b"],
      infra,
    );

    expect(map["cluster-a"]?.vms?.total).toBe(12);
    expect(map["cluster-b"]?.vms?.total).toBe(34);
  });

  it("ignores VM group subsets when All VMs is selected", () => {
    const groups: ReportGroupScopeRow[] = [
      {
        id: "group-1",
        name: "Group 1",
        vcenterId: "vc-1",
        vmsCount: 10,
        createdAt: new Date(),
        inventory: makeInventoryV2({
          id: "vc-1",
          data: {
            infra: { totalHosts: 1, networks: [], datastores: [] },
            vms: { total: 10 },
            clusters: {
              "cluster-a": { vms: { total: 10 } },
            },
          } as unknown as InventoryData,
        }),
      },
    ];

    expect(
      resolveGroupsInventoryForVcenter(groups, "vc-1", "all"),
    ).toBeUndefined();
    expect(
      resolveGroupsInventoryForVcenter(
        groups,
        "vc-1",
        "group-1",
        reportInventorySourceFromV2(groups[0].inventory),
      )?.clusters?.["cluster-a"]?.vms?.total,
    ).toBe(10);
  });

  it("uses a single RVTools vCenter subset when All VMs is selected", () => {
    const groups: ReportGroupScopeRow[] = [
      {
        id: "subset-1",
        name: "",
        vcenterId: "vc-1",
        vmsCount: 583,
        createdAt: new Date(),
        inventory: makeInventoryV2({ id: "vc-1" }),
      },
    ];

    expect(
      resolveGroupsInventoryForVcenter(groups, "vc-1", "all")?.vcenterId,
    ).toBe("vc-1");
  });

  it("resolves cluster counts from subset, vCenter, then assessment inventory", () => {
    const map = buildClusterInventoryMapForOptions({
      clusterIds: ["cluster-a", "cluster-b", "cluster-c"],
      subsetInventory: {
        clusters: {
          "cluster-a": { vms: { total: 1 } as VMs } as InventoryData,
        },
      },
      vcenterInventory: {
        clusters: {
          "cluster-b": { vms: { total: 2 } as VMs } as InventoryData,
        },
      },
      assessmentInventory: {
        clusters: {
          "cluster-c": { vms: { total: 3 } as VMs } as InventoryData,
        },
      },
    });

    expect(map["cluster-a"]?.vms?.total).toBe(1);
    expect(map["cluster-b"]?.vms?.total).toBe(2);
    expect(map["cluster-c"]?.vms?.total).toBe(3);
  });

  it("sorts cluster options using fetched inventory and vmsPerCluster", () => {
    const map = buildClusterInventoryMapForOptions({
      clusterIds: ["cluster-b", "cluster-a"],
      loaded: {
        "cluster-a": { vms: { total: 50 } as VMs } as InventoryData,
      },
      infra: {
        totalHosts: 2,
        hostPowerStates: {},
        networks: [],
        datastores: [],
        vmsPerCluster: [12, 34],
      },
    });

    expect(map["cluster-a"]?.vms?.total).toBe(50);
    expect(map["cluster-b"]?.vms?.total).toBe(12);
  });

  it("extracts cluster ids from vCenter v2 response", () => {
    expect(clusterIdsFromVcenterV2(vcenter)).toEqual([
      "cluster-a",
      "cluster-b",
    ]);
  });

  it("merges cluster ids from v2 response and embedded inventory", () => {
    const snapshot: ReportInventorySource = {
      clusters: {
        "cluster-snapshot": { vms: { total: 2 } as VMs } as InventoryData,
      },
    };
    expect(
      mergeClusterIds(
        clusterIdsFromVcenterV2(vcenter),
        clusterIdsFromReportInventory(snapshot),
      ),
    ).toEqual(["cluster-a", "cluster-b", "cluster-snapshot"]);
  });

  it("reads embedded cluster inventory from snapshot maps", () => {
    const snapshot: ReportInventorySource = {
      clusters: {
        "cluster-snapshot": {
          infra: { totalHosts: 1 } as Infra,
          vms: { total: 2 } as VMs,
        },
      },
    };
    expect(
      resolveEmbeddedClusterInventory(snapshot, "cluster-snapshot")?.vms?.total,
    ).toBe(2);
    expect(
      resolveEmbeddedClusterInventory(snapshot, "missing"),
    ).toBeUndefined();
  });

  it("builds cluster map with placeholders for unloaded clusters", () => {
    const map = buildClustersMapForOptions(["cluster-a", "cluster-b"], {
      "cluster-a": { vms: { total: 1 } as VMs } as InventoryData,
    });

    expect(map["cluster-a"]?.vms?.total).toBe(1);
    expect(map["cluster-b"]).toEqual({});
  });

  it("fills unloaded cluster slots from embedded snapshot inventory", () => {
    const subset: ReportInventorySource = {
      clusters: {
        "cluster-b": {
          infra: { totalHosts: 3 } as Infra,
          vms: { total: 7 } as VMs,
        },
      },
    };

    const map = buildClustersMapWithEmbeddedFallback(
      ["cluster-a", "cluster-b"],
      {},
      subset,
    );

    expect(map["cluster-a"]).toEqual({});
    expect(map["cluster-b"]?.infra?.totalHosts).toBe(3);
    expect(map["cluster-b"]?.vms?.total).toBe(7);
  });
});
