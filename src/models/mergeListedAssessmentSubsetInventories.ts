import {
  type AssessmentModel,
  mergeListedAssessmentWithDetail,
} from "./AssessmentModel";

/**
 * LIST responses omit inventory detail that GET includes. When background
 * polling refreshes the list, preserve detail already fetched by ID.
 */
export const mergeListedAssessmentPreservingSubsetInventories = (
  incoming: AssessmentModel,
  existing: AssessmentModel,
): AssessmentModel => mergeListedAssessmentWithDetail(incoming, existing);
