import type { InventoryV2 } from "@openshift-migration-advisor/planner-sdk";

import type { WorkloadFormValues } from "../views/cluster-sizer/types";

/**
 * VM totals from a report-scoped inventory snapshot for standalone sizing.
 * Returns undefined when totals are missing or zero.
 */
export const sizingWorkloadFromInventory = (
  inventory: InventoryV2 | undefined,
): WorkloadFormValues | undefined => {
  const vms = inventory?.data.vms;
  if (!vms) {
    return undefined;
  }
  const totalVMs = vms.total ?? 0;
  const totalCPU = vms.cpuCores?.total ?? 0;
  const totalMemory = vms.ramGB?.total ?? 0;
  if (totalVMs === 0 || totalCPU === 0 || totalMemory === 0) {
    return undefined;
  }
  return { totalVMs, totalCPU, totalMemory };
};
