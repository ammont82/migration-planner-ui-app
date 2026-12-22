import { useInjection } from "@openshift-migration-advisor/ioc";
import type {
  AssessmentGroup,
  AssessmentV2,
  AssessmentVCenterV2,
  InventoryData,
  InventoryV2,
} from "@openshift-migration-advisor/planner-sdk";
import type { PdfTextPage } from "@openshift-migration-advisor/shared-components";
import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
} from "react";
import { useParams, useSearchParams } from "react-router-dom";
import { useAsyncFn } from "react-use";

import { Symbols } from "../../../config/Dependencies";
import type { IAssessmentsStore } from "../../../data/stores/interfaces/IAssessmentsStore";
import { parseApiError } from "../../../lib/common/ErrorParser";
import {
  buildClusterInventoryMapForOptions,
  clusterIdsFromVcenterV2,
  mergeClusterIds,
  resolveGroupsInventoryForVcenter,
} from "../helpers/assessmentV2Inventory";
import {
  buildClusterSizingPdfPages,
  type SizingPdfData,
  type SizingPdfExportScope,
  sizingPdfStorageKey,
} from "../helpers/clusterSizingPdfExport";
import {
  clusterInventoryMapFromSummaries,
  clusterSummariesFromVcenter,
} from "../helpers/clusterSummaryInventory";
import {
  buildClusterViewModel,
  getClusterOptions,
} from "../helpers/clusterViewModel";
import { getMissingMetrics } from "../helpers/GetMissingMetrics";
import { reportInventorySourceFromV2 } from "../helpers/groupInventoryFilter";
import { buildReportRecommendationToolOptions } from "../helpers/reportRecommendationToolOptions";
import type { ReportScopeCounts } from "../helpers/reportScopeSummary";
import { sizingWorkloadStamp } from "../helpers/sizingWorkloadStamp";
import {
  type ReportContentTab,
  reportTabFromSearch,
} from "../views/migration-recommendations/types";
import type { UseClusterSizingWizardOptions } from "./RecommendationToolOptions";

export type Option = { id: string; label: string };

export interface ReportDisplay {
  inventory: InventoryV2;
  scope: "assessment" | "group" | "vcenter" | "cluster";
  vcenterId?: string;
  vcenterVersion?: string;
}

interface LoadedVCenter {
  assessmentId: string;
  vcenterId: string;
  response: AssessmentVCenterV2;
}

interface LoadedGroup {
  assessmentId: string;
  groupId: string;
  response: AssessmentGroup;
}

interface LoadedCluster {
  assessmentId: string;
  vcenterId: string;
  clusterId: string;
  inventory: InventoryV2;
}

interface FilterSelection {
  assessmentId: string | undefined;
  groupId: string;
  vcenterId: string;
  clusterId: string;
}

export interface ReportInventoryDetailsView {
  clusters?: Record<string, InventoryData>;
  isAggregateView: boolean;
  clusterFound: boolean;
}

export interface ReportPageViewModel2 {
  isInitialLoading: boolean;
  isDisplayLoading: boolean;
  assessment: AssessmentV2 | undefined;
  activeReportTab: string;
  setActiveReportTab: (newTab: ReportContentTab) => void;
  reportCounts: ReportScopeCounts;
  reportDisplay: ReportDisplay | undefined;
  inventoryDetails: ReportInventoryDetailsView | undefined;
  error?: Error;
  title: string;
  missingMetrics: string[];
  filters: {
    isGroupSelectVisible: boolean;
    isVCenterSelectVisible: boolean;
    isClusterSelectVisible: boolean;
    isClusterSelectDisable: boolean;
    selectedGroupOption: Option;
    groupOptions: Option[];
    onSelectGroupOption: (selectedGroupId: string) => void;
    selectedVCenterOption: Option;
    vCenterOptions: Option[];
    onSelectVCenterOption: (selectedVCenterId: string) => void;
    selectedClusterOption: Option;
    clusterOptions: Option[];
    onSelectClusterOption: (selectedClusterId: string) => void;
    filteredReportCounts: ReportScopeCounts;
  };
  pdfExtraPages: PdfTextPage[];
  recommendationToolOptions: UseClusterSizingWizardOptions | undefined;
  sizingPdfExportScope: SizingPdfExportScope | undefined;
  onSizingCalculated: (data: SizingPdfData) => void;
  invalidateSavedSizing: () => void;
}

