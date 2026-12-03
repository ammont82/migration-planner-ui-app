import type {
  AssessmentSubsetInventory,
  Infra,
  Inventory,
  VMs,
} from "@openshift-migration-advisor/planner-sdk";

/**
 * Assessment inventory snapshot used by the report and list views.
 * Replaces the removed OpenAPI `Snapshot` type (v1 assessments API).
 */
export type AssessmentSnapshot = {
  createdAt?: string | Date;
  inventory?: Inventory;
  subsetInventories?: AssessmentSubsetInventory[];
  /** Legacy flat inventory on some test fixtures and exports */
  infra?: Infra;
  vms?: VMs;
  vcenterId?: string;
};
