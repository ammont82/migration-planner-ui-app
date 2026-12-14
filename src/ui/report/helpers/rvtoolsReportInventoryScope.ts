import type {
  AssessmentSubsetInventory,
  InventoryData,
  InventoryV2,
  SubResource,
} from "@openshift-migration-advisor/planner-sdk";

import { ALL_VMS_GROUP_ID } from "./groupViewModel";
import { resolveSubsetVcenterApiId } from "./resolveSubsetVcenterApiId";

const subsetScopesFromVcenters = (
  vcenters: SubResource[],
  createdAt = new Date(),
): AssessmentSubsetInventory[] =>
  vcenters.map(({ id }) => {
    const inventory: InventoryV2 = {
      id,
      data: {
        infra: { totalHosts: 0, networks: [], datastores: [] },
        vms: { total: 0 },
      } as unknown as InventoryData,
    };
    return {
      id,
      name: "",
      vcenterId: id,
      vmsCount: 0,
      createdAt,
      inventory,
    };
  });

/**
 * Rows for the RVTools vCenter filter. Uses SDK `groupsInventories` when present;
 * otherwise it scopes directly from GET v2 `vcenters[]`.
 */
export const rvtoolsVcenterScopeInventories = (
  sourceType: string | undefined,
  subsetInventories: AssessmentSubsetInventory[] | null | undefined,
  vcenters?: SubResource[],
): AssessmentSubsetInventory[] => {
  if (sourceType !== "rvtools") {
    return [];
  }
  const groups = subsetInventories ?? [];
  if (groups.length > 0) {
    return groups;
  }
  if (!vcenters?.length) {
    return [];
  }
  return subsetScopesFromVcenters(vcenters);
};

/**
 * Which subset row drives v2 vCenter inventory. A single vCenter auto-scopes;
 * multiple vCenters require an explicit pick (otherwise aggregate / no clusters).
 */
export const resolveRvtoolsEffectiveVcenterSubsetId = (
  subsets: AssessmentSubsetInventory[],
  userSelectedSubsetId: string | null,
): string => {
  if (subsets.length === 0) {
    return ALL_VMS_GROUP_ID;
  }
  if (subsets.length === 1) {
    return subsets[0].id;
  }
  if (userSelectedSubsetId === ALL_VMS_GROUP_ID) {
    return ALL_VMS_GROUP_ID;
  }
  if (userSelectedSubsetId !== null) {
    const isValid = subsets.some(
      (subset) => subset.id === userSelectedSubsetId,
    );
    if (isValid) {
      return userSelectedSubsetId;
    }
  }
  return ALL_VMS_GROUP_ID;
};

/** v2 API path parameter `vid` for the active RVTools vCenter scope. */
export const resolveRvtoolsScopedVcenterApiId = (
  subsets: AssessmentSubsetInventory[],
  effectiveSubsetId: string,
): string | undefined => {
  if (effectiveSubsetId === ALL_VMS_GROUP_ID) {
    return undefined;
  }
  return resolveSubsetVcenterApiId(subsets, effectiveSubsetId);
};
