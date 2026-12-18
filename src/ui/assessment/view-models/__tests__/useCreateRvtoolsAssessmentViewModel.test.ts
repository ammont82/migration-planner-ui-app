import type { Job } from "@openshift-migration-advisor/planner-sdk";
import { JobStatus } from "@openshift-migration-advisor/planner-sdk";
import { act, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { Symbols } from "../../../../config/Dependencies";
import {
  JOB_POLLING_INTERVAL,
  type JobsStoreState,
} from "../../../../data/stores/JobsStore";
import { makeAssessmentV2Summary } from "../../../../test-utils/assessmentApiFixtures";
import {
  RVTOOL_MODAL_IS_OPEN_PARAM,
  useCreateRVToolsAssessmentViewModel,
} from "../useCreateRvtoolsAssessmentViewModel";

const mockNavigate = vi.fn();
let mockSearch = "";
let mockAssessmentsStore: {
  list: ReturnType<typeof vi.fn>;
};
let mockJobsStore: {
  cancelRVToolsJob: ReturnType<typeof vi.fn>;
  clearCreateError: ReturnType<typeof vi.fn>;
  clearRvtoolsUploadResults: ReturnType<typeof vi.fn>;
  createRVToolsJob: ReturnType<typeof vi.fn>;
  getSnapshot: ReturnType<typeof vi.fn>;
  reset: ReturnType<typeof vi.fn>;
  startPolling: ReturnType<typeof vi.fn>;
  stopPolling: ReturnType<typeof vi.fn>;
  subscribe: ReturnType<typeof vi.fn>;
};
let jobsStoreState: JobsStoreState;
let jobsListeners: Set<() => void>;

vi.mock("react-router-dom", () => ({
  useNavigate: () => mockNavigate,
  useSearchParams: () => [new URLSearchParams(mockSearch)],
}));

vi.mock("@openshift-migration-advisor/ioc", () => ({
  useInjection: (symbol: symbol) =>
    symbol === Symbols.AssessmentsStore ? mockAssessmentsStore : mockJobsStore,
}));

const makeJob = (overrides: Partial<Job> = {}): Job => ({
  id: 1,
  status: JobStatus.Pending,
  assessmentId: undefined,
  ...overrides,
});

const makeFile = (name: string): File =>
  new File(["content"], name, {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });

describe("useCreateRVToolsAssessmentViewModel", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockSearch = "";
    mockAssessmentsStore = {
      list: vi.fn().mockResolvedValue([]),
    };
    jobsStoreState = {
      currentJob: null,
      isCreating: false,
      createError: undefined,
    };
    jobsListeners = new Set();
    mockJobsStore = {
      cancelRVToolsJob: vi.fn().mockResolvedValue(null),
      clearCreateError: vi.fn(),
      clearRvtoolsUploadResults: vi.fn(),
      createRVToolsJob: vi.fn().mockResolvedValue(makeJob()),
      getSnapshot: vi.fn(() => jobsStoreState),
      reset: vi.fn(),
      startPolling: vi.fn(),
      stopPolling: vi.fn(),
      subscribe: vi.fn((listener: () => void) => {
        jobsListeners.add(listener);
        return () => jobsListeners.delete(listener);
      }),
    };
  });

  it("opens and closes the assessment modal", () => {
    const { result } = renderHook(() => useCreateRVToolsAssessmentViewModel());

    expect(result.current.isOpen).toBe(false);
    act(() => result.current.openRVtoolAssessmentModal());
    expect(result.current.isOpen).toBe(true);

    act(() => result.current.closeRVtoolAssessmentModal());
    expect(result.current.isOpen).toBe(false);
  });

  it("opens the assessment modal when its URL parameter is present", () => {
    mockSearch = RVTOOL_MODAL_IS_OPEN_PARAM;

    const { result } = renderHook(() => useCreateRVToolsAssessmentViewModel());

    expect(result.current.isOpen).toBe(true);
  });

  it("creates a job and starts polling after submission", async () => {
    const { result } = renderHook(() => useCreateRVToolsAssessmentViewModel());
    const file = makeFile("assessment.xlsx");

    act(() => {
      result.current.onSubmit({
        name: "My assessment",
        consentChecked: true,
        files: [file],
      });
    });

    await waitFor(() => {
      expect(mockJobsStore.createRVToolsJob).toHaveBeenCalledWith(
        "My assessment",
        [file],
      );
      expect(mockJobsStore.startPolling).toHaveBeenCalledWith(
        JOB_POLLING_INTERVAL,
      );
    });
    expect(mockJobsStore.stopPolling).toHaveBeenCalledOnce();
    expect(mockJobsStore.reset).toHaveBeenCalledOnce();
  });

  it("validates an owned assessment name against the current list before upload", async () => {
    const { result } = renderHook(() => useCreateRVToolsAssessmentViewModel());
    mockAssessmentsStore.list.mockResolvedValue([
      makeAssessmentV2Summary({ name: "Existing assessment" }),
    ]);

    await expect(
      result.current.validateForm({
        name: "  Existing assessment  ",
        consentChecked: true,
        files: [makeFile("assessment.xlsx")],
      }),
    ).resolves.toEqual({
      name: "An assessment with this name already exists.",
    });
    expect(mockAssessmentsStore.list).toHaveBeenCalledOnce();
    expect(mockJobsStore.createRVToolsJob).not.toHaveBeenCalled();
  });

  it("does not treat another user's shared assessment as a duplicate", async () => {
    mockAssessmentsStore.list.mockResolvedValue([
      makeAssessmentV2Summary({
        name: "Shared assessment",
        sharing: {
          isShared: true,
          sharedWith: [],
          sharedBy: { type: "user", id: "owner", name: "Owner" },
        },
      }),
    ]);
    const { result } = renderHook(() => useCreateRVToolsAssessmentViewModel());

    await expect(
      result.current.validateForm({
        name: "Shared assessment",
        consentChecked: true,
        files: [makeFile("assessment.xlsx")],
      }),
    ).resolves.toEqual({});
  });

  it("returns a field error when assessments cannot be fetched", async () => {
    mockAssessmentsStore.list.mockRejectedValue(new Error("Network failure"));
    const { result } = renderHook(() => useCreateRVToolsAssessmentViewModel());

    await expect(
      result.current.validateForm({
        name: "New assessment",
        consentChecked: true,
        files: [makeFile("assessment.xlsx")],
      }),
    ).resolves.toEqual({
      name: "Unable to verify the assessment name. Please try again.",
    });
  });

  it("waits for queued files before navigating to the assessment report", async () => {
    jobsStoreState = {
      currentJob: makeJob({
        status: JobStatus.Completed,
        assessmentId: "assessment-1",
      }),
      isCreating: false,
      createError: undefined,
      rvtoolsUpload: {
        results: [
          { fileName: "first.xlsx", fileSize: 1, status: "valid" },
          { fileName: "second.xlsx", fileSize: 2, status: "pending" },
        ],
      },
    };

    renderHook(() => useCreateRVToolsAssessmentViewModel());

    expect(mockNavigate).not.toHaveBeenCalled();
    expect(mockJobsStore.stopPolling).not.toHaveBeenCalled();

    jobsStoreState = {
      ...jobsStoreState,
      rvtoolsUpload: {
        results: [
          { fileName: "first.xlsx", fileSize: 1, status: "valid" },
          { fileName: "second.xlsx", fileSize: 2, status: "valid" },
        ],
      },
    };
    act(() => {
      jobsListeners.forEach((listener) => listener());
    });

    await waitFor(() => {
      expect(mockNavigate).toHaveBeenCalledOnce();
    });
    expect(mockJobsStore.stopPolling).toHaveBeenCalledOnce();
  });

  it("remains loading while a queued file is being submitted", () => {
    jobsStoreState = {
      currentJob: makeJob({
        status: JobStatus.Completed,
        assessmentId: "assessment-1",
      }),
      isCreating: false,
      createError: undefined,
      rvtoolsUpload: {
        results: [
          { fileName: "first.xlsx", fileSize: 1, status: "valid" },
          { fileName: "second.xlsx", fileSize: 2, status: "processing" },
        ],
      },
    };

    const { result } = renderHook(() => useCreateRVToolsAssessmentViewModel());

    expect(result.current.isLoading).toBe(true);
    expect(mockNavigate).not.toHaveBeenCalled();

    act(() => result.current.onCancel());

    expect(mockJobsStore.cancelRVToolsJob).toHaveBeenCalledOnce();
    expect(result.current.isOpen).toBe(false);
  });

  it("cancels an active job and closes the modal", () => {
    const { result } = renderHook(() => useCreateRVToolsAssessmentViewModel());

    act(() => {
      result.current.openRVtoolAssessmentModal();
      result.current.onCancel();
    });

    expect(mockJobsStore.cancelRVToolsJob).toHaveBeenCalledOnce();
    expect(result.current.isOpen).toBe(false);
  });
});
