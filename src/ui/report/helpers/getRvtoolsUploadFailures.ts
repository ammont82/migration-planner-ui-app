import type { RvtoolsFileUploadResult } from "../../../data/stores/JobsStore";

export const getRvtoolsUploadFailures = (
  results: RvtoolsFileUploadResult[] | undefined,
): RvtoolsFileUploadResult[] =>
  results?.filter((result) => result.status === "invalid") ?? [];
