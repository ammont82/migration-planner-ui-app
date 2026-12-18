import "@testing-library/jest-dom";

import type { AssessmentV2Summary } from "@openshift-migration-advisor/planner-sdk";
import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { makeAssessmentV2Summary } from "../../../../test-utils/assessmentApiFixtures";
import {
  selectAttribute,
  selectCheckboxOption,
} from "../../../core/components/attribute-value-filter/__tests__/filterTestHelpers";
import type { useAssessmentPageViewModel } from "../../view-models/useAssessmentPageViewModel";
import { AssessmentsPage } from "../AssessmentsPage";
import { DEFAULT_VISIBLE_COLUMNS } from "../AssessmentsTable";

type AssessmentPageViewModel = ReturnType<typeof useAssessmentPageViewModel>;

let mockViewModel: AssessmentPageViewModel;

vi.mock("../../view-models/useAssessmentPageViewModel", async () => {
  const React = await import("react");

  return {
    useAssessmentPageViewModel: () => {
      const [nameFilter, setNameFilter] = React.useState(
        mockViewModel.nameFilter,
      );
      const [selectedOwners, setSelectedOwners] = React.useState(
        mockViewModel.selectedOwners,
      );
      const [selectedSources, setSelectedSources] = React.useState(
        mockViewModel.selectedSources,
      );

      return {
        ...mockViewModel,
        nameFilter,
        setNameFilter,
        selectedOwners,
        setSelectedOwners,
        selectedSources,
        setSelectedSources,
        clearAllFilters: () => {
          setNameFilter("");
          setSelectedOwners([]);
          setSelectedSources([]);
          mockViewModel.clearAllFilters();
        },
      };
    },
  };
});

vi.mock("../../view-models/useCreateRvtoolsAssessmentViewModel", () => ({
  useCreateRVToolsAssessmentViewModel: () => ({
    isOpen: false,
    openRVtoolAssessmentModal: vi.fn(),
    closeRVtoolAssessmentModal: vi.fn(),
    onSubmit: vi.fn(),
    onCancel: vi.fn(),
    onClearError: vi.fn(),
    isLoading: false,
    hasError: false,
    errorMessage: undefined,
    files: [],
  }),
}));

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

vi.mock(
  "../../../assessment/views/create-rvtools/UpdateRvtoolsAssessmentModal",
  () => ({
    default: (): null => null,
  }),
);

vi.mock(
  "@patternfly/react-component-groups/dist/dynamic/ColumnManagementModal",
  () => ({
    default: (): null => null,
  }),
);

vi.mock("../../../core/components/CreateAssessmentDropdown", () => ({
  default: (): React.ReactElement => (
    <button type="button">Create assessment</button>
  ),
}));

const makeAssessment = (
  overrides: Partial<AssessmentV2Summary> = {},
): AssessmentV2Summary =>
  makeAssessmentV2Summary({
    id: "assessment-1",
    name: "Alpha Discovery",
    sourceType: "inventory",
    createdAt: new Date("2026-01-01"),
    ...overrides,
  });

const makeViewModel = (
  overrides: Partial<AssessmentPageViewModel> = {},
): AssessmentPageViewModel => ({
  sources: [],
  isDeletingAssessment: false,
  isColumnModalOpen: false,
  setIsColumnModalOpen: vi.fn(),
  visibleColumns: DEFAULT_VISIBLE_COLUMNS,
  setVisibleColumns: vi.fn(),
  sortBy: undefined,
  setSortBy: vi.fn(),
  updateAssessment: vi.fn(),
  deleteAssessment: vi.fn(),
  shareAssessment: vi.fn(),
  isSharingAssessment: false,
  unshareAssessment: vi.fn(),
  isUnsharingAssessment: false,
  selectedSources: [],
  setSelectedSources: vi.fn(),
  selectedOwners: [],
  setSelectedOwners: vi.fn(),
  nameFilter: "",
  setNameFilter: vi.fn(),
  clearAllFilters: vi.fn(),
  ...overrides,
});

const assessments = [
  makeAssessment({
    id: "a-1",
    name: "Alpha Discovery",
    sourceType: "inventory",
  }),
  makeAssessment({ id: "a-2", name: "Beta RVTools", sourceType: "rvtools" }),
  makeAssessment({
    id: "a-3",
    name: "Gamma Discovery",
    sourceType: "inventory",
    ownerFirstName: "Jane",
    ownerLastName: "Smith",
  }),
];

