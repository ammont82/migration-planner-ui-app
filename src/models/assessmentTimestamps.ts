import type {
  AssessmentV2,
  AssessmentV2Summary,
  InventoryV2,
} from "@openshift-migration-advisor/planner-sdk";

const timestampToMs = (value: unknown): number | undefined => {
  if (value == null || value === "") {
    return undefined;
  }
  const ms = new Date(value as string | number | Date).getTime();
  return Number.isNaN(ms) ? undefined : ms;
};

/** Normalized source collection time for inventory payloads (list stubs may omit it). */
export const getInventoryCollectionTime = (
  inventory: InventoryV2 | undefined,
): Date | undefined => {
  const ms = timestampToMs(inventory?.collectionTime);
  return ms === undefined ? undefined : new Date(ms);
};

const collectionTimeFromAssessment = (
  assessment: AssessmentV2 | undefined,
): number | undefined => timestampToMs(assessment?.data?.collectionTime);

/**
 * When vCenter inventory was collected at the source (agent / RVTools metadata).
 * Absent on list responses until the API includes collection metadata.
 */
export const getAssessmentDataCollectedMs = (
  assessment: AssessmentV2 | undefined,
): number | undefined => {
  const fromAssessment = collectionTimeFromAssessment(assessment);
  if (fromAssessment !== undefined) {
    return fromAssessment;
  }

  const subsets = assessment?.groupsInventories;
  if (!Array.isArray(subsets) || subsets.length === 0) {
    return undefined;
  }

  let newestSubsetMs: number | undefined;
  for (const subset of subsets) {
    const ms = timestampToMs(subset.inventory.collectionTime);
    if (ms === undefined) {
      continue;
    }
    if (newestSubsetMs === undefined || ms > newestSubsetMs) {
      newestSubsetMs = ms;
    }
  }
  return newestSubsetMs;
};

/** When the assessment was first created / imported into Migration Advisor. */
export const getAssessmentImportedMs = (
  assessment: AssessmentV2Summary,
): number | undefined => timestampToMs(assessment.createdAt);
