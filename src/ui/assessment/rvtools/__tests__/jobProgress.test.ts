import { JobStatus } from "@openshift-migration-advisor/planner-sdk";
import { describe, expect, it } from "vitest";

import type { RvtoolsUploadState } from "../../../../data/stores/JobsStore";
import {
  getRVToolsFileUploadProgress,
  getRvtoolsMultiFileUploadProgress,
} from "../jobProgress";

describe("getRVToolsFileUploadProgress", () => {
  it("returns zero for files waiting in the sequential queue", () => {
    expect(getRVToolsFileUploadProgress("pending", JobStatus.Validating)).toBe(
      0,
    );
  });

  it("uses the current job status only for the file being processed", () => {
    expect(
      getRVToolsFileUploadProgress("processing", JobStatus.Validating),
    ).toBe(50);
    expect(getRVToolsFileUploadProgress("processing")).toBe(0);
  });

  it.each(["valid", "invalid"] as const)(
    "returns 100 when a file is %s",
    (status) => {
      expect(getRVToolsFileUploadProgress(status, JobStatus.Pending)).toBe(100);
    },
  );
});

describe("getRvtoolsMultiFileUploadProgress", () => {
  it("returns null for a single-file upload session", () => {
    const upload: RvtoolsUploadState = {
      results: [
        {
          fileName: "a.xlsx",
          fileSize: 1,
          status: "processing",
        },
      ],
    };
    expect(
      getRvtoolsMultiFileUploadProgress(upload, {
        id: 1,
        status: JobStatus.Validating,
      }),
    ).toBeNull();
  });

  it("weights completed files and the active job into overall progress", () => {
    const upload: RvtoolsUploadState = {
      results: [
        { fileName: "a.xlsx", fileSize: 1, status: "valid" },
        { fileName: "b.xlsx", fileSize: 2, status: "processing" },
        { fileName: "c.xlsx", fileSize: 3, status: "pending" },
      ],
    };

    const progress = getRvtoolsMultiFileUploadProgress(upload, {
      id: 2,
      status: JobStatus.Validating,
    });

    expect(progress).toEqual({
      value: 50,
      label: "File 2 of 3: Validating vms..",
    });
  });
});
