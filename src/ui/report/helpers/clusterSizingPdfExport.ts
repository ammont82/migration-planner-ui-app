import type { PdfTextPage } from "@openshift-migration-advisor/shared-components";

import {
  formatNumber,
  formatRatio,
  getCpuOvercommitLabel,
  getMemoryOvercommitLabel,
} from "../view-models/ClusterSizingHelpers";
import {
  type ClusterRequirementsResponse,
  isControlPlaneOnlyClusterMode,
  type SizingFormValues,
} from "../views/cluster-sizer/types";
import {
  getOptimizationStatusMessage,
  hasUtilizationComparison,
} from "../views/cluster-sizer/UtilizationSizing";
import { ALL_CLUSTERS_ID } from "./clusterViewModel";

/** Report filter context when an aggregate sizing result was calculated. */
export interface SizingPdfExportScope {
  reportScope: "assessment" | "group" | "vcenter" | "cluster";
  groupId: string;
  vcenterId: string;
}

/** Sizing result cached for inclusion in the PDF export. */
export interface SizingPdfData {
  result: ClusterRequirementsResponse;
  formValues: SizingFormValues;
  clusterName: string;
  clusterId: string;
  exportScope?: SizingPdfExportScope;
  /** VM totals used for standalone sizing; used to drop stale cluster results. */
  workloadStamp?: string;
}

export const sizingPdfExportScopesMatch = (
  saved: SizingPdfExportScope,
  current: SizingPdfExportScope,
): boolean =>
  saved.reportScope === current.reportScope &&
  saved.groupId === current.groupId &&
  saved.vcenterId === current.vcenterId;

export const sizingPdfStorageKey = (
  clusterId: string,
  exportScope?: SizingPdfExportScope,
): string => {
  if (clusterId !== ALL_CLUSTERS_ID) {
    return clusterId;
  }
  if (!exportScope) {
    return ALL_CLUSTERS_ID;
  }
  return `${ALL_CLUSTERS_ID}:${exportScope.reportScope}:${exportScope.groupId}:${exportScope.vcenterId}`;
};

const aggregateEntryMatchesExportScope = (
  entry: SizingPdfData,
  currentExportScope: SizingPdfExportScope | undefined,
): boolean => {
  if (entry.clusterId !== ALL_CLUSTERS_ID) {
    return false;
  }
  if (!entry.exportScope) {
    return currentExportScope === undefined;
  }
  if (!currentExportScope) {
    return false;
  }
  return sizingPdfExportScopesMatch(entry.exportScope, currentExportScope);
};

/**
 * Build the "Cluster sizing recommendations" PDF page for one calculated
 * cluster. Mirrors the fields shown in `SizingResult` so the exported PDF
 * matches what the user sees on screen (including the utilization-optimized
 * sizing when available).
 *
 * @see OMA-2414 - PDF export was dropping this section entirely after the
 * report moved to the shared chart-export component, because the chart
 * registry only captures registered chart/card elements, not the sizing
 * wizard's result panel.
 */