beforeEach(() => {
  mockViewModel = makeViewModel();
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("AssessmentsPage Source column", () => {
  it("shows distinct source labels for rvtools, inventory, and connected source", () => {
    render(<AssessmentsPage assessments={assessments} />);

    const table = screen.getByRole("grid", { name: "Assessments table" });
    expect(within(table).getAllByText("Uploaded file")).toHaveLength(1);
    expect(within(table).getAllByText("Manually uploaded")).toHaveLength(2);
  });

  it("shows Connected discovery appliance when list sourceType is source", () => {
    const agentAssessment = makeAssessment({
      id: "agent-a",
      name: "Agent-backed assessment",
      sourceType: "source",
      sourceId: "src-1",
    });

    render(<AssessmentsPage assessments={[agentAssessment]} />);

    const table = screen.getByRole("grid", { name: "Assessments table" });
    expect(
      within(table).getByText("Connected discovery appliance"),
    ).toBeInTheDocument();
  });
});

describe("AssessmentsPage filters", () => {
  it("filters assessments by name", async () => {
    const user = userEvent.setup();
    render(<AssessmentsPage assessments={assessments} />);

    await user.type(
      screen.getByRole("textbox", { name: "Filter by name" }),
      "Beta",
    );

    expect(screen.getByText("Beta RVTools")).toBeInTheDocument();
    expect(screen.queryByText("Alpha Discovery")).not.toBeInTheDocument();
    expect(screen.queryByText("Gamma Discovery")).not.toBeInTheDocument();
  });

  it("filters assessments by owner", async () => {
    const user = userEvent.setup();
    render(<AssessmentsPage assessments={assessments} />);

    await selectAttribute(user, "Owner");
    await user.click(screen.getByRole("button", { name: "Filter by owner" }));
    await selectCheckboxOption(user, "Jane Smith");

    expect(screen.getByText("Gamma Discovery")).toBeInTheDocument();
    expect(screen.queryByText("Alpha Discovery")).not.toBeInTheDocument();
    expect(screen.queryByText("Beta RVTools")).not.toBeInTheDocument();
  });

  it("clears all filters from the toolbar action", async () => {
    const user = userEvent.setup();
    render(<AssessmentsPage assessments={assessments} />);

    await user.type(
      screen.getByRole("textbox", { name: "Filter by name" }),
      "Beta",
    );

    await user.click(screen.getByRole("button", { name: "Clear all filters" }));

    const table = screen.getByRole("grid", { name: "Assessments table" });
    expect(within(table).getByText("Alpha Discovery")).toBeInTheDocument();
    expect(within(table).getByText("Beta RVTools")).toBeInTheDocument();
    expect(within(table).getByText("Gamma Discovery")).toBeInTheDocument();
  });

  it("switches the visible value control when the active attribute changes", async () => {
    const user = userEvent.setup();
    render(<AssessmentsPage assessments={assessments} />);

    expect(
      screen.getByRole("textbox", { name: "Filter by name" }),
    ).toBeInTheDocument();

    await selectAttribute(user, "Owner");

    expect(
      screen.getByRole("button", { name: "Filter by owner" }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("textbox", { name: "Filter by name" }),
    ).not.toBeInTheDocument();
  });
});

describe("AssessmentsPage sharing actions", () => {
  const openKebab = async (
    user: ReturnType<typeof userEvent.setup>,
  ): Promise<void> => {
    await user.click(screen.getByRole("button", { name: "Actions" }));
  };

  it("shows 'Share assessment' in the kebab for a non-shared assessment", async () => {
    const user = userEvent.setup();
    render(
      <AssessmentsPage
        assessments={[makeAssessment({ id: "a-1", name: "Alpha Discovery" })]}
      />,
    );

    await openKebab(user);

    expect(
      screen.getByRole("menuitem", { name: "Share assessment" }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("menuitem", { name: "Unshare assessment" }),
    ).not.toBeInTheDocument();
  });

  it("shows 'Unshare assessment' instead of 'Share assessment' when already shared", async () => {
    const user = userEvent.setup();
    render(
      <AssessmentsPage
        assessments={[
          makeAssessment({
            id: "a-1",
            name: "Alpha Discovery",
            sharing: { isShared: true, sharedWith: [] },
          }),
        ]}
      />,
    );

    await openKebab(user);

    expect(
      screen.getByRole("menuitem", { name: "Unshare assessment" }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("menuitem", { name: "Share assessment" }),
    ).not.toBeInTheDocument();
  });

  it("calls shareAssessment after confirming the share modal", async () => {
    const user = userEvent.setup();
    const shareAssessment = vi.fn();
    mockViewModel = makeViewModel({ shareAssessment });
    render(
      <AssessmentsPage
        assessments={[makeAssessment({ id: "a-1", name: "Alpha Discovery" })]}
      />,
    );

    await openKebab(user);
    await user.click(
      screen.getByRole("menuitem", { name: "Share assessment" }),
    );
    await user.click(screen.getByRole("button", { name: "Share" }));

    expect(shareAssessment).toHaveBeenCalledWith("a-1");
  });

  it("calls unshareAssessment after confirming the unshare modal", async () => {
    const user = userEvent.setup();
    const unshareAssessment = vi.fn();
    mockViewModel = makeViewModel({ unshareAssessment });
    render(
      <AssessmentsPage
        assessments={[
          makeAssessment({
            id: "a-1",
            name: "Alpha Discovery",
            sharing: { isShared: true, sharedWith: [] },
          }),
        ]}
      />,
    );

    await openKebab(user);
    await user.click(
      screen.getByRole("menuitem", { name: "Unshare assessment" }),
    );
    await user.click(screen.getByRole("button", { name: "Unshare" }));

    expect(unshareAssessment).toHaveBeenCalledWith("a-1");
  });
});
