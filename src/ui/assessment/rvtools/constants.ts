export const MAX_RVTOOLS_FILES = 50;

export const RVTOOLS_MAX_FILE_BYTES = 52_428_800; // 50 MiB

export const RVTOOLS_ALLOWED_EXTENSIONS = ["xlsx", "xls"] as const;

export const RVTOOLS_ACCEPTED_MIME_TYPES = {
  "application/vnd.ms-excel": [".xls"],
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet": [
    ".xlsx",
  ],
};

export const RVTOOLS_FILE_REQUIREMENTS_URL =
  "https://kubev2v.github.io/openshift-migration-advisor-docs/docs/tutorial/#prerequisites-rvtools-file-requirements";

export const RVTOOLS_DATA_SHARING_URL =
  "https://kubev2v.github.io/openshift-migration-advisor-docs/docs/aggregated-data-report/";