export const buildClusterSizingPdfPage = (data: SizingPdfData): PdfTextPage => {
  const { result, formValues, clusterName } = data;
  const isSNO = isControlPlaneOnlyClusterMode(formValues.clusterMode);
  const isOptimized = hasUtilizationComparison(result);
  const displaySizing =
    isOptimized && result.optimizedSizing
      ? result.optimizedSizing
      : result.clusterSizing;
  const hasControlPlane = displaySizing.controlPlaneNodes > 0;

  const cpuOverCommitRatio =
    result.resourceConsumption.overCommitRatio?.cpu ?? 0;
  const memoryOverCommitRatio =
    result.resourceConsumption.overCommitRatio?.memory ?? 0;
  const cpuLimits = result.resourceConsumption.limits?.cpu ?? 0;
  const memoryLimits = result.resourceConsumption.limits?.memory ?? 0;

  const items: PdfTextPage["items"] = [
    { label: "Cluster name", value: clusterName },
    { label: "Target platform", value: "Bare metal" },
  ];

  if (isSNO) {
    items.push(
      {
        label: "Total nodes",
        value: String(displaySizing.totalNodes),
      },
      {
        label: "Node size",
        value: `${formValues.controlPlaneCpu} CPU, ${formValues.controlPlaneMemoryGb} GB memory`,
      },
      {
        label: "VMs to migrate",
        value: formatNumber(result.inventoryTotals.totalVMs),
      },
      {
        label: "VM resources (request)",
        value: `${formatNumber(result.inventoryTotals.totalCPU)} CPU, ${formatNumber(result.inventoryTotals.totalMemory)} GB memory`,
      },
    );
  } else {
    items.push(
      {
        label: "Total nodes",
        value: `${displaySizing.totalNodes} (${displaySizing.workerNodes} workers + ${displaySizing.controlPlaneNodes} control plane)`,
      },
      {
        label: "Failover capacity",
        value: `${displaySizing.failoverNodes} failover nodes`,
      },
    );

    if (hasControlPlane) {
      items.push(
        {
          label: "Worker node size",
          value: `${formValues.customCpu} CPU, ${formValues.customMemoryGb} GB memory`,
        },
        {
          label: "Control plane node size",
          value: `${formValues.controlPlaneCpu} CPU, ${formValues.controlPlaneMemoryGb} GB memory`,
        },
      );
    } else {
      items.push({
        label: "Node size",
        value: `${formValues.customCpu} CPU, ${formValues.customMemoryGb} GB memory`,
      });
    }

    items.push(
      {
        label: "Overcommitment",
        value: `CPU ${getCpuOvercommitLabel(formValues.cpuOvercommitRatio)}, Memory ${getMemoryOvercommitLabel(formValues.memoryOvercommitRatio)}`,
      },
      {
        label: "VMs to migrate",
        value: formatNumber(result.inventoryTotals.totalVMs),
      },
      {
        label: "CPU over-commit ratio",
        value: formatRatio(cpuOverCommitRatio),
      },
      {
        label: "Memory over-commit ratio",
        value: formatRatio(memoryOverCommitRatio),
      },
      {
        label: "VM resources (request)",
        value: `${formatNumber(result.inventoryTotals.totalCPU)} CPU, ${formatNumber(result.inventoryTotals.totalMemory)} GB memory`,
      },
      {
        label: "With over-commit (limits)",
        value: `${formatNumber(cpuLimits)} CPU, ${formatNumber(memoryLimits)} GB memory`,
      },
      {
        label: "Physical capacity",
        value: `${formatNumber(displaySizing.totalCPU)} CPU, ${formatNumber(displaySizing.totalMemory)} GB memory`,
      },
    );
  }

  if (isOptimized) {
    items.push({
      label: "Sizing basis",
      value: "Based on actual utilization (right-sized)",
    });
  } else {
    const optimizationNote = getOptimizationStatusMessage(result);
    if (optimizationNote) {
      items.push({ label: "Note", value: optimizationNote });
    }
  }

  return {
    title: `Cluster sizing recommendations — ${clusterName}`,
    items,
    footer:
      "Note: Resource requirements are estimates based on current workloads. Please verify this architecture with your SME team to ensure optimal performance.",
  };
};

/** Scope cached sizing results to the active report filter (single vs all clusters). */
export const buildClusterSizingPdfPages = (
  savedSizingDataMap: Record<string, SizingPdfData>,
  isAllClustersView: boolean,
  scopedClusterIds: Set<string>,
  selectedClusterId: string,
  currentExportScope?: SizingPdfExportScope,
  currentClusterWorkloadStamp?: string,
): PdfTextPage[] => {
  const sizingEntries = isAllClustersView
    ? Object.values(savedSizingDataMap).filter((entry) => {
        if (entry.clusterId === ALL_CLUSTERS_ID) {
          return aggregateEntryMatchesExportScope(entry, currentExportScope);
        }
        return scopedClusterIds.has(entry.clusterId);
      })
    : (() => {
        const entry = savedSizingDataMap[selectedClusterId];
        if (!entry) {
          return [];
        }
        if (
          currentClusterWorkloadStamp &&
          entry.workloadStamp &&
          entry.workloadStamp !== currentClusterWorkloadStamp
        ) {
          return [];
        }
        return [entry];
      })();

  return sizingEntries.map(buildClusterSizingPdfPage);
};
