import type { VCenterSummary } from "@openshift-migration-advisor/planner-sdk";

import { ALL_VMS_GROUP_ID } from "./groupViewModel";
import {
  type ReportGroupScopeRow,
  reportGroupScopeRowsFromVcenters,
} from "./reportGroupScope";
import { resolveSubsetVcenterApiId } from "./resolveSubsetVcenterApiId";

/**
 * Rows for the RVTools vCenter filter, synthesized from v2 `vcenters[]` summaries.
 */
export const rvtoolsVcenterScopeInventories = (
  sourceType: string | undefined,
  assessmentVcenters?: VCenterSummary[],
): ReportGroupScopeRow[] => {
  if (sourceType !== "rvtools") {
    return [];
  }
  if (!assessmentVcenters?.length) {
    return [];
  }
  return reportGroupScopeRowsFromVcenters(assessmentVcenters);
};

/**
 * Which subset row drives v2 vCenter inventory. A single vCenter auto-scopes;
 * multiple vCenters require an explicit pick (otherwise aggregate / no clusters).
 */
export const resolveRvtoolsEffectiveVcenterSubsetId = (
  subsets: ReportGroupScopeRow[],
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
  subsets: ReportGroupScopeRow[],
  effectiveSubsetId: string,
): string | undefined => {
  if (effectiveSubsetId === ALL_VMS_GROUP_ID) {
    return undefined;
  }
  return resolveSubsetVcenterApiId(subsets, effectiveSubsetId);
};
