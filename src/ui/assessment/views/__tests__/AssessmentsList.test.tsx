import "@testing-library/jest-dom";

import { cleanup, render, screen, within } from "@testing-library/react";
import React from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { formatAssessmentDateTime } from "../../../../lib/common/Time";
import { makeAssessmentV2Summary } from "../../../../test-utils/assessmentApiFixtures";
import { AssessmentsList } from "../AssessmentsList";
import { Columns } from "../AssessmentsTable";

vi.mock("react-router-dom", () => ({
  Link: ({
    children,
    to,
  }: {
    children: React.ReactNode;
    to: string;
  }): React.ReactElement => <a href={to}>{children}</a>,
  useNavigate: () => vi.fn(),
}));

afterEach(() => {
  cleanup();
});

describe("AssessmentsList", () => {
  it("shows data collected from list summary without cached assessment detail", () => {
    const collected = new Date("2026-06-18T08:20:00.000Z");
    render(
      <AssessmentsList
        assessments={[
          makeAssessmentV2Summary({
            id: "a-1",
            name: "Listed assessment",
            collectionTime: collected,
          }),
        ]}
        assessmentDetails={new Map()}
        visibleColumns={["Name", "DataCollectedOn"]}
      />,
    );

    const formatted = formatAssessmentDateTime(collected.getTime());
    expect(screen.getByText(formatted)).toBeInTheDocument();
    expect(screen.queryByText("-")).not.toBeInTheDocument();
  });

  it("sorts by data collected using summary collection time", () => {
    const older = new Date("2026-01-01T00:00:00.000Z");
    const newer = new Date("2026-12-01T00:00:00.000Z");

    render(
      <AssessmentsList
        assessments={[
          makeAssessmentV2Summary({
            id: "a-old",
            name: "Older collection",
            collectionTime: older,
          }),
          makeAssessmentV2Summary({
            id: "a-new",
            name: "Newer collection",
            collectionTime: newer,
          }),
        ]}
        assessmentDetails={new Map()}
        sortBy={{ columnKey: "DataCollectedOn", direction: "desc" }}
        visibleColumns={["Name", "DataCollectedOn"]}
      />,
    );

    const rows = screen.getAllByRole("row").slice(1);
    expect(within(rows[0]).getByText("Newer collection")).toBeInTheDocument();
    expect(within(rows[1]).getByText("Older collection")).toBeInTheDocument();
  });

  it("filters by data collected using summary collection time", () => {
    const collected = new Date("2026-06-18T14:30:00.000Z");

    render(
      <AssessmentsList
        assessments={[
          makeAssessmentV2Summary({
            id: "a-match",
            name: "Matches filter",
            collectionTime: collected,
          }),
          makeAssessmentV2Summary({
            id: "a-other",
            name: "Other day",
            collectionTime: new Date("2026-06-19T14:30:00.000Z"),
          }),
        ]}
        assessmentDetails={new Map()}
        filterBy={Columns.DataCollectedOn}
        filterValue="2026-06-18"
        visibleColumns={["Name", "DataCollectedOn"]}
      />,
    );

    expect(screen.getByText("Matches filter")).toBeInTheDocument();
    expect(screen.queryByText("Other day")).not.toBeInTheDocument();
  });
});
