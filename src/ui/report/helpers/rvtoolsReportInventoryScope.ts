import type {
  AssessmentSubsetInventory,
  SubResource,
} from "@openshift-migration-advisor/planner-sdk";

import { subsetInventoriesFromVcenters } from "../../../models/assessmentV2Adapters";
import { ALL_VMS_GROUP_ID } from "./groupViewModel";
import { resolveSubsetVcenterApiId } from "./resolveSubsetVcenterApiId";

/**
 * Rows that drive the RVTools vCenter filter. Prefers snapshot `groupsInventories`
 * (legacy/agent); otherwise builds scope rows from GET v2 `vcenters[]`.
 */
export const rvtoolsVcenterScopeInventories = (
  sourceType: string | undefined,
  subsetInventories: AssessmentSubsetInventory[] | null | undefined,
  vcenters?: SubResource[],
): AssessmentSubsetInventory[] => {
  if (sourceType !== "rvtools") {
    return [];
  }
  const fromSnapshot = subsetInventories ?? [];
  if (fromSnapshot.length > 0) {
    return fromSnapshot;
  }
  if (!vcenters?.length) {
    return [];
  }
  return subsetInventoriesFromVcenters(vcenters);
};

/** @deprecated Use {@link rvtoolsVcenterScopeInventories} */
export const rvtoolsSubsetInventoriesFromSnapshot = (
  sourceType: string | undefined,
  subsetInventories: AssessmentSubsetInventory[] | null | undefined,
): AssessmentSubsetInventory[] =>
  rvtoolsVcenterScopeInventories(sourceType, subsetInventories);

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
