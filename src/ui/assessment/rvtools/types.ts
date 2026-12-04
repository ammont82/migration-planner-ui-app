export type RvtoolsFileValidationStatus =
  "pending" | "processing" | "valid" | "invalid";

export type FileStatus = {
  fileName: string;
  fileSize: number;
  status: RvtoolsFileValidationStatus;
  progress: number;
  errorMessage?: string;
};
