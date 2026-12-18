import { JobStatus } from "@openshift-migration-advisor/planner-sdk";
import { act, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { Symbols } from "../../../../config/Dependencies";
import type { JobsStoreState } from "../../../../data/stores/JobsStore";
import { useUpdateRVToolsAssessmentViewModel } from "../useUpdateRvtoolsAssessmentViewModel";

let jobsState: JobsStoreState;
let listeners: Set<() => void>;

const assessmentsStore = {
  get: vi.fn().mockResolvedValue(undefined),
};

const jobsStore = {
  appendRvtoolsToAssessment: vi.fn().mockResolvedValue({
    id: 1,
    status: JobStatus.Pending,
  }),
  cancelRVToolsJob: vi.fn(),
  clearCreateError: vi.fn(),
  getSnapshot: vi.fn(() => jobsState),
  removeRvtoolsUploadResult: vi.fn(),
  reset: vi.fn(() => {
    jobsState = { currentJob: null, isCreating: false };
    listeners.forEach((listener) => listener());
  }),
  startPolling: vi.fn(),
  stopPolling: vi.fn(),
  subscribe: vi.fn((listener: () => void) => {
    listeners.add(listener);
    return () => listeners.delete(listener);
  }),
};

vi.mock("@openshift-migration-advisor/ioc", () => ({
  useInjection: (symbol: symbol) => {
    if (symbol === Symbols.AssessmentsStore) return assessmentsStore;
    if (symbol === Symbols.JobsStore) return jobsStore;
    throw new Error(`Unexpected injection: ${String(symbol)}`);
  },
}));

const publishJobState = (next: JobsStoreState): void => {
  act(() => {
    jobsState = next;
    listeners.forEach((listener) => listener());
  });
};

describe("useUpdateRVToolsAssessmentViewModel", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    listeners = new Set();
    jobsState = {
      currentJob: null,
      isCreating: false,
    };
  });

  it("shows a dismissible success message after the upload completes", async () => {
    const { result } = renderHook(() =>
      useUpdateRVToolsAssessmentViewModel("assessment-1"),
    );

    expect(result.current.successMessage).toBeNull();

    act(() => {
      result.current.openRVtoolAssessmentModal();
      result.current.onSubmit({
        files: [new File(["a"], "first.xlsx"), new File(["b"], "second.xlsx")],
      });
    });

    await waitFor(() => {
      expect(jobsStore.appendRvtoolsToAssessment).toHaveBeenCalledOnce();
    });

    publishJobState({
      currentJob: {
        id: 1,
        status: JobStatus.Pending,
        assessmentId: "assessment-1",
      },
      isCreating: false,
      rvtoolsUpload: {
        results: [
          { fileName: "first.xlsx", fileSize: 1, status: "valid" },
          { fileName: "second.xlsx", fileSize: 1, status: "pending" },
        ],
      },
    });

    expect(result.current.isLoading).toBe(true);
    expect(result.current.isOpen).toBe(true);
    expect(result.current.successMessage).toBeNull();

    publishJobState({
      currentJob: {
        id: 2,
        status: JobStatus.Completed,
        assessmentId: "assessment-1",
      },
      isCreating: false,
      rvtoolsUpload: {
        results: [
          { fileName: "first.xlsx", fileSize: 1, status: "valid" },
          { fileName: "second.xlsx", fileSize: 1, status: "valid" },
        ],
      },
    });

    await waitFor(() => {
      expect(result.current.successMessage).toBe(
        "RVTools files were added. Report metrics have been updated.",
      );
      expect(result.current.isOpen).toBe(false);
    });
    expect(assessmentsStore.get).toHaveBeenCalledWith("assessment-1");

    act(() => result.current.dismissSuccess());
    expect(result.current.successMessage).toBeNull();
  });

  it("does not show success when one file in the batch failed", async () => {
    const { result } = renderHook(() =>
      useUpdateRVToolsAssessmentViewModel("assessment-1"),
    );

    act(() => {
      result.current.openRVtoolAssessmentModal();
      result.current.onSubmit({ files: [new File(["a"], "first.xlsx")] });
    });

    await waitFor(() => {
      expect(jobsStore.appendRvtoolsToAssessment).toHaveBeenCalledOnce();
    });

    publishJobState({
      currentJob: {
        id: 1,
        status: JobStatus.Completed,
        assessmentId: "assessment-1",
      },
      isCreating: false,
      rvtoolsUpload: {
        results: [
          { fileName: "first.xlsx", fileSize: 1, status: "valid" },
          {
            fileName: "second.xlsx",
            fileSize: 2,
            status: "invalid",
            errorMessage: "Invalid file",
          },
        ],
      },
    });

    await waitFor(() => {
      expect(assessmentsStore.get).toHaveBeenCalledOnce();
      expect(result.current.isOpen).toBe(false);
    });
    expect(result.current.successMessage).toBeNull();
  });
});
