import type {
  MigrationComplexityResponse,
  MigrationEstimationByComplexityResponse,
} from "@openshift-migration-advisor/planner-sdk";

import type {
  ClusterRequirementsResponse,
  MigrationEstimationResponse,
  SizingFormValues,
  WorkloadFormValues,
} from "../views/cluster-sizer/types";

/**
 * Options for pre-populating recommendation tools with existing data.
 *
 * **Capture-once contract**: each tool view-model freezes these options on the
 * first render. Any changes after mount are ignored. Remount the tool (change
 * its React `key`) to apply new initial values.
 */
export interface UseArchitectureToolOptions {
  initialSizerOutput?: ClusterRequirementsResponse;
  initialFormValues?: SizingFormValues;
  /**
   * When set, sizing uses POST /api/v1/cluster-requirements with inline
   * workload totals instead of the assessment-scoped endpoint. Required for
   * RVTools per-cluster sizing: cluster payloads live on vCenter subset
   * inventories, while assessment cluster-requirements reads the main snapshot
   * (often with an empty `clusters` map).
   */
  sizingWorkload?: WorkloadFormValues;
}

export interface UseTimeEstimationToolOptions {
  initialMigrationEstimation?: MigrationEstimationResponse;
}

export interface UseComplexityToolOptions {
  initialComplexityEstimation?: MigrationComplexityResponse;
  initialEstimationByComplexity?: MigrationEstimationByComplexityResponse;
  /**
   * Fetch complexity results on mount. Used by the complexity tool, which has
   * no form — results should appear without a Calculate click.
   */
  autoLoad?: boolean;
}

export type UseClusterSizingWizardOptions = UseArchitectureToolOptions &
  UseTimeEstimationToolOptions &
  Omit<UseComplexityToolOptions, "autoLoad">;
