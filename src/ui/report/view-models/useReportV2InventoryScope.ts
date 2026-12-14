import type {
  AssessmentVCenterV2,
  InventoryData,
} from "@openshift-migration-advisor/planner-sdk";
import { useEffect, useMemo, useState } from "react";

import type { IAssessmentsStore } from "../../../data/stores/interfaces/IAssessmentsStore";
import { parseApiError } from "../../../lib/common/ErrorParser";
import {
  buildClustersMapForOptions,
  clusterIdsFromReportInventory,
  clusterIdsFromVcenterV2,
  mergeClusterIds,
  vcenterV2ToReportSource,
} from "../helpers/assessmentV2Inventory";
import {
  ALL_CLUSTERS_ID,
  resolveSelectedClusterId,
} from "../helpers/clusterViewModel";
import type { ReportInventorySource } from "../helpers/groupInventoryFilter";

export const useReportV2InventoryScope = ({
  enabled,
  assessmentId,
  userSelectedClusterId,
  scopedVcenterApiId,
  scopedSubsetInventory,
  allVcentersAggregateInventory,
  assessmentsStore,
}: {
  enabled: boolean;
  assessmentId?: string;
  userSelectedClusterId: string | null;
  /** When set, load cluster inventory from the v2 vCenter APIs. */
  scopedVcenterApiId: string | undefined;
  /** Per–vCenter subset row from the assessment (cluster id hints from infra hosts only). */
  scopedSubsetInventory?: ReportInventorySource;
  /** Assessment-wide totals when no vCenter is scoped (All vCenters). */
  allVcentersAggregateInventory: ReportInventorySource | undefined;
  assessmentsStore: IAssessmentsStore;
}): {
  activeInventory: ReportInventorySource | undefined;
  /** Cluster placeholders for the dropdown before per-cluster payloads load. */
  clustersForOptions: Record<string, InventoryData> | undefined;
  inventoryLoading: boolean;
  vcenterLoadError: Error | undefined;
  clusterLoadError: Error | undefined;
} => {
  const [vcenterResponse, setVcenterResponse] = useState<
    AssessmentVCenterV2 | undefined
  >();
  const [loadedVcenterId, setLoadedVcenterId] = useState<string | undefined>();
  const [loadedClusters, setLoadedClusters] = useState<
    Record<string, InventoryData>
  >({});
  const [clustersVcenterId, setClustersVcenterId] = useState<
    string | undefined
  >();
  const [vcenterLoadError, setVcenterLoadError] = useState<Error | undefined>();
  const [clusterLoadError, setClusterLoadError] = useState<Error | undefined>();

  const selectedVcenterId = useMemo(() => {
    if (!enabled) {
      return undefined;
    }
    return scopedVcenterApiId;
  }, [enabled, scopedVcenterApiId]);

  useEffect(() => {
    if (!enabled || !assessmentId || !selectedVcenterId) {
      return;
    }

    let cancelled = false;

    void assessmentsStore
      .getVcenter(assessmentId, selectedVcenterId)
      .then((response) => {
        if (!cancelled) {
          setVcenterResponse(response);
          setLoadedVcenterId(selectedVcenterId);
          setLoadedClusters({});
          setClustersVcenterId(selectedVcenterId);
          setVcenterLoadError(undefined);
          setClusterLoadError(undefined);
        }
      })
      .catch(async (err) => {
        if (!cancelled) {
          setVcenterLoadError(
            await parseApiError(err, "Failed to load vCenter inventory"),
          );
          setVcenterResponse(undefined);
          setLoadedVcenterId(selectedVcenterId);
          setLoadedClusters({});
          setClustersVcenterId(selectedVcenterId);
          setClusterLoadError(undefined);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [assessmentsStore, assessmentId, enabled, selectedVcenterId]);

  const vcenterMatchesSelection =
    Boolean(selectedVcenterId) && loadedVcenterId === selectedVcenterId;

  const clusterIdsForScope = useMemo((): string[] => {
    if (!vcenterResponse || !vcenterMatchesSelection) {
      return [];
    }
    return mergeClusterIds(
      clusterIdsFromVcenterV2(vcenterResponse),
      clusterIdsFromReportInventory(scopedSubsetInventory),
    );
  }, [scopedSubsetInventory, vcenterMatchesSelection, vcenterResponse]);

  const clustersForSelection = useMemo(() => {
    if (!vcenterResponse || !vcenterMatchesSelection) {
      return undefined;
    }
    return buildClustersMapForOptions(clusterIdsForScope, loadedClusters);
  }, [
    clusterIdsForScope,
    loadedClusters,
    vcenterMatchesSelection,
    vcenterResponse,
  ]);

  const selectedClusterId = useMemo(
    () => resolveSelectedClusterId(userSelectedClusterId, clustersForSelection),
    [clustersForSelection, userSelectedClusterId],
  );

  const clustersMatchSelection =
    vcenterMatchesSelection && clustersVcenterId === selectedVcenterId;

  const vcenterApiId = vcenterResponse?.data?.id ?? selectedVcenterId;

  const applyLoadedCluster = (
    clusterId: string,
    clusterData: InventoryData,
    cancelled: boolean,
  ): void => {
    if (cancelled) {
      return;
    }
    setLoadedClusters((previous) => ({
      ...previous,
      [clusterId]: clusterData,
    }));
    setClusterLoadError(undefined);
  };

  useEffect(() => {
    if (
      !enabled ||
      !assessmentId ||
      !vcenterMatchesSelection ||
      selectedClusterId === ALL_CLUSTERS_ID
    ) {
      return;
    }

    const existing = loadedClusters[selectedClusterId];
    if (existing && Boolean(existing.infra || existing.vms)) {
      return;
    }

    if (!vcenterApiId) {
      return;
    }

    let cancelled = false;

    const tryFetchCluster = (vid: string): Promise<InventoryData> =>
      assessmentsStore.getVcenterCluster(assessmentId, vid, selectedClusterId);

    const vidsToTry = [
      ...new Set(
        [vcenterApiId, selectedVcenterId].filter((vid): vid is string =>
          Boolean(vid),
        ),
      ),
    ];

    const loadCluster = async (): Promise<void> => {
      let lastError: unknown;
      for (const vid of vidsToTry) {
        try {
          const clusterData = await tryFetchCluster(vid);
          applyLoadedCluster(selectedClusterId, clusterData, cancelled);
          return;
        } catch (err) {
          lastError = err;
        }
      }

      if (!cancelled) {
        setClusterLoadError(
          await parseApiError(lastError, "Failed to load cluster inventory"),
        );
      }
    };

    void loadCluster();

    return () => {
      cancelled = true;
    };
  }, [
    assessmentsStore,
    assessmentId,
    enabled,
    loadedClusters,
    selectedClusterId,
    selectedVcenterId,
    vcenterApiId,
    vcenterMatchesSelection,
  ]);

  const selectedClusterHasPayload = Boolean(
    loadedClusters[selectedClusterId] &&
    Boolean(
      loadedClusters[selectedClusterId].infra ||
      loadedClusters[selectedClusterId].vms,
    ),
  );

  const vcenterInventoryLoading = Boolean(
    selectedVcenterId && loadedVcenterId !== selectedVcenterId,
  );

  const clusterInventoryLoading = Boolean(
    selectedVcenterId &&
    vcenterMatchesSelection &&
    clustersMatchSelection &&
    selectedClusterId !== ALL_CLUSTERS_ID &&
    !selectedClusterHasPayload,
  );

  const inventoryLoading = vcenterInventoryLoading || clusterInventoryLoading;

  const activeInventory = useMemo((): ReportInventorySource | undefined => {
    if (!enabled) {
      return undefined;
    }
    if (!scopedVcenterApiId) {
      return allVcentersAggregateInventory;
    }
    if (!vcenterResponse || !vcenterMatchesSelection) {
      return undefined;
    }
    const loaded = clustersMatchSelection ? loadedClusters : {};
    const clustersForInventory = buildClustersMapForOptions(
      clusterIdsForScope,
      loaded,
    );
    return vcenterV2ToReportSource(vcenterResponse, clustersForInventory);
  }, [
    allVcentersAggregateInventory,
    clusterIdsForScope,
    clustersMatchSelection,
    enabled,
    loadedClusters,
    scopedVcenterApiId,
    vcenterMatchesSelection,
    vcenterResponse,
  ]);

  const resolvedClusterLoadError =
    selectedClusterId === ALL_CLUSTERS_ID ? undefined : clusterLoadError;

  return {
    activeInventory,
    clustersForOptions: clustersForSelection,
    inventoryLoading,
    vcenterLoadError,
    clusterLoadError: resolvedClusterLoadError,
  };
};
