import type {
  InventoryData,
  InventoryV2,
} from "@openshift-migration-advisor/planner-sdk";
import { act, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import {
  makeAssessmentV2,
  makeClusterSummary,
  makeInventoryV2,
} from "../../../../test-utils/assessmentApiFixtures";
import type { SizingPdfData } from "../../helpers/clusterSizingPdfExport";
import { clusterSummaryToInventoryData } from "../../helpers/clusterSummaryInventory";
import { mockClusterRequirementsResponse } from "../../views/cluster-sizer/__tests__/mocks/ClusterRequirementsResponse.mock";
import { EXAMPLE_FORM_VALUES } from "../../views/example-data/clusterSizingFixture";
import { useReportPageViewModel2 } from "../useReportPageViewModel2";

const createSizingPdfData = (
  clusterId: string,
  clusterName: string,
): SizingPdfData => ({
  clusterId,
  clusterName,
  formValues: EXAMPLE_FORM_VALUES,
  result: mockClusterRequirementsResponse,
});

const {
  mockAssessmentsStore,
  mockAssessmentDetails,
  mockRouteId,
  mockSetSearchParams,
} = vi.hoisted(() => {
  const assessmentDetails = { current: new Map() };

  return {
    mockAssessmentsStore: {
      subscribe: vi.fn(() => () => {}),
      getDetailsSnapshot: vi.fn(() => assessmentDetails.current),
      get: vi.fn().mockResolvedValue(undefined),
      getVcenter: vi.fn(),
      getSubsetGroupInventory: vi.fn(),
      getVcenterCluster: vi.fn(),
      getVcenterClusterAsInventoryV2: vi.fn(),
    },
    mockAssessmentDetails: assessmentDetails,
    mockRouteId: { current: "assessment-1" },
    mockSetSearchParams: vi.fn(),
  };
});

vi.mock("react-router-dom", () => ({
  useParams: () => ({ id: mockRouteId.current }),
  useSearchParams: () => [new URLSearchParams(), mockSetSearchParams],
}));

vi.mock("@openshift-migration-advisor/ioc", () => ({
  useInjection: () => mockAssessmentsStore,
}));

describe("useReportPageViewModel2", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockAssessmentDetails.current = new Map();
    mockRouteId.current = "assessment-1";
    mockAssessmentsStore.getVcenter.mockReset();
    mockAssessmentsStore.getSubsetGroupInventory.mockReset();
    mockAssessmentsStore.getVcenterCluster.mockReset();
    mockAssessmentsStore.getVcenterClusterAsInventoryV2.mockReset();
    mockAssessmentsStore.getVcenterCluster.mockImplementation(
      (_assessmentId: string, _vcenterId: string, clusterId: string) => {
        const totals: Record<string, number> = {
          "cluster-alpha": 10,
          "cluster-mid": 285,
          "cluster-zulu": 288,
        };
        return Promise.resolve({
          vms: { total: totals[clusterId] ?? 1 },
        } as unknown as InventoryData);
      },
    );
  });

  it("loads the assessment when mounted", () => {
    renderHook(() => useReportPageViewModel2());

    expect(mockAssessmentsStore.get).toHaveBeenCalledWith("assessment-1");
  });

  it("shows the group filter only when group inventories are present", () => {
    mockAssessmentDetails.current = new Map([
      [
        "assessment-1",
        makeAssessmentV2({
          id: "assessment-1",
          groups: [{ id: "group-1" }],
        }),
      ],
    ]);

    const { result, rerender } = renderHook(() => useReportPageViewModel2());

    expect(result.current.filters.isGroupSelectVisible).toBe(true);

    mockAssessmentDetails.current = new Map([
      ["assessment-1", makeAssessmentV2({ id: "assessment-1", groups: [] })],
    ]);
    rerender();

    expect(result.current.filters.isGroupSelectVisible).toBe(false);
  });

  it("displays the assessment inventory on entry", () => {
    const assessment = makeAssessmentV2({ id: "assessment-1" });
    mockAssessmentDetails.current = new Map([["assessment-1", assessment]]);

    const { result } = renderHook(() => useReportPageViewModel2());

    expect(result.current.reportDisplay).toMatchObject({
      scope: "assessment",
      vcenterId: assessment.data.id,
    });
    expect(result.current.reportDisplay?.inventory).toBe(assessment.data);
    expect(result.current.reportDisplay).not.toHaveProperty("clusters");
    expect(result.current.reportDisplay).not.toHaveProperty("clusterId");
    expect(mockAssessmentsStore.getVcenter).not.toHaveBeenCalled();
    expect(
      mockAssessmentsStore.getVcenterClusterAsInventoryV2,
    ).not.toHaveBeenCalled();
  });

  it("displays the selected group inventory", async () => {
    const groupInventory = makeInventoryV2({ id: "group-inventory" });
    groupInventory.data.infra.clustersPerDatacenter = [1];
    mockAssessmentDetails.current = new Map([
      [
        "assessment-1",
        makeAssessmentV2({
          id: "assessment-1",
          totalClusters: 3,
          vcenters: [
            { id: "vc-1", clusterCount: 1 },
            { id: "vc-2", clusterCount: 1 },
          ],
          groups: [{ id: "group-1" }],
        }),
      ],
    ]);
    mockAssessmentsStore.getSubsetGroupInventory.mockResolvedValue({
      data: groupInventory,
      clusters: [],
    });

    const { result } = renderHook(() => useReportPageViewModel2());
    act(() => result.current.filters.onSelectGroupOption("group-1"));

    await waitFor(() => {
      expect(result.current.reportDisplay).toMatchObject({
        scope: "group",
        vcenterId: "group-inventory",
      });
    });
    expect(result.current.reportDisplay?.inventory).toBe(groupInventory);
    expect(mockAssessmentsStore.getSubsetGroupInventory).toHaveBeenCalledWith(
      "assessment-1",
      "group-1",
    );
    expect(result.current.reportDisplay).not.toHaveProperty("clusters");
    expect(result.current.filters.filteredReportCounts).toMatchObject({
      vcenterCount: 1,
      clusterCount: 1,
    });
    expect(mockAssessmentsStore.getVcenter).not.toHaveBeenCalled();
  });

  it("sorts cluster options by VM count descending", async () => {
    const vcenterInventory = makeInventoryV2({
      id: "vc-1",
      data: {
        infra: { totalHosts: 1, networks: [], datastores: [] },
        vms: { total: 583 },
      } as unknown as InventoryData,
    });
    mockAssessmentDetails.current = new Map([
      ["assessment-1", makeAssessmentV2({ id: "assessment-1" })],
    ]);
    mockAssessmentsStore.getVcenter.mockResolvedValue({
      data: vcenterInventory,
      clusters: [
        makeClusterSummary({
          id: "cluster-alpha",
          vmCount: 10,
        }),
        makeClusterSummary({
          id: "cluster-mid",
          vmCount: 285,
        }),
        makeClusterSummary({
          id: "cluster-zulu",
          vmCount: 288,
        }),
      ],
    });

    const { result } = renderHook(() => useReportPageViewModel2());
    act(() => result.current.filters.onSelectVCenterOption("vc-1"));

    await waitFor(() => {
      expect(
        result.current.filters.clusterOptions.map((option) => option.id),
      ).toEqual(["all", "cluster-zulu", "cluster-mid", "cluster-alpha"]);
    });
    expect(mockAssessmentsStore.getVcenterCluster).not.toHaveBeenCalled();
  });

  it("exposes vCenter cluster summaries for inventory details without per-cluster GETs", async () => {
    const clusterASummary = makeClusterSummary({
      id: "cluster-a",
      vmCount: 42,
      hostCount: 4,
    });
    const clusterBSummary = makeClusterSummary({
      id: "cluster-b",
      vmCount: 3,
      hostCount: 1,
    });
    mockAssessmentDetails.current = new Map([
      ["assessment-1", makeAssessmentV2({ id: "assessment-1" })],
    ]);
    mockAssessmentsStore.getVcenter.mockResolvedValue({
      data: makeInventoryV2({ id: "vc-1" }),
      clusters: [clusterASummary, clusterBSummary],
    });

    const { result } = renderHook(() => useReportPageViewModel2());
    act(() => result.current.filters.onSelectVCenterOption("vc-1"));

    await waitFor(() => {
      expect(result.current.inventoryDetails?.clusters?.["cluster-a"]).toEqual(
        clusterSummaryToInventoryData(clusterASummary),
      );
    });
    expect(result.current.inventoryDetails?.isAggregateView).toBe(true);
    expect(
      Object.keys(result.current.inventoryDetails?.clusters ?? {}),
    ).toEqual(["cluster-a", "cluster-b"]);
    expect(mockAssessmentsStore.getVcenterCluster).not.toHaveBeenCalled();
  });

  it("loads and displays the selected vCenter inventory", async () => {
    const vcenterInventory = makeInventoryV2({
      id: "vc-2",
      vcenterVersion: "8.0.3",
    });
    mockAssessmentDetails.current = new Map([
      [
        "assessment-1",
        makeAssessmentV2({
          id: "assessment-1",
          totalClusters: 3,
          vcenters: [
            { id: "vc-1", clusterCount: 1 },
            { id: "vc-2", clusterCount: 1 },
          ],
        }),
      ],
    ]);
    mockAssessmentsStore.getVcenter.mockResolvedValue({
      data: vcenterInventory,
      clusters: [{ id: "cluster-2" }],
    });

    const { result } = renderHook(() => useReportPageViewModel2());
    act(() => result.current.filters.onSelectVCenterOption("vc-2"));

    expect(mockAssessmentsStore.getVcenter).toHaveBeenCalledWith(
      "assessment-1",
      "vc-2",
    );
    await waitFor(() => {
      expect(result.current.reportDisplay?.inventory).toBe(vcenterInventory);
    });
    expect(result.current.reportDisplay).toMatchObject({
      scope: "vcenter",
      vcenterId: "vc-2",
      vcenterVersion: "8.0.3",
    });
    expect(result.current.reportDisplay).not.toHaveProperty("clusters");
    expect(result.current.filters.clusterOptions[1].id).toBe("cluster-2");
    expect(result.current.filters.filteredReportCounts.clusterCount).toBe(1);

    act(() => result.current.filters.onSelectVCenterOption("all"));
    expect(result.current.reportDisplay?.scope).toBe("assessment");
  });

  it("loads a cluster with the vCenter API id and falls back to the selected id", async () => {
    const vcenterInventory = makeInventoryV2({
      id: "canonical-vc",
      vcenterVersion: "8.0.3",
    });
    const clusterInventory = makeInventoryV2({ id: "cluster-1" });
    mockAssessmentDetails.current = new Map([
      ["assessment-1", makeAssessmentV2({ id: "assessment-1" })],
    ]);
    mockAssessmentsStore.getVcenter.mockResolvedValue({
      data: vcenterInventory,
      clusters: [{ id: "cluster-1" }],
    });
    let resolveCluster!: (inventory: InventoryV2) => void;
    mockAssessmentsStore.getVcenterClusterAsInventoryV2.mockImplementation(
      (_assessmentId: string, vcenterId: string) =>
        vcenterId === "canonical-vc"
          ? Promise.reject(new Error("Canonical id unavailable"))
          : new Promise<InventoryV2>((resolve) => {
              resolveCluster = resolve;
            }),
    );

    const { result } = renderHook(() => useReportPageViewModel2());
    act(() => result.current.filters.onSelectVCenterOption("vc-1"));
    await waitFor(() => {
      expect(result.current.filters.clusterOptions).toHaveLength(2);
    });
    act(() => result.current.filters.onSelectClusterOption("cluster-1"));

    await waitFor(() => {
      expect(
        mockAssessmentsStore.getVcenterClusterAsInventoryV2,
      ).toHaveBeenNthCalledWith(2, "assessment-1", "vc-1", "cluster-1");
    });
    expect(
      mockAssessmentsStore.getVcenterClusterAsInventoryV2,
    ).toHaveBeenNthCalledWith(1, "assessment-1", "canonical-vc", "cluster-1");
    expect(result.current.reportDisplay).toBeUndefined();
    expect(result.current.isDisplayLoading).toBe(true);

    await act(async () => {
      resolveCluster(clusterInventory);
      await Promise.resolve();
    });
    expect(result.current.reportDisplay).toMatchObject({
      scope: "cluster",
      vcenterId: "canonical-vc",
      vcenterVersion: "8.0.3",
    });
    expect(result.current.reportDisplay?.inventory).toBe(clusterInventory);
    expect(result.current.reportDisplay).not.toHaveProperty("clusterId");
    expect(result.current.reportDisplay).not.toHaveProperty("clusters");

    act(() => result.current.filters.onSelectClusterOption("all"));
    expect(result.current.reportDisplay?.inventory).toBe(vcenterInventory);
    expect(result.current.reportDisplay?.scope).toBe("vcenter");
  });

  it("keeps cluster display when the already-selected cluster is chosen again", async () => {
    const vcenterInventory = makeInventoryV2({ id: "vc-1" });
    const clusterInventory = makeInventoryV2({ id: "cluster-1" });
    mockAssessmentDetails.current = new Map([
      ["assessment-1", makeAssessmentV2({ id: "assessment-1" })],
    ]);
    mockAssessmentsStore.getVcenter.mockResolvedValue({
      data: vcenterInventory,
      clusters: [{ id: "cluster-1" }],
    });
    mockAssessmentsStore.getVcenterClusterAsInventoryV2.mockResolvedValue(
      clusterInventory,
    );

    const { result } = renderHook(() => useReportPageViewModel2());
    act(() => result.current.filters.onSelectVCenterOption("vc-1"));
    await waitFor(() => {
      expect(result.current.filters.clusterOptions).toHaveLength(2);
    });
    act(() => result.current.filters.onSelectClusterOption("cluster-1"));
    await waitFor(() => {
      expect(result.current.reportDisplay?.scope).toBe("cluster");
    });

    const clusterFetchCount =
      mockAssessmentsStore.getVcenterClusterAsInventoryV2.mock.calls.length;

    act(() => result.current.filters.onSelectClusterOption("cluster-1"));

    expect(result.current.reportDisplay?.inventory).toBe(clusterInventory);
    expect(result.current.isDisplayLoading).toBe(false);
    expect(
      mockAssessmentsStore.getVcenterClusterAsInventoryV2,
    ).toHaveBeenCalledTimes(clusterFetchCount);
  });

  it("does not show vCenter totals when a cluster request fails", async () => {
    mockAssessmentDetails.current = new Map([
      ["assessment-1", makeAssessmentV2({ id: "assessment-1" })],
    ]);
    mockAssessmentsStore.getVcenter.mockResolvedValue({
      data: makeInventoryV2({ id: "vc-1" }),
      clusters: [{ id: "cluster-1" }],
    });
    mockAssessmentsStore.getVcenterClusterAsInventoryV2.mockRejectedValue(
      new Error("Cluster unavailable"),
    );

    const { result } = renderHook(() => useReportPageViewModel2());
    act(() => result.current.filters.onSelectVCenterOption("vc-1"));
    await waitFor(() => {
      expect(result.current.filters.clusterOptions).toHaveLength(2);
    });
    act(() => result.current.filters.onSelectClusterOption("cluster-1"));

    await waitFor(() => {
      expect(result.current.error?.message).toBe("Cluster unavailable");
    });
    expect(result.current.reportDisplay).toBeUndefined();
    expect(result.current.isDisplayLoading).toBe(false);
  });

  it("starts from the next assessment inventory when the route ID changes", async () => {
    const first = makeAssessmentV2({ id: "assessment-1" });
    const second = makeAssessmentV2({
      id: "assessment-2",
      data: makeInventoryV2({ id: "vc-2" }),
      vcenters: [
        { id: "vc-1", clusterCount: 1 },
        { id: "vc-2", clusterCount: 1 },
      ],
    });
    mockAssessmentDetails.current = new Map([
      ["assessment-1", first],
      ["assessment-2", second],
    ]);
    mockAssessmentsStore.getVcenter.mockResolvedValue({
      data: makeInventoryV2({ id: "vc-1" }),
      clusters: [],
    });

    const { result, rerender } = renderHook(() => useReportPageViewModel2());
    act(() => result.current.filters.onSelectVCenterOption("vc-1"));
    await waitFor(() => {
      expect(result.current.reportDisplay?.scope).toBe("vcenter");
    });

    mockRouteId.current = "assessment-2";
    rerender();

    expect(result.current.reportDisplay?.scope).toBe("assessment");
    expect(result.current.reportDisplay?.inventory).toBe(second.data);
    expect(result.current.filters.selectedVCenterOption.id).toBe("all");

    mockRouteId.current = "assessment-1";
    rerender();
    expect(result.current.reportDisplay?.inventory).toBe(first.data);
    expect(result.current.filters.selectedVCenterOption.id).toBe("all");
  });

  it("includes cluster sizing recommendations in pdfExtraPages after calculation", async () => {
    const clusterInventory = makeInventoryV2({ id: "cluster-1" });
    mockAssessmentDetails.current = new Map([
      ["assessment-1", makeAssessmentV2({ id: "assessment-1" })],
    ]);
    mockAssessmentsStore.getVcenter.mockResolvedValue({
      data: makeInventoryV2({ id: "vc-1" }),
      clusters: [{ id: "cluster-1" }],
    });
    mockAssessmentsStore.getVcenterClusterAsInventoryV2.mockResolvedValue(
      clusterInventory,
    );

    const { result } = renderHook(() => useReportPageViewModel2());
    act(() => result.current.filters.onSelectVCenterOption("vc-1"));
    await waitFor(() => {
      expect(result.current.filters.clusterOptions).toHaveLength(2);
    });
    act(() => result.current.filters.onSelectClusterOption("cluster-1"));
    await waitFor(() => {
      expect(result.current.reportDisplay?.scope).toBe("cluster");
    });

    expect(result.current.pdfExtraPages).toEqual([]);

    act(() => {
      result.current.onSizingCalculated(
        createSizingPdfData("cluster-1", "cluster-1"),
      );
    });

    expect(result.current.pdfExtraPages).toHaveLength(1);
    expect(result.current.pdfExtraPages[0].title).toContain("cluster-1");
  });

  it("includes aggregate sizing in pdfExtraPages at vCenter scope", async () => {
    mockAssessmentDetails.current = new Map([
      ["assessment-1", makeAssessmentV2({ id: "assessment-1" })],
    ]);
    mockAssessmentsStore.getVcenter.mockResolvedValue({
      data: makeInventoryV2({ id: "vc-1" }),
      clusters: [{ id: "cluster-1" }],
    });

    const { result } = renderHook(() => useReportPageViewModel2());
    act(() => result.current.filters.onSelectVCenterOption("vc-1"));
    await waitFor(() => {
      expect(result.current.reportDisplay?.scope).toBe("vcenter");
    });

    act(() => {
      result.current.onSizingCalculated({
        ...createSizingPdfData("all", "All vSphere clusters"),
        exportScope: {
          reportScope: "vcenter",
          groupId: "all",
          vcenterId: "vc-1",
        },
      });
    });

    expect(result.current.pdfExtraPages).toHaveLength(1);
    expect(result.current.pdfExtraPages[0].title).toContain(
      "All vSphere clusters",
    );
  });
});
