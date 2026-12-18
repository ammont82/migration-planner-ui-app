import { describe, expect, it } from "vitest";

import {
  ASSESSMENT_SOURCE_CONNECTED_APPLIANCE,
  ASSESSMENT_SOURCE_FILTER_CONNECTED_APPLIANCE,
  ASSESSMENT_SOURCE_FILTER_MANUALLY_UPLOADED,
  ASSESSMENT_SOURCE_FILTER_UPLOADED_FILE,
  ASSESSMENT_SOURCE_MANUALLY_UPLOADED,
  ASSESSMENT_SOURCE_UPLOADED_FILE,
  getAssessmentSourceFilterKey,
  getAssessmentSourceLabel,
  isUploadedFileSourceType,
  sourceMatchesAssessmentSourceFilter,
} from "../assessmentSource";

describe("assessmentSource", () => {
  it("maps rvtools, inventory, and source to distinct labels", () => {
    expect(getAssessmentSourceLabel("rvtools")).toBe(
      ASSESSMENT_SOURCE_UPLOADED_FILE,
    );
    expect(getAssessmentSourceLabel("inventory")).toBe(
      ASSESSMENT_SOURCE_MANUALLY_UPLOADED,
    );
    expect(getAssessmentSourceLabel("source")).toBe(
      ASSESSMENT_SOURCE_CONNECTED_APPLIANCE,
    );
  });

  it("treats only rvtools as uploaded-file source type", () => {
    expect(isUploadedFileSourceType("rvtools")).toBe(true);
    expect(isUploadedFileSourceType("inventory")).toBe(false);
    expect(isUploadedFileSourceType("source")).toBe(false);
  });

  it("maps legacy agent type to Connected discovery appliance", () => {
    expect(getAssessmentSourceLabel("agent")).toBe(
      ASSESSMENT_SOURCE_CONNECTED_APPLIANCE,
    );
  });

  it("maps source types to filter keys", () => {
    expect(getAssessmentSourceFilterKey("rvtools")).toBe(
      ASSESSMENT_SOURCE_FILTER_UPLOADED_FILE,
    );
    expect(getAssessmentSourceFilterKey("inventory")).toBe(
      ASSESSMENT_SOURCE_FILTER_MANUALLY_UPLOADED,
    );
    expect(getAssessmentSourceFilterKey("source")).toBe(
      ASSESSMENT_SOURCE_FILTER_CONNECTED_APPLIANCE,
    );
    expect(
      sourceMatchesAssessmentSourceFilter(
        "inventory",
        ASSESSMENT_SOURCE_FILTER_MANUALLY_UPLOADED,
      ),
    ).toBe(true);
    expect(
      sourceMatchesAssessmentSourceFilter(
        "inventory",
        ASSESSMENT_SOURCE_FILTER_UPLOADED_FILE,
      ),
    ).toBe(false);
  });
});
