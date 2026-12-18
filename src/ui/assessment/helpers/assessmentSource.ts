/** Inventory came from an uploaded RVTools spreadsheet. */
export const ASSESSMENT_SOURCE_UPLOADED_FILE = "Uploaded file";

/** Inventory came from a connected Discovery OVA appliance. */
export const ASSESSMENT_SOURCE_CONNECTED_APPLIANCE =
  "Connected discovery appliance";

/** Inventory was manually uploaded to a discovery appliance. */
export const ASSESSMENT_SOURCE_MANUALLY_UPLOADED = "Manually uploaded";

export const ASSESSMENT_SOURCE_FILTER_UPLOADED_FILE = "uploaded-file" as const;
export const ASSESSMENT_SOURCE_FILTER_CONNECTED_APPLIANCE =
  "connected-appliance" as const;
export const ASSESSMENT_SOURCE_FILTER_MANUALLY_UPLOADED =
  "manually-uploaded" as const;

export type AssessmentSourceFilterKey =
  | typeof ASSESSMENT_SOURCE_FILTER_UPLOADED_FILE
  | typeof ASSESSMENT_SOURCE_FILTER_CONNECTED_APPLIANCE
  | typeof ASSESSMENT_SOURCE_FILTER_MANUALLY_UPLOADED;

/** Checkbox filter options for the assessments Source column. */
export const ASSESSMENT_SOURCE_FILTER_OPTIONS: {
  key: AssessmentSourceFilterKey;
  label: string;
}[] = [
  {
    key: ASSESSMENT_SOURCE_FILTER_UPLOADED_FILE,
    label: ASSESSMENT_SOURCE_UPLOADED_FILE,
  },
  {
    key: ASSESSMENT_SOURCE_FILTER_MANUALLY_UPLOADED,
    label: ASSESSMENT_SOURCE_MANUALLY_UPLOADED,
  },
  {
    key: ASSESSMENT_SOURCE_FILTER_CONNECTED_APPLIANCE,
    label: ASSESSMENT_SOURCE_CONNECTED_APPLIANCE,
  },
];

/**
 * User-visible Source column label for an assessment.
 *
 * - `rvtools` → Uploaded file
 * - `inventory` → Manually uploaded
 * - `source` → Connected discovery appliance
 */
export const getAssessmentSourceLabel = (sourceType: string): string => {
  const normalized = sourceType.toLowerCase();
  switch (normalized) {
    case "rvtools":
      return ASSESSMENT_SOURCE_UPLOADED_FILE;
    case "inventory":
      return ASSESSMENT_SOURCE_MANUALLY_UPLOADED;
    case "source":
      return ASSESSMENT_SOURCE_CONNECTED_APPLIANCE;
    default:
      return ASSESSMENT_SOURCE_CONNECTED_APPLIANCE;
  }
};

/** True for RVTools assessments only (not manual discovery uploads). */
export const isUploadedFileSourceType = (sourceType: string): boolean =>
  sourceType.toLowerCase() === "rvtools";

export const getAssessmentSourceFilterKey = (
  sourceType: string,
): AssessmentSourceFilterKey => {
  const normalized = sourceType.toLowerCase();
  if (normalized === "rvtools") {
    return ASSESSMENT_SOURCE_FILTER_UPLOADED_FILE;
  }
  if (normalized === "inventory") {
    return ASSESSMENT_SOURCE_FILTER_MANUALLY_UPLOADED;
  }
  return ASSESSMENT_SOURCE_FILTER_CONNECTED_APPLIANCE;
};

export const sourceMatchesAssessmentSourceFilter = (
  sourceType: string,
  filterKey: AssessmentSourceFilterKey,
): boolean => getAssessmentSourceFilterKey(sourceType) === filterKey;
