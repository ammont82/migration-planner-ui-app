import type {
  AssessmentSubsetInventory,
  Infra,
  InventoryData,
  InventoryV2,
  VMs,
} from "@openshift-migration-advisor/planner-sdk";

import { ALL_VMS_GROUP_ID } from "./groupViewModel";
import { clusterPlaceholdersFromInfraHosts } from "./reportScopeSummary";

export type ReportInventorySource = {
  infra?: Infra;
  vms?: VMs;
  vcenter?: { infra?: Infra; vms?: VMs; id?: string };
  clusters?: { [key: string]: InventoryData };
  vcenterId?: string;
  vcenterVersion?: string;
};

type InventoryDataWithClusters = InventoryData & {
  clusters?: Record<string, InventoryData>;
  vcenter?: { id?: string; infra?: Infra; vms?: VMs };
};

/** Read the SDK inventory fields used by report views and exports. */
export const reportInventorySourceFromV2 = (
  inventory: InventoryV2,
): ReportInventorySource => {
  const embedded = inventory.data as InventoryDataWithClusters;
  const infra = embedded.infra ?? embedded.vcenter?.infra;
  const vms = embedded.vms ?? embedded.vcenter?.vms;
  const embeddedClusters = embedded.clusters;
  const clusters =
    embeddedClusters && Object.keys(embeddedClusters).length > 0
      ? embeddedClusters
      : clusterPlaceholdersFromInfraHosts(infra);
  const vcenterId = inventory.id ?? embedded.vcenter?.id;
  return {
    vcenterId,
    vcenterVersion: inventory.vcenterVersion,
    vcenter: {
      id: vcenterId,
      infra,
      vms,
    },
    infra,
    vms,
    clusters: Object.keys(clusters).length > 0 ? clusters : embeddedClusters,
  };
};

export const resolveEffectiveGroupId = (
  userSelectedGroupId: string | null,
  subsetInventories: AssessmentSubsetInventory[],
): string => {
  if (userSelectedGroupId !== null) {
    const isValidSelection =
      userSelectedGroupId === ALL_VMS_GROUP_ID ||
      subsetInventories.some((subset) => subset.id === userSelectedGroupId);
    if (isValidSelection) {
      return userSelectedGroupId;
    }
  }
  return ALL_VMS_GROUP_ID;
};

export const resolveActiveInventory = (
  selectedGroupId: string,
  subsetInventories: AssessmentSubsetInventory[],
  fullInventory: ReportInventorySource | undefined,
): ReportInventorySource | undefined => {
  if (selectedGroupId !== ALL_VMS_GROUP_ID) {
    const subset = subsetInventories.find(
      (entry) => entry.id === selectedGroupId,
    );
    if (subset?.inventory) {
      return reportInventorySourceFromV2(subset.inventory);
    }
  }
  return fullInventory;
};
