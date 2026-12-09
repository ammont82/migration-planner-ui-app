import type {
  AssessmentSubsetInventory,
  Infra,
  InventoryData,
  InventoryV2,
  VMs,
} from "@openshift-migration-advisor/planner-sdk";

import { ALL_VMS_GROUP_ID } from "./groupViewModel";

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
};

/** Read the SDK inventory fields used by report views and exports. */
export const reportInventorySourceFromV2 = (
  inventory: InventoryV2,
): ReportInventorySource => {
  const embedded = inventory.data as InventoryDataWithClusters;
  return {
    vcenterId: inventory.id,
    vcenterVersion: inventory.vcenterVersion,
    vcenter: {
      id: inventory.id,
      infra: inventory.data.infra,
      vms: inventory.data.vms,
    },
    infra: inventory.data.infra,
    vms: inventory.data.vms,
    clusters: embedded.clusters,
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
