import type {
  Infra,
  InventoryData,
} from "@openshift-migration-advisor/planner-sdk";

import type { ReportInventorySource } from "./groupInventoryFilter";

export type ReportScopeCounts = {
  vmCount: number;
  vcenterCount: number;
  clusterCount: number;
};

const uniqueHostClusterCount = (infra?: Infra): number => {
  const hosts = infra?.hosts;
  if (!hosts?.length) {
    return 0;
  }
  const names = new Set<string>();
  for (const host of hosts) {
    const clusterName = host.cluster?.trim();
    if (clusterName) {
      names.add(clusterName);
    }
  }
  return names.size;
};

/** vCenter-level cluster total when per-cluster inventory maps are absent (common on discovery payloads). */
export const clusterCountFromInfra = (infra?: Infra): number => {
  const perDatacenter = infra?.clustersPerDatacenter;
  if (Array.isArray(perDatacenter) && perDatacenter.length > 0) {
    const fromDatacenters = perDatacenter.reduce(
      (total, count) => total + Math.max(0, count ?? 0),
      0,
    );
    if (fromDatacenters > 0) {
      return fromDatacenters;
    }
  }

  if (typeof infra?.totalClusters === "number" && infra.totalClusters > 0) {
    return infra.totalClusters;
  }

  const fromVmsPerCluster = infra?.vmsPerCluster?.length ?? 0;
  if (fromVmsPerCluster > 0) {
    return fromVmsPerCluster;
  }

  const fromHostsPerCluster = infra?.hostsPerCluster?.length ?? 0;
  if (fromHostsPerCluster > 0) {
    return fromHostsPerCluster;
  }

  return uniqueHostClusterCount(infra);
};

export const clusterPlaceholdersFromInfraHosts = (
  infra?: Infra,
): Record<string, InventoryData> => {
  const hosts = infra?.hosts;
  if (!hosts?.length) {
    return {};
  }
  const map: Record<string, InventoryData> = {};
  for (const host of hosts) {
    const clusterName = host.cluster?.trim();
    if (clusterName && !map[clusterName]) {
      map[clusterName] = {} as InventoryData;
    }
  }
  return map;
};

/** True when the payload includes fields used to name or total clusters (not VM-only aggregates). */
export const hasResolvableClusterMetadata = (
  inventory?: ReportInventorySource,
): boolean => {
  if (inventory?.clusters && Object.keys(inventory.clusters).length > 0) {
    return true;
  }
  const infra = inventory?.infra ?? inventory?.vcenter?.infra;
  return clusterCountFromInfra(infra) > 0;
};

export const resolveClusterCountFromInventory = (
  inventory?: ReportInventorySource,
): number => {
  const clusterMapCount = inventory?.clusters
    ? Object.keys(inventory.clusters).length
    : 0;
  if (clusterMapCount > 0) {
    return clusterMapCount;
  }
  const infra = inventory?.infra ?? inventory?.vcenter?.infra;
  const fromInfra = clusterCountFromInfra(infra);
  if (fromInfra > 0) {
    return fromInfra;
  }
  return Object.keys(clusterPlaceholdersFromInfraHosts(infra)).length;
};

const pluralize = (count: number, singular: string, plural: string): string =>
  count === 1 ? singular : plural;

export const formatReportScopeCounts = (
  counts: ReportScopeCounts,
  options?: { includeClusterCount?: boolean },
): string => {
  const includeClusterCount = options?.includeClusterCount ?? true;
  const parts = [
    `${counts.vmCount} VMs`,
    `${counts.vcenterCount} ${pluralize(counts.vcenterCount, "vCenter", "vCenters")}`,
  ];
  if (includeClusterCount) {
    parts.push(
      `${counts.clusterCount} ${pluralize(counts.clusterCount, "cluster", "clusters")}`,
    );
  }
  return parts.join(" - ");
};

export const buildViewingScopeCounts = ({
  vmTotal,
  showVcenterFilter,
  selectedVcenterScopeId,
  allVmsGroupId,
  totalVcenterCount,
  selectedClusterId,
  allClustersId,
  clustersInScope,
}: {
  vmTotal: number;
  showVcenterFilter: boolean;
  selectedVcenterScopeId: string;
  allVmsGroupId: string;
  totalVcenterCount: number;
  selectedClusterId: string;
  allClustersId: string;
  clustersInScope?: { [key: string]: unknown };
}): ReportScopeCounts => {
  const clusterKeys = clustersInScope ? Object.keys(clustersInScope) : [];
  const vcenterCount =
    showVcenterFilter && selectedVcenterScopeId === allVmsGroupId
      ? Math.max(totalVcenterCount, 1)
      : 1;
  const clusterCount =
    selectedClusterId !== allClustersId ? 1 : clusterKeys.length;

  return {
    vmCount: vmTotal,
    vcenterCount,
    clusterCount,
  };
};

export const buildInventoryScopeCounts = ({
  vmTotal,
  vcenterCount,
  clusterCount,
}: {
  vmTotal?: number;
  vcenterCount: number;
  clusterCount: number;
}): ReportScopeCounts | undefined => {
  if (clusterCount <= 0 && (vmTotal == null || vmTotal <= 0)) {
    return undefined;
  }
  return {
    vmCount: vmTotal ?? 0,
    vcenterCount: Math.max(vcenterCount, 1),
    clusterCount,
  };
};
