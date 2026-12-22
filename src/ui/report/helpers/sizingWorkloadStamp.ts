import type { InventoryV2 } from "@openshift-migration-advisor/planner-sdk";

export const sizingWorkloadStamp = (
  inventory: InventoryV2 | undefined,
): string | undefined => {
  const vms = inventory?.data.vms;
  if (!vms) {
    return undefined;
  }
  return [vms.total ?? 0, vms.cpuCores?.total ?? 0, vms.ramGB?.total ?? 0].join(
    ":",
  );
};
