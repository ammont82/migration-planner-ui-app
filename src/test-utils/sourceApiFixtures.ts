import type { Source } from "@openshift-migration-advisor/planner-sdk";
import { SourceOvaDownloadStatusEnum } from "@openshift-migration-advisor/planner-sdk";

const defaultCreatedAt = new Date("2024-01-01T00:00:00Z");

export const makeSource = (overrides: Partial<Source> = {}): Source => ({
  id: "11111111-1111-4111-8111-111111111111",
  name: "Test Source",
  createdAt: defaultCreatedAt,
  updatedAt: defaultCreatedAt,
  onPremises: false,
  ovaDownloadStatus: SourceOvaDownloadStatusEnum.DownloadPending,
  ...overrides,
});
