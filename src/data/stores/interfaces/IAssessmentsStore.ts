import type {
  AssessmentGroup,
  AssessmentV2,
  AssessmentV2Summary,
  AssessmentVCenterV2,
  CalculateAssessmentClusterRequirementsRequest,
  CalculateMigrationComplexityRequest,
  CalculateMigrationEstimationByComplexityRequest,
  CalculateMigrationEstimationRequest,
  ClusterRequirementsResponse,
  ClusterRequirementsStoredInput,
  EnhancementData,
  EnhancementDataRequest,
  GetAssessmentClusterRequirementsStoredInputRequest,
  InitOverrideFunction,
  InventoryData,
  InventoryV2,
  MigrationComplexityResponse,
  MigrationEstimationByComplexityResponse,
  MigrationEstimationResponse,
} from "@openshift-migration-advisor/planner-sdk";

import type { ExternalStore } from "../../../lib/mvvm/ExternalStore";
import type {
  CalculateCostEstimationRequest,
  CostEstimationResponse,
} from "../../../models/CostEstimationModel";
type AssessmentCreateForm = {
  name: string;
  sourceType?: string;
  sourceId?: string;
};

type AssessmentUpdateForm = {
  name?: string;
};

export interface IAssessmentsStore extends ExternalStore<
  AssessmentV2Summary[]
> {
  /** Whether an unfiltered assessment list has been loaded successfully. */
  readonly hasLoaded: boolean;
  list(
    sourceId?: string,
    initOverrides?: RequestInit | InitOverrideFunction,
  ): Promise<AssessmentV2Summary[]>;
  get(
    id: string,
    initOverrides?: RequestInit | InitOverrideFunction,
  ): Promise<AssessmentV2>;
  /** Reactive snapshot of detail responses, keyed by assessment ID. */
  getDetailsSnapshot(): ReadonlyMap<string, AssessmentV2>;
  getVcenter(
    id: string,
    vid: string,
    initOverrides?: RequestInit | InitOverrideFunction,
  ): Promise<AssessmentVCenterV2>;
  getSubsetGroupInventory(
    id: string,
    gid: string,
    initOverrides?: RequestInit | InitOverrideFunction,
  ): Promise<AssessmentGroup>;
  getVcenterCluster(
    id: string,
    vid: string,
    cid: string,
    initOverrides?: RequestInit | InitOverrideFunction,
  ): Promise<InventoryData>;
  getVcenterClusterAsInventoryV2(
    id: string,
    vid: string,
    cid: string,
    initOverrides?: RequestInit | InitOverrideFunction,
  ): Promise<InventoryV2>;
  getById(id: string): AssessmentV2Summary | undefined;
  getEnhancementData(
    id: string,
    initOverrides?: RequestInit | InitOverrideFunction,
  ): Promise<EnhancementData | null>;
  saveEnhancementData(
    id: string,
    enhancementDataRequest: EnhancementDataRequest,
    initOverrides?: RequestInit | InitOverrideFunction,
  ): Promise<EnhancementData>;
  create(
    assessmentForm: AssessmentCreateForm,
    initOverrides?: RequestInit | InitOverrideFunction,
  ): Promise<AssessmentV2>;
  update(
    id: string,
    assessmentUpdate: AssessmentUpdateForm,
    initOverrides?: RequestInit | InitOverrideFunction,
  ): Promise<AssessmentV2>;
  remove(
    id: string,
    initOverrides?: RequestInit | InitOverrideFunction,
  ): Promise<AssessmentV2Summary>;
  share(
    id: string,
    initOverrides?: RequestInit | InitOverrideFunction,
  ): Promise<AssessmentV2Summary>;
  unshare(
    id: string,
    initOverrides?: RequestInit | InitOverrideFunction,
  ): Promise<AssessmentV2Summary>;
  calculateAssessmentClusterRequirements(
    requestParameters: CalculateAssessmentClusterRequirementsRequest,
    initOverrides?: RequestInit | InitOverrideFunction,
  ): Promise<ClusterRequirementsResponse>;
  getAssessmentClusterRequirementsStoredInput(
    requestParameters: GetAssessmentClusterRequirementsStoredInputRequest,
    initOverrides?: RequestInit | InitOverrideFunction,
  ): Promise<ClusterRequirementsStoredInput>;
  calculateMigrationEstimation(
    requestParameters: CalculateMigrationEstimationRequest,
    initOverrides?: RequestInit | InitOverrideFunction,
  ): Promise<MigrationEstimationResponse>;
  calculateComplexityEstimation(
    requestParameters: CalculateMigrationComplexityRequest,
    initOverrides?: RequestInit | InitOverrideFunction,
  ): Promise<MigrationComplexityResponse>;
  calculateCostEstimation(
    requestParameters: CalculateCostEstimationRequest,
    initOverrides?: RequestInit | InitOverrideFunction,
  ): Promise<CostEstimationResponse>;
  calculateEstimationByComplexity(
    requestParameters: CalculateMigrationEstimationByComplexityRequest,
    initOverrides?: RequestInit | InitOverrideFunction,
  ): Promise<MigrationEstimationByComplexityResponse>;
  startPolling(intervalMs?: number): void;
  stopPolling(): void;
}
