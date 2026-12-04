import { act, renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { useAssessmentPageViewModel } from "../useAssessmentPageViewModel";

// ---------------------------------------------------------------------------
// Mocks
// ---------------------------------------------------------------------------

const mockSetSearchParams = vi.fn();

vi.mock("react-router-dom", () => ({
  useSearchParams: () => [new URLSearchParams(), mockSetSearchParams],
}));

const mockSourcesSnapshot: unknown[] = [];
const mockSourcesStore = {
  subscribe: vi.fn(() => () => {}),
  getSnapshot: vi.fn(() => mockSourcesSnapshot),
};

// Mock stores that will be injected

let mockAssessmentsStore: {
  list: ReturnType<typeof vi.fn>;
  get: ReturnType<typeof vi.fn>;
  update: ReturnType<typeof vi.fn>;
  remove: ReturnType<typeof vi.fn>;
  subscribe: ReturnType<typeof vi.fn>;
  getSnapshot: ReturnType<typeof vi.fn>;
};

let mockRvtoolsReportPersistenceStore: {
  applyUploadOutcome: ReturnType<typeof vi.fn>;
};

vi.mock("@openshift-migration-advisor/ioc", () => ({
  useInjection: (symbol: symbol) => {
    const key = symbol.description;
    if (key === "AssessmentsStore") return mockAssessmentsStore;
    if (key === "SourcesStore") return mockSourcesStore;
    if (key === "RvtoolsReportPersistenceStore") {
      return mockRvtoolsReportPersistenceStore;
    }
    throw new Error(`Unexpected symbol: ${String(symbol)}`);
  },
}));

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe("useAssessmentPageViewModel", () => {
  beforeEach(() => {
    vi.clearAllMocks();

    mockAssessmentsStore = {
      list: vi.fn().mockResolvedValue([]),
      get: vi.fn().mockResolvedValue({}),
      update: vi.fn().mockResolvedValue({}),
      remove: vi.fn().mockResolvedValue({}),
      subscribe: vi.fn((_fn: () => void) => {
        // no-op for assessments store in these tests
        return () => {};
      }),
      getSnapshot: vi.fn(() => []),
    };

    mockRvtoolsReportPersistenceStore = {
      applyUploadOutcome: vi.fn(),
    };
  });

  // -- updateAssessment -----------------------------------------------------

  it("delegates updateAssessment to the AssessmentsStore", async () => {
    const { result } = renderHook(() => useAssessmentPageViewModel());

    await act(async () => {
      await result.current.updateAssessment("a-1", "New Name");
    });

    expect(mockAssessmentsStore.update).toHaveBeenCalledWith("a-1", {
      name: "New Name",
    });
  });

  // -- deleteAssessment -----------------------------------------------------

  it("delegates deleteAssessment to the AssessmentsStore", async () => {
    const { result } = renderHook(() => useAssessmentPageViewModel());

    await act(async () => {
      await result.current.deleteAssessment("a-1");
    });

    expect(mockAssessmentsStore.remove).toHaveBeenCalledWith("a-1");
  });

  it("tracks isDeletingAssessment loading state", async () => {
    let resolveDelete!: () => void;
    mockAssessmentsStore.remove.mockReturnValue(
      new Promise<void>((resolve) => {
        resolveDelete = resolve;
      }),
    );

    const { result } = renderHook(() => useAssessmentPageViewModel());

    let deletePromise: Promise<void>;
    act(() => {
      deletePromise = result.current.deleteAssessment("a-1");
    });

    expect(result.current.isDeletingAssessment).toBe(true);

    await act(async () => {
      resolveDelete();
      await deletePromise!;
    });

    expect(result.current.isDeletingAssessment).toBe(false);
  });
});
