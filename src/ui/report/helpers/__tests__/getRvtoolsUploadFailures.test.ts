import { describe, expect, it } from "vitest";

import type { RvtoolsFileUploadResult } from "../../../../data/stores/JobsStore";
import { getRvtoolsUploadFailures } from "../getRvtoolsUploadFailures";

const uploadResults: RvtoolsFileUploadResult[] = [
  { fileName: "valid.xlsx", fileSize: 100, status: "valid" },
  { fileName: "processing.xlsx", fileSize: 200, status: "processing" },
  {
    fileName: "invalid.xlsx",
    fileSize: 300,
    status: "invalid",
    errorMessage: "Unsupported format",
  },
];

describe("getRvtoolsUploadFailures", () => {
  it("returns every file marked invalid", () => {
    expect(getRvtoolsUploadFailures(uploadResults)).toEqual([uploadResults[2]]);
  });

  it("returns failures while other files are still processing", () => {
    const invalidFile = uploadResults[2];

    expect(
      getRvtoolsUploadFailures([
        invalidFile,
        { fileName: "pending.xlsx", fileSize: 400, status: "pending" },
      ]),
    ).toEqual([invalidFile]);
  });

  it("returns an empty list when there are no invalid files", () => {
    expect(
      getRvtoolsUploadFailures([uploadResults[0], uploadResults[1]]),
    ).toEqual([]);
  });

  it("returns an empty list when results are undefined", () => {
    expect(getRvtoolsUploadFailures(undefined)).toEqual([]);
  });
});