const DEFAULT_GROUP_OPTION: Option = { id: "all", label: "All groups" };
const DEFAULT_VCENTER_OPTION: Option = { id: "all", label: "All vCenters" };
const DEFAULT_CLUSTER_OPTION: Option = {
  id: "all",
  label: "All vSphere clusters",
};
const EMPTY_VCENTERS: AssessmentV2["vcenters"] = [];
const EMPTY_GROUPS: NonNullable<AssessmentV2["groups"]> = [];
const EMPTY_CLUSTERS: AssessmentVCenterV2["clusters"] = [];

const defaultSelection = (
  assessmentId: string | undefined,
): FilterSelection => ({
  assessmentId,
  groupId: "all",
  vcenterId: "all",
  clusterId: "all",
});

export const useReportPageViewModel2 = (): ReportPageViewModel2 => {
  const { id } = useParams<{ id: string }>();

  // INVENTORIES
  const [loadedVCenter, setLoadedVCenter] = useState<LoadedVCenter>();
  const [loadedGroup, setLoadedGroup] = useState<LoadedGroup>();
  const [loadedCluster, setLoadedCluster] = useState<LoadedCluster>();
  const [error, setError] = useState<Error>();
  const [savedSizingDataMap, setSavedSizingDataMap] = useState<
    Record<string, SizingPdfData>
  >({});

  const invalidateSavedSizing = useCallback((): void => {
    setSavedSizingDataMap({});
  }, []);

  const onSizingCalculated = useCallback((data: SizingPdfData): void => {
    const storageKey = sizingPdfStorageKey(data.clusterId, data.exportScope);
    setSavedSizingDataMap((prev) => ({ ...prev, [storageKey]: data }));
  }, []);

  // TABS
  const [searchParams, setSearchParams] = useSearchParams();
  const activeReportTab = reportTabFromSearch(searchParams.get("tab"));
  const setActiveReportTab = useCallback(
    (tab: ReportContentTab) => {
      setSearchParams((current) => {
        const next = new URLSearchParams(current);
        if (tab === "report") {
          next.delete("tab");
        } else {
          next.set("tab", tab);
        }
        return next;
      });
    },
    [setSearchParams],
  );

  // FILTERS
  const [selection, setSelection] = useState<FilterSelection>(() =>
    defaultSelection(id),
  );
  if (selection.assessmentId !== id) {
    setSelection(defaultSelection(id));
    setError(undefined);
    setSavedSizingDataMap({});
  }
  const activeSelection =
    selection.assessmentId === id ? selection : defaultSelection(id);
  const assessmentsStore = useInjection<IAssessmentsStore>(
    Symbols.AssessmentsStore,
  );

  const assessments = useSyncExternalStore(
    assessmentsStore.subscribe.bind(assessmentsStore),
    assessmentsStore.getDetailsSnapshot.bind(assessmentsStore),
  );

  const assessment = useMemo(
    () => (id ? assessments.get(id) : undefined),
    [assessments, id],
  );
  const assessmentId = assessment?.id;

  const [fetchAssessmentState, doFetchAssessment] = useAsyncFn(async () => {
    if (id) {
      return await assessmentsStore.get(id);
    }
  }, [assessmentsStore, id]);

  useEffect(() => {
    void doFetchAssessment();
  }, [doFetchAssessment]);

  const groupSummaries = assessment?.groups ?? EMPTY_GROUPS;
  const groupOptions = useMemo(
    () => [
      DEFAULT_GROUP_OPTION,
      ...groupSummaries.map((group) => ({
        id: group.id,
        label: `Group ${group.id}`,
      })),
    ],
    [groupSummaries],
  );

  const selectedGroupOption =
    groupOptions.find((option) => option.id === activeSelection.groupId) ??
    DEFAULT_GROUP_OPTION;

  const selectedGroupId =
    selectedGroupOption.id === "all" ? undefined : selectedGroupOption.id;

  const activeGroup =
    loadedGroup &&
    loadedGroup.assessmentId === assessmentId &&
    loadedGroup.groupId === selectedGroupId
      ? loadedGroup.response
      : undefined;

  const onSelectGroupOption = useCallback(
    (selectedGroupId: string) => {
      const option =
        groupOptions.find(
          (groupOption) => groupOption.id === selectedGroupId,
        ) ?? DEFAULT_GROUP_OPTION;

      if (activeSelection.groupId === option.id) {
        return;
      }

      setSelection({
        assessmentId: id,
        groupId: option.id,
        vcenterId: "all",
        clusterId: "all",
      });
      setLoadedVCenter(undefined);
      setLoadedGroup(undefined);
      setLoadedCluster(undefined);
      setError(undefined);
    },
    [activeSelection.groupId, groupOptions, id],
  );

  useEffect(() => {
    if (!assessmentId || !selectedGroupId) {
      return;
    }
    let cancelled = false;

    void assessmentsStore
      .getSubsetGroupInventory(assessmentId, selectedGroupId)
      .then((groupInventory) => {
        if (cancelled) {
          return;
        }
        setLoadedGroup({
          assessmentId,
          groupId: selectedGroupId,
          response: groupInventory,
        });
        setError(undefined);
      })
      .catch(async (cause) => {
        const parsedError = await parseApiError(
          cause,
          "Failed to load group inventory",
        );
        if (!cancelled) {
          setError(parsedError);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [assessmentId, assessmentsStore, selectedGroupId]);

  const vcenters = assessment?.vcenters ?? EMPTY_VCENTERS;
  const vCenterOptions = useMemo(
    () => [
      DEFAULT_VCENTER_OPTION,
      ...vcenters.map((vcenter) => ({ id: vcenter.id, label: vcenter.id })),
    ],
    [vcenters],
  );

  const selectedVCenterOption =
    vCenterOptions.find((option) => option.id === activeSelection.vcenterId) ??
    DEFAULT_VCENTER_OPTION;

  const selectedVCenter =
    selectedVCenterOption.id === "all"
      ? undefined
      : vcenters.find((vcenter) => vcenter.id === selectedVCenterOption.id);

  const selectedVCenterId = selectedVCenter?.id;

  const onSelectVCenterOption = useCallback(
    (selectedVCenterId: string) => {
      const option =
        vCenterOptions.find(
          (vCenterOption) => vCenterOption.id === selectedVCenterId,
        ) ?? DEFAULT_VCENTER_OPTION;

      if (activeSelection.vcenterId === option.id) {
        return;
      }

      setSelection({
        assessmentId: id,
        groupId: "all",
        vcenterId: option.id,
        clusterId: "all",
      });
      setLoadedVCenter(undefined);
      setLoadedCluster(undefined);
      setError(undefined);
    },
    [activeSelection.vcenterId, id, vCenterOptions],
  );

  useEffect(() => {
    if (!assessmentId || !selectedVCenterId) {
      return;
    }
    let cancelled = false;

    void assessmentsStore
      .getVcenter(assessmentId, selectedVCenterId)
      .then((vCenterAssessment) => {
        if (cancelled) {
          return;
        }

        setLoadedVCenter({
          assessmentId,
          vcenterId: selectedVCenterId,
          response: vCenterAssessment,
        });
        setError(undefined);
      })
      .catch(async (cause) => {
        const parsedError = await parseApiError(
          cause,
          "Failed to load vCenter inventory",
        );
        if (!cancelled) {
          setError(parsedError);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [assessmentId, assessmentsStore, selectedVCenterId]);

  const activeVCenter =
    loadedVCenter &&
    loadedVCenter.assessmentId === assessmentId &&
    loadedVCenter.vcenterId === selectedVCenterId
      ? loadedVCenter.response
      : undefined;
  const clusterApiVCenterId = activeVCenter?.data.id;
  const clusters = activeVCenter?.clusters ?? EMPTY_CLUSTERS;

  const selectedGroupInventory = useMemo(
    () =>
      activeGroup ? reportInventorySourceFromV2(activeGroup.data) : undefined,
    [activeGroup],
  );

  const scopedSubsetInventory = useMemo(
    () =>
      resolveGroupsInventoryForVcenter(
        [],
        selectedVCenterId,
        activeSelection.groupId,
        selectedGroupInventory,
      ),
    [activeSelection.groupId, selectedGroupInventory, selectedVCenterId],
  );

  const clusterInventoryFromVcenterSummaries = useMemo(
    () =>
      clusterInventoryMapFromSummaries(
        clusterSummariesFromVcenter(activeVCenter),
      ),
    [activeVCenter],
  );

  const clusterOptions = useMemo(() => {
    if (!activeVCenter) {
      return [DEFAULT_CLUSTER_OPTION];
    }
    const clusterIds = mergeClusterIds(clusterIdsFromVcenterV2(activeVCenter));
    const vcenterInventory = reportInventorySourceFromV2(activeVCenter.data);
    const assessmentInventory = assessment?.data
      ? reportInventorySourceFromV2(assessment.data)
      : undefined;
    const clustersForOptions = buildClusterInventoryMapForOptions({
      clusterIds,
      loaded: clusterInventoryFromVcenterSummaries,
      vcenterInventory,
      subsetInventory: scopedSubsetInventory,
      assessmentInventory,
      infra: activeVCenter.data.data.infra,
    });
    return getClusterOptions(clustersForOptions);
  }, [
    activeVCenter,
    assessment,
    clusterInventoryFromVcenterSummaries,
    scopedSubsetInventory,
  ]);

  const selectedClusterOption =
    clusterOptions.find((option) => option.id === activeSelection.clusterId) ??
    DEFAULT_CLUSTER_OPTION;

  const selectedCluster =
    selectedClusterOption.id === "all"
      ? undefined
      : clusters.find((cluster) => cluster.id === selectedClusterOption.id);

  const selectedClusterId = selectedCluster?.id;

  const onSelectClusterOption = useCallback(
    (selectedClusterId: string) => {
      const option =
        clusterOptions.find(
          (clusterOption) => clusterOption.id === selectedClusterId,
        ) ?? DEFAULT_CLUSTER_OPTION;

      if (activeSelection.clusterId === option.id) {
        return;
      }

      setSelection((current) => ({
        ...(current.assessmentId === id ? current : defaultSelection(id)),
        clusterId: option.id,
      }));
      setLoadedCluster(undefined);
      setError(undefined);
    },
    [activeSelection.clusterId, clusterOptions, id],
  );

  useEffect(() => {
    if (!assessmentId || !selectedVCenterId || !selectedClusterId) {
      return;
    }
    let cancelled = false;

    const vcenterIds = [
      ...new Set(
        [clusterApiVCenterId, selectedVCenterId].filter(
          (vcenterId): vcenterId is string => Boolean(vcenterId),
        ),
      ),
    ];

    const loadCluster = async (): Promise<void> => {
      let lastError: unknown;
      for (const vcenterId of vcenterIds) {
        if (cancelled) return;
        try {
          const inventory =
            await assessmentsStore.getVcenterClusterAsInventoryV2(
              assessmentId,
              vcenterId,
              selectedClusterId,
            );
          if (!cancelled) {
            setLoadedCluster({
              assessmentId,
              vcenterId: selectedVCenterId,
              clusterId: selectedClusterId,
              inventory,
            });
            setError(undefined);
          }
          return;
        } catch (cause) {
          lastError = cause;
        }
      }

      const parsedError = await parseApiError(
        lastError,
        "Failed to load cluster inventory",
      );
      if (!cancelled) {
        setError(parsedError);
      }
    };

    void loadCluster();

    return () => {
      cancelled = true;
    };
  }, [
    assessmentId,
    assessmentsStore,
    clusterApiVCenterId,
    selectedClusterId,
    selectedVCenterId,
  ]);

  const isGroupSelectVisible = groupSummaries.length > 0;
  const isVCenterSelectVisible =
    vcenters.length > 0 && selectedGroupOption.id === "all";
  const isClusterSelectVisible = selectedGroupOption.id === "all";
  const isClusterSelectDisable =
    clusters.length === 0 || selectedVCenterId === undefined;

  const mainInventory = assessment?.data;
  const activeCluster =
    loadedCluster &&
    loadedCluster.assessmentId === assessmentId &&
    loadedCluster.vcenterId === selectedVCenterId &&
    loadedCluster.clusterId === selectedClusterId
      ? loadedCluster.inventory
      : undefined;

  const reportDisplay = useMemo((): ReportDisplay | undefined => {
    if (!mainInventory) {
      return undefined;
    }
    if (selectedGroupId) {
      if (!activeGroup) {
        return undefined;
      }
      const groupInventory = activeGroup.data;
      return {
        inventory: groupInventory,
        scope: "group",
        vcenterId: groupInventory.id,
        vcenterVersion:
          groupInventory.vcenterVersion ?? mainInventory.vcenterVersion,
      };
    }
    if (selectedClusterId) {
      if (!activeCluster || !activeVCenter) {
        return undefined;
      }
      return {
        inventory: activeCluster,
        scope: "cluster",
        vcenterId: activeVCenter.data.id || selectedVCenterId,
        vcenterVersion: activeVCenter.data.vcenterVersion,
      };
    }
    if (selectedVCenterId) {
      if (!activeVCenter) {
        return undefined;
      }
      return {
        inventory: activeVCenter.data,
        scope: "vcenter",
        vcenterId: activeVCenter.data.id || selectedVCenterId,
        vcenterVersion: activeVCenter.data.vcenterVersion,
      };
    }
    return {
      inventory: mainInventory,
      scope: "assessment",
      vcenterId: mainInventory.id,
      vcenterVersion: mainInventory.vcenterVersion,
    };
  }, [
    activeCluster,
    activeGroup,
    activeVCenter,
    mainInventory,
    selectedClusterId,
    selectedGroupId,
    selectedVCenterId,
  ]);

  const isDisplayLoading = Boolean(
    !error &&
    ((selectedGroupId && !activeGroup) ||
      (selectedVCenterId && !activeVCenter) ||
      (selectedClusterId && !activeCluster)),
  );

  const reportCounts = {
    vmCount: mainInventory?.data.vms?.total ?? 0,
    vcenterCount: assessment?.vcenters?.length ?? 0,
    clusterCount: assessment?.totalClusters ?? 0,
  };

  let filteredClusterCount = assessment?.totalClusters ?? 0;
  if (activeGroup) {
    const clustersPerDatacenter =
      activeGroup.data.data.infra.clustersPerDatacenter;
    if (clustersPerDatacenter) {
      filteredClusterCount = clustersPerDatacenter.reduce(
        (total: number, count: number) => total + count,
        0,
      );
    }
  }
  if (selectedVCenter) filteredClusterCount = clusters.length;
  if (selectedCluster) filteredClusterCount = 1;

  const filteredReportCounts = {
    vmCount: reportDisplay?.inventory.data.vms.total ?? 0,
    vcenterCount: activeGroup || selectedVCenter ? 1 : vcenters.length,
    clusterCount: filteredClusterCount,
  };

  const title = useMemo(() => {
    if (!assessment) {
      return "vCenter report";
    }
    const assessmentName = `${assessment.name || `Assessment ${assessment.id}`}`;

    if (selectedGroupId) {
      return `${assessmentName} - vCenter report - Group ${selectedGroupId}`;
    }
    return `${assessmentName} - vCenter report`;
  }, [assessment, selectedGroupId]);

  const missingMetrics = useMemo(
    () => (reportDisplay ? getMissingMetrics(reportDisplay.inventory) : []),
    [reportDisplay],
  );

  const sizingPdfExportScope = useMemo((): SizingPdfExportScope | undefined => {
    if (!reportDisplay || reportDisplay.scope === "cluster") {
      return undefined;
    }
    return {
      reportScope: reportDisplay.scope,
      groupId: activeSelection.groupId,
      vcenterId: activeSelection.vcenterId,
    };
  }, [activeSelection.groupId, activeSelection.vcenterId, reportDisplay]);

  const recommendationToolOptions = useMemo(
    () =>
      buildReportRecommendationToolOptions(
        assessment?.sourceType,
        reportDisplay,
      ),
    [assessment?.sourceType, reportDisplay],
  );

  const clusterWorkloadStamp = useMemo(
    () =>
      reportDisplay?.scope === "cluster"
        ? sizingWorkloadStamp(reportDisplay.inventory)
        : undefined,
    [reportDisplay],
  );

  const inventoryDetails = useMemo(():
    ReportInventoryDetailsView | undefined => {
    if (!reportDisplay) {
      return undefined;
    }

    const { inventory, scope } = reportDisplay;
    let clustersMap: Record<string, InventoryData> | undefined;

    if (scope === "cluster") {
      clustersMap = { [inventory.id]: inventory.data };
    } else if (scope === "vcenter" && activeVCenter) {
      clustersMap = clusterInventoryFromVcenterSummaries;
    } else {
      clustersMap = reportInventorySourceFromV2(inventory).clusters;
    }

    const clusterView = buildClusterViewModel({
      infra: inventory.data.infra,
      vms: inventory.data.vms,
      clusters: clustersMap,
      selectedClusterId:
        scope === "cluster" ? inventory.id : activeSelection.clusterId,
    });

    return {
      clusters: clusterView.viewClusters,
      isAggregateView: clusterView.isAggregateView,
      clusterFound: clusterView.clusterFound,
    };
  }, [
    activeSelection.clusterId,
    activeVCenter,
    clusterInventoryFromVcenterSummaries,
    reportDisplay,
  ]);

  const pdfExtraPages = useMemo((): PdfTextPage[] => {
    const scopedClusterIds = new Set(
      clusterOptions
        .filter((option) => option.id !== DEFAULT_CLUSTER_OPTION.id)
        .map((option) => option.id),
    );
    const isAllClustersView =
      reportDisplay?.scope !== "cluster" ||
      activeSelection.clusterId === DEFAULT_CLUSTER_OPTION.id;
    const selectedClusterKey =
      reportDisplay?.scope === "cluster"
        ? reportDisplay.inventory.id
        : activeSelection.clusterId;
    return buildClusterSizingPdfPages(
      savedSizingDataMap,
      isAllClustersView,
      scopedClusterIds,
      selectedClusterKey,
      sizingPdfExportScope,
      clusterWorkloadStamp,
    );
  }, [
    activeSelection.clusterId,
    clusterOptions,
    clusterWorkloadStamp,
    reportDisplay,
    savedSizingDataMap,
    sizingPdfExportScope,
  ]);

  return {
    isInitialLoading: fetchAssessmentState.loading,
    isDisplayLoading,
    title,
    assessment,
    activeReportTab,
    setActiveReportTab,
    reportCounts,
    reportDisplay,
    inventoryDetails,
    error,
    missingMetrics,
    filters: {
      filteredReportCounts,
      isGroupSelectVisible,
      isVCenterSelectVisible,
      isClusterSelectVisible,
      isClusterSelectDisable,
      selectedGroupOption,
      groupOptions,
      onSelectGroupOption,
      selectedVCenterOption,
      vCenterOptions,
      onSelectVCenterOption,
      selectedClusterOption,
      clusterOptions,
      onSelectClusterOption,
    },
    pdfExtraPages,
    recommendationToolOptions,
    sizingPdfExportScope,
    onSizingCalculated,
    invalidateSavedSizing,
  };
};
