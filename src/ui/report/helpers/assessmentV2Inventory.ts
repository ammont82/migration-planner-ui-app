import type {
  AssessmentSubsetInventory,
  AssessmentVCenterV2,
  Infra,
  InventoryData,
  VMs,
} from "@openshift-migration-advisor/planner-sdk";

import {
  type ReportInventorySource,
  reportInventorySourceFromV2,
} from "./groupInventoryFilter";

/** Build report-scoped inventory from GET .../vcenters/{vid}. */
export const vcenterV2ToReportSource = (
  vcenter: AssessmentVCenterV2,
  clusters: Record<string, InventoryData> = {},
): ReportInventorySource => {
  const { id, data, vcenterVersion } = vcenter.data;
  return {
    vcenterId: id,
    vcenterVersion,
    vcenter: {
      id,
      infra: data.infra,
      vms: data.vms,
    },
    infra: data.infra,
    vms: data.vms,
    clusters,
  };
};

/** Cluster ids returned by v2 vCenter inventory (for dropdown options). */
export const clusterIdsFromVcenterV2 = (
  vcenter: AssessmentVCenterV2,
): string[] => vcenter.clusters.map((cluster) => cluster.id);

/**
 * When the API returns deprecated `infra.vmsPerCluster`, it is parallel to the
 * vCenter `clusters[]` id list from GET .../vcenters/{vid}.
 */
export const clusterVmCountsFromVcenterInfra = (
  clusterIds: string[],
  infra?: Infra,
): Record<string, InventoryData> => {
  const vmsPerCluster = infra?.vmsPerCluster;
  if (!vmsPerCluster || vmsPerCluster.length !== clusterIds.length) {
    return {};
  }
  return Object.fromEntries(
    clusterIds.map((clusterId, index) => [
      clusterId,
      { vms: { total: vmsPerCluster[index] } as VMs } as InventoryData,
    ]),
  );
};

const subsetMatchesVcenter = (
  entry: AssessmentSubsetInventory,
  vcenterId: string,
): boolean =>
  entry.vcenterId === vcenterId ||
  entry.inventory.id === vcenterId ||
  entry.id === vcenterId;

/** Discovery VM groups carry a display name and a group id distinct from the vCenter id. */
const isDiscoveryVmGroupSubset = (entry: AssessmentSubsetInventory): boolean =>
  Boolean(entry.name?.trim()) && entry.id !== entry.vcenterId;

export const resolveGroupsInventoryForVcenter = (
  groupsInventories: AssessmentSubsetInventory[],
  vcenterId: string | undefined,
  selectedGroupId = "all",
): ReportInventorySource | undefined => {
  if (!vcenterId) {
    return undefined;
  }

  if (selectedGroupId !== "all") {
    const subset = groupsInventories.find(
      (entry) => entry.id === selectedGroupId,
    );
    return subset?.inventory
      ? reportInventorySourceFromV2(subset.inventory)
      : undefined;
  }

  const matchingSubsets = groupsInventories.filter((entry) =>
    subsetMatchesVcenter(entry, vcenterId),
  );
  if (matchingSubsets.length === 0) {
    return undefined;
  }
  if (matchingSubsets.length === 1) {
    const only = matchingSubsets[0];
    if (isDiscoveryVmGroupSubset(only)) {
      return undefined;
    }
    return reportInventorySourceFromV2(only.inventory);
  }

  const fullVcenterRow = matchingSubsets.find(
    (entry) => entry.id === vcenterId || entry.id === entry.vcenterId,
  );
  return fullVcenterRow?.inventory
    ? reportInventorySourceFromV2(fullVcenterRow.inventory)
    : undefined;
};

/** Cluster inventory map used to sort cluster filter options (VM count desc). */
export const buildClusterInventoryMapForOptions = ({
  clusterIds,
  loaded = {},
  vcenterInventory,
  subsetInventory,
  assessmentInventory,
  infra,
}: {
  clusterIds: string[];
  loaded?: Record<string, InventoryData>;
  vcenterInventory?: ReportInventorySource;
  subsetInventory?: ReportInventorySource;
  assessmentInventory?: ReportInventorySource;
  infra?: Infra;
}): Record<string, InventoryData> => {
  const fromInfra = clusterVmCountsFromVcenterInfra(clusterIds, infra);
  const map = buildClustersMapForOptions(clusterIds, {
    ...fromInfra,
    ...loaded,
  });
  for (const clusterId of clusterIds) {
    if (!clusterInventoryHasPayload(map[clusterId])) {
      const embedded =
        resolveEmbeddedClusterInventory(subsetInventory, clusterId) ??
        resolveEmbeddedClusterInventory(vcenterInventory, clusterId) ??
        resolveEmbeddedClusterInventory(assessmentInventory, clusterId);
      if (embedded) {
        map[clusterId] = embedded;
      }
    }
  }
  return map;
};

/** Merge cluster id list with loaded cluster payloads for cluster view model. */
export const buildClustersMapForOptions = (
  clusterIds: string[],
  loaded: Record<string, InventoryData>,
): Record<string, InventoryData> => {
  const map: Record<string, InventoryData> = { ...loaded };
  for (const clusterId of clusterIds) {
    if (!map[clusterId]) {
      map[clusterId] = {} as InventoryData;
    }
  }
  return map;
};

/**
 * Cluster map for report/export: API-loaded payloads plus embedded snapshot
 * clusters so aggregate views can detect exportable inventory before a cluster
 * is selected in the dropdown.
 */
export const buildClustersMapWithEmbeddedFallback = (
  clusterIds: string[],
  loaded: Record<string, InventoryData>,
  scopedSubsetInventory?: ReportInventorySource,
  aggregateFallback?: ReportInventorySource,
): Record<string, InventoryData> => {
  const map = buildClustersMapForOptions(clusterIds, loaded);
  for (const clusterId of clusterIds) {
    if (!clusterInventoryHasPayload(map[clusterId])) {
      const embedded =
        resolveEmbeddedClusterInventory(scopedSubsetInventory, clusterId) ??
        resolveEmbeddedClusterInventory(aggregateFallback, clusterId);
      if (embedded) {
        map[clusterId] = embedded;
      }
    }
  }
  return map;
};

/** Cluster ids from embedded assessment / subset snapshot inventory. */
export const clusterIdsFromReportInventory = (
  inventory: ReportInventorySource | undefined,
): string[] => {
  const clusters = inventory?.clusters;
  if (!clusters) {
    return [];
  }
  return Object.keys(clusters);
};

export const mergeClusterIds = (...idLists: string[][]): string[] => {
  const seen = new Set<string>();
  const merged: string[] = [];
  for (const ids of idLists) {
    for (const clusterId of ids) {
      if (!seen.has(clusterId)) {
        seen.add(clusterId);
        merged.push(clusterId);
      }
    }
  }
  return merged;
};

const clusterInventoryHasPayload = (data: InventoryData): boolean =>
  Boolean(data.infra || data.vms);

/** Snapshot cluster payload used when v2 per-cluster GET is unavailable. */
export const resolveEmbeddedClusterInventory = (
  inventory: ReportInventorySource | undefined,
  clusterId: string,
): InventoryData | undefined => {
  const cluster = inventory?.clusters?.[clusterId];
  if (!cluster || !clusterInventoryHasPayload(cluster)) {
    return undefined;
  }
  return cluster;
};
