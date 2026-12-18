import "@testing-library/jest-dom";

import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type {
  JobsStoreState,
  RvtoolsFileUploadResult,
} from "../../../../../data/stores/JobsStore";
import { RvtoolsUploadWarning } from "../RvtoolsUploadWarning";

let snapshot: JobsStoreState;
const listeners = new Set<() => void>();
const jobsStore = {
  subscribe: (listener: () => void): (() => void) => {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },
  getSnapshot: (): JobsStoreState => snapshot,
  clearRvtoolsUploadResults: vi.fn((): void => {
    snapshot = { ...snapshot, rvtoolsUpload: undefined };
    listeners.forEach((listener) => listener());
  }),
};

vi.mock("@openshift-migration-advisor/ioc", () => ({
  useInjection: () => jobsStore,
}));

const setUploadResults = (results: RvtoolsFileUploadResult[]): void => {
  snapshot = { ...snapshot, rvtoolsUpload: { results } };
  listeners.forEach((listener) => listener());
};

beforeEach(() => {
  snapshot = { currentJob: null, isCreating: false };
  jobsStore.clearRvtoolsUploadResults.mockClear();
});

afterEach(() => {
  cleanup();
  listeners.clear();
});

describe("RvtoolsUploadWarning", () => {
  it("shows invalid results from the job store and can be dismissed", () => {
    const onAddRvtoolsFiles = vi.fn();
    const valid: RvtoolsFileUploadResult = {
      fileName: "valid.xlsx",
      fileSize: 100,
      status: "valid",
    };
    const invalid: RvtoolsFileUploadResult = {
      fileName: "invalid.xlsx",
      fileSize: 200,
      status: "invalid",
      errorMessage: "Unsupported format",
    };

    render(<RvtoolsUploadWarning onAddRvtoolsFiles={onAddRvtoolsFiles} />);
    expect(
      screen.queryByRole("heading", {
        name: /Some RVTools files couldn't be processed/,
      }),
    ).not.toBeInTheDocument();

    act(() => setUploadResults([valid, invalid]));
    expect(
      screen.getByRole("heading", {
        name: /Some RVTools files couldn't be processed/,
      }),
    ).toBeInTheDocument();
    const table = screen.getByRole("grid", { name: "Failed RVTools uploads" });
    expect(within(table).getByText("invalid.xlsx")).toBeInTheDocument();
    expect(within(table).getByText("Unsupported format")).toBeInTheDocument();
    expect(within(table).queryByText("valid.xlsx")).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Add RVTools files" }));
    expect(onAddRvtoolsFiles).toHaveBeenCalledOnce();

    fireEvent.click(screen.getByRole("button", { name: /close/i }));
    expect(jobsStore.clearRvtoolsUploadResults).toHaveBeenCalledOnce();
    expect(
      screen.queryByRole("heading", {
        name: /Some RVTools files couldn't be processed/,
      }),
    ).not.toBeInTheDocument();
  });
});
