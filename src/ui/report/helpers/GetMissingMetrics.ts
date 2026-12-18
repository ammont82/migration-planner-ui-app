import type { InventoryV2 } from "@openshift-migration-advisor/planner-sdk";

export const getMissingMetrics = (inventory: InventoryV2): string[] => {
  const activeVms = inventory.data.vms;
  const activeInfra = inventory.data.infra;
  if (!activeVms || activeVms.total === 0) return [];

  const missing: string[] = [];

  const isEmpty = (obj: Record<string, unknown> | undefined | null): boolean =>
    !obj || Object.keys(obj).length === 0;

  const isCpuMissing =
    !activeVms.cpuCores ||
    activeVms.cpuCores.total === 0 ||
    isEmpty(activeVms.distributionByCpuTier);
  if (isCpuMissing) missing.push("CPU");

  const isMemoryMissing =
    !activeVms.ramGB ||
    activeVms.ramGB.total === 0 ||
    isEmpty(activeVms.distributionByMemoryTier);
  if (isMemoryMissing) missing.push("Memory");

  if (isEmpty(activeVms.osInfo) && isEmpty(activeVms.os))
    missing.push("Operating systems");
  if (isEmpty(activeVms.diskSizeTier)) missing.push("Disk size tiers");
  if (isEmpty(activeVms.diskTypes)) missing.push("Disk types");
  if (!activeInfra?.hosts || activeInfra.hosts.length === 0)
    missing.push("Hosts");
  if (!activeInfra?.networks || activeInfra.networks.length === 0)
    missing.push("Networks");
  if (
    isEmpty(activeVms.distributionByNicCount) &&
    (!activeVms.nicCount || !activeVms.nicCount.total)
  )
    missing.push("NIC count");

  return missing;
};
