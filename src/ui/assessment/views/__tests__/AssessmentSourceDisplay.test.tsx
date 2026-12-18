import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import {
  ASSESSMENT_SOURCE_CONNECTED_APPLIANCE,
  ASSESSMENT_SOURCE_MANUALLY_UPLOADED,
  ASSESSMENT_SOURCE_UPLOADED_FILE,
} from "../../helpers/assessmentSource";
import { AssessmentSourceDisplay } from "../AssessmentSourceDisplay";

describe("AssessmentSourceDisplay", () => {
  it("shows Uploaded file for rvtools", () => {
    render(<AssessmentSourceDisplay sourceType="rvtools" />);
    expect(
      screen.getByText(ASSESSMENT_SOURCE_UPLOADED_FILE),
    ).toBeInTheDocument();
  });

  it("shows Manually uploaded for inventory", () => {
    render(<AssessmentSourceDisplay sourceType="inventory" />);
    expect(
      screen.getByText(ASSESSMENT_SOURCE_MANUALLY_UPLOADED),
    ).toBeInTheDocument();
  });

  it("shows Connected discovery appliance for source", () => {
    render(<AssessmentSourceDisplay sourceType="source" />);
    expect(
      screen.getByText(ASSESSMENT_SOURCE_CONNECTED_APPLIANCE),
    ).toBeInTheDocument();
  });
});
