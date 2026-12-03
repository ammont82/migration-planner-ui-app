import type {
  AssessmentSubsetInventory,
  Infra,
  Inventory,
  InventoryData,
  VMs,
} from "@openshift-migration-advisor/planner-sdk";

import { toReportInventorySource } from "../../../models/assessmentV2Adapters";
import type { SnapshotLike } from "../../../services/html-export/types";
import { ALL_VMS_GROUP_ID } from "./groupViewModel";

export type ReportInventorySource = {
  infra?: Infra;
  vms?: VMs;
  vcenter?: { infra?: Infra; vms?: VMs; id?: string };
  clusters?: { [key: string]: InventoryData };
  vcenterId?: string;
  vcenterVersion?: string;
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
  fullInventory: Inventory | ReportInventorySource | undefined,
): ReportInventorySource | undefined => {
  if (selectedGroupId !== ALL_VMS_GROUP_ID) {
    const subset = subsetInventories.find(
      (entry) => entry.id === selectedGroupId,
    );
    if (subset?.inventory) {
      return toReportInventorySource(
        subset.inventory as Parameters<typeof toReportInventorySource>[0],
      );
    }
  }
  return fullInventory;
};

export const extractScopedInventoryData = (
  activeInventory: ReportInventorySource | undefined,
  latestSnapshot: SnapshotLike,
): {
  infra: Infra | undefined;
  vms: VMs | undefined;
  clusters: { [key: string]: InventoryData } | undefined;
  vcenterId: string | undefined;
  vcenterVersion: string | undefined;
} => ({
  infra: (activeInventory?.infra ||
    activeInventory?.vcenter?.infra ||
    latestSnapshot.infra ||
    latestSnapshot.inventory?.infra ||
    latestSnapshot.inventory?.vcenter?.infra) as Infra | undefined,
  vms: (activeInventory?.vms ||
    activeInventory?.vcenter?.vms ||
    latestSnapshot.vms ||
    latestSnapshot.inventory?.vms ||
    latestSnapshot.inventory?.vcenter?.vms) as VMs | undefined,
  clusters: activeInventory?.clusters,
  vcenterId:
    activeInventory?.vcenterId ||
    activeInventory?.vcenter?.id ||
    latestSnapshot.vcenterId ||
    latestSnapshot.inventory?.vcenterId ||
    latestSnapshot.inventory?.vcenter?.id,
  vcenterVersion:
    activeInventory?.vcenterVersion || latestSnapshot.inventory?.vcenterVersion,
});
