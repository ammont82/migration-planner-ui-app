import type {
  AssessmentVCenterV2,
  ClusterSummary,
  InventoryData,
} from "@openshift-migration-advisor/planner-sdk";

const isClusterSummary = (entry: { id: string }): entry is ClusterSummary =>
  "vmCount" in entry && typeof entry.vmCount === "number";

/** Cluster summaries from GET .../vcenters/{vid} (full rows, not id-only refs). */
export const clusterSummariesFromVcenter = (
  vcenter: AssessmentVCenterV2 | undefined,
): ClusterSummary[] => (vcenter?.clusters ?? []).filter(isClusterSummary);

/** Map vCenter cluster summaries to inventory payloads for the cluster details table. */
export const clusterInventoryMapFromSummaries = (
  summaries: ClusterSummary[],
): Record<string, InventoryData> =>
  Object.fromEntries(
    summaries.map((summary) => [
      summary.id,
      clusterSummaryToInventoryData(summary),
    ]),
  );

export const clusterSummaryToInventoryData = (
  summary: ClusterSummary,
): InventoryData =>
  ({
    infra: {
      totalHosts: summary.hostCount,
      hosts:
        summary.vmotion !== undefined && summary.hostCount > 0
          ? [{ vmotionSupported: summary.vmotion }]
          : undefined,
      datastores:
        summary.vsan === true
          ? [{ type: "vsan" }]
          : summary.vsan === false
            ? [{ type: "vmfs" }]
            : [],
      networks: [],
      cpuOverCommitment: summary.cpuOverCommitment,
    },
    vms: { total: summary.vmCount },
    vcenter: { id: summary.vcenterId },
    clusterFeatures:
      summary.drs !== undefined ? { drsEnabled: summary.drs } : undefined,
  }) as unknown as InventoryData;
