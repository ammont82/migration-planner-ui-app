import type { Infra } from "@openshift-migration-advisor/planner-sdk";
import { describe, expect, it } from "vitest";

import { ALL_CLUSTERS_ID } from "../clusterViewModel";
import type { ReportInventorySource } from "../groupInventoryFilter";
import { ALL_VMS_GROUP_ID } from "../groupViewModel";
import {
  buildViewingScopeCounts,
  clusterCountFromInfra,
  formatReportScopeCounts,
  hasResolvableClusterMetadata,
  resolveClusterCountFromInventory,
} from "../reportScopeSummary";

describe("formatReportScopeCounts", () => {
  it("formats singular and plural labels", () => {
    expect(
      formatReportScopeCounts({
        vmCount: 64,
        vcenterCount: 1,
        clusterCount: 2,
      }),
    ).toBe("64 VMs - 1 vCenter - 2 clusters");
  });

  it("can omit cluster totals when metadata is unavailable", () => {
    expect(
      formatReportScopeCounts(
        {
          vmCount: 386,
          vcenterCount: 1,
          clusterCount: 0,
        },
        { includeClusterCount: false },
      ),
    ).toBe("386 VMs - 1 vCenter");
  });
});

describe("hasResolvableClusterMetadata", () => {
  it("returns false for aggregate VM and host inventory without cluster fields", () => {
    expect(
      hasResolvableClusterMetadata({
        infra: {
          totalHosts: 8,
          hosts: [{ id: "host-1", vendor: "HPE", model: "x" }],
          hostPowerStates: { green: 8 },
          networks: [],
          datastores: [],
        },
        vms: { total: 386 } as never,
      }),
    ).toBe(false);
  });
});

describe("resolveClusterCountFromInventory", () => {
  it("prefers embedded cluster maps over infra totals", () => {
    expect(
      resolveClusterCountFromInventory({
        clusters: { a: {}, b: {} },
        infra: { clustersPerDatacenter: [5] },
      } as unknown as ReportInventorySource),
    ).toBe(2);
  });

  it("sums clustersPerDatacenter when no cluster map exists", () => {
    expect(
      resolveClusterCountFromInventory({
        infra: { clustersPerDatacenter: [2, 1] },
      } as unknown as ReportInventorySource),
    ).toBe(3);
  });

  it("returns 0 when cluster metadata is absent", () => {
    expect(
      resolveClusterCountFromInventory({
        infra: {},
      } as unknown as ReportInventorySource),
    ).toBe(0);
  });

  it("counts unique host cluster names", () => {
    expect(
      resolveClusterCountFromInventory({
        infra: {
          hosts: [
            { vendor: "a", model: "b", cluster: "cluster-a" },
            { vendor: "a", model: "b", cluster: "cluster-b" },
            { vendor: "a", model: "b", cluster: "cluster-a" },
          ],
        } as never,
      }),
    ).toBe(2);
  });
});

describe("clusterCountFromInfra", () => {
  it("ignores invalid entries in clustersPerDatacenter", () => {
    expect(
      clusterCountFromInfra({
        clustersPerDatacenter: [2, -1, 0],
      } as unknown as Infra),
    ).toBe(2);
  });
});

describe("buildViewingScopeCounts", () => {
  it("counts all vCenters when none is selected", () => {
    const counts = buildViewingScopeCounts({
      vmTotal: 64,
      showVcenterFilter: true,
      selectedVcenterScopeId: ALL_VMS_GROUP_ID,
      allVmsGroupId: ALL_VMS_GROUP_ID,
      totalVcenterCount: 3,
      selectedClusterId: ALL_CLUSTERS_ID,
      allClustersId: ALL_CLUSTERS_ID,
      clustersInScope: {},
    });
    expect(counts.vcenterCount).toBe(3);
    expect(counts.clusterCount).toBe(0);
  });
});
