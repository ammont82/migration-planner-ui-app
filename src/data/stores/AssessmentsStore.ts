import {
  type AssessmentApiInterface,
  type AssessmentGroup,
  type AssessmentV2,
  type AssessmentV2Summary,
  type AssessmentVCenterV2,
  type CalculateAssessmentClusterRequirementsRequest,
  type CalculateMigrationComplexityRequest,
  type CalculateMigrationEstimationByComplexityRequest,
  type CalculateMigrationEstimationRequest,
  type EnhancementData,
  type EnhancementDataRequest,
  type GetAssessmentClusterRequirementsStoredInputRequest,
  type InventoryData,
  type InventoryV2,
  ResponseError,
} from "@openshift-migration-advisor/planner-sdk";
import {
  type Configuration,
  type InitOverrideFunction,
  type Middleware,
} from "@openshift-migration-advisor/planner-sdk";

import { parseApiError } from "../../lib/common/ErrorParser";
import { PollableStoreBase } from "../../lib/mvvm/PollableStore";
import {
  type CalculateCostEstimationRequest,
  type CostEstimationResponse,
} from "../../models/CostEstimationModel";
import type { IAssessmentsStore } from "./interfaces/IAssessmentsStore";

type AssessmentCreateForm = Parameters<
  AssessmentApiInterface["createAssessment"]
>[0]["assessmentForm"];
type AssessmentUpdateForm = Parameters<
  AssessmentApiInterface["updateAssessmentV2"]
>[0]["assessmentUpdate"];

export class AssessmentsStore
  extends PollableStoreBase<AssessmentV2Summary[]>
  implements IAssessmentsStore
{
  private assessments: AssessmentV2Summary[] = [];
  private assessmentDetails = new Map<string, AssessmentV2>();
  private api: AssessmentApiInterface;
  private deletedAssessmentIds = new Set<string>();
  private hasLoadedAssessments = false;

  constructor(api: AssessmentApiInterface) {
    super();
    this.api = api;
  }

  get hasLoaded(): boolean {
    return this.hasLoadedAssessments;
  }

  async list(
    sourceId?: string,
    initOverrides?: RequestInit | InitOverrideFunction,
  ): Promise<AssessmentV2Summary[]> {
    const response = await this.api.listAssessmentsV2({}, initOverrides);
    // The current assessment API lists every assessment. Keep source filtering
    // in the store so callers can still request one source.
    const rawAssessments = sourceId
      ? response.filter((assessment) => assessment.sourceId === sourceId)
      : response;

    // Clean up the deleted IDs cache: if an ID is marked as deleted but no longer
    // appears in the server response, the backend has confirmed the deletion.
    // Only do this for unfiltered responses to avoid clearing the cache when
    // the server returns a source-filtered subset.
    if (!sourceId) {
      const serverIds = new Set(rawAssessments.map((a) => a.id));
      this.deletedAssessmentIds.forEach((deletedId) => {
        if (!serverIds.has(deletedId)) {
          this.deletedAssessmentIds.delete(deletedId);
        }
      });
    }

    // Filter out recently deleted assessments that the backend hasn't processed yet
    const filtered = rawAssessments.filter(
      (a) => !this.deletedAssessmentIds.has(a.id),
    );

    this.assessments = filtered;

    if (!sourceId) {
      const serverIds = new Set(filtered.map((assessment) => assessment.id));
      this.assessmentDetails = new Map(
        [...this.assessmentDetails].filter(([id]) => serverIds.has(id)),
      );
    }

    if (!sourceId) {
      this.hasLoadedAssessments = true;
    }

    this.notify();
    return this.assessments;
  }

  getById(id: string): AssessmentV2Summary | undefined {
    return this.assessments.find((assessment) => assessment.id === id);
  }

  getDetailsSnapshot(): ReadonlyMap<string, AssessmentV2> {
    return this.assessmentDetails;
  }

  async get(
    id: string,
    initOverrides?: RequestInit | InitOverrideFunction,
  ): Promise<AssessmentV2> {
    let assessment: AssessmentV2;
    try {
      assessment = await this.api.getAssessmentV2({ id }, initOverrides);
    } catch (err) {
      throw await parseApiError(err, "Failed to fetch assessment");
    }
    this.cacheAssessmentDetail(id, assessment);
    this.notify();
    return assessment;
  }

  async getVcenter(
    id: string,
    vid: string,
    initOverrides?: RequestInit | InitOverrideFunction,
  ): Promise<AssessmentVCenterV2> {
    try {
      return await this.api.getVcenter({ id, vid }, initOverrides);
    } catch (err) {
      throw await parseApiError(err, "Failed to fetch vCenter inventory");
    }
  }

  async getSubsetGroupInventory(
    id: string,
    gid: string,
    initOverrides?: RequestInit | InitOverrideFunction,
  ): Promise<AssessmentGroup> {
    try {
      return await this.api.getSubsetGroupInventory({ id, gid }, initOverrides);
    } catch (err) {
      throw await parseApiError(err, "Failed to fetch group inventory");
    }
  }

  async getVcenterCluster(
    id: string,
    vid: string,
    cid: string,
    initOverrides?: RequestInit | InitOverrideFunction,
  ): Promise<InventoryData> {
    try {
      return await this.api.getVcenterCluster({ id, vid, cid }, initOverrides);
    } catch (err) {
      throw await parseApiError(err, "Failed to fetch cluster inventory");
    }
  }

  async getVcenterClusterAsInventoryV2(
    id: string,
    vid: string,
    cid: string,
    initOverrides?: RequestInit | InitOverrideFunction,
  ): Promise<InventoryV2> {
    try {
      const data = await this.getVcenterCluster(id, vid, cid, initOverrides);
      return { id: cid, data };
    } catch (err) {
      throw await parseApiError(err, "Failed to fetch cluster inventory");
    }
  }

  async create(
    assessmentForm: AssessmentCreateForm,
    initOverrides?: RequestInit | InitOverrideFunction,
  ): Promise<AssessmentV2> {
    let created;
    try {
      created = await this.api.createAssessment(
        { assessmentForm },
        initOverrides,
      );
    } catch (err) {
      throw await parseApiError(err, "Failed to create assessment");
    }
    if (created.id) {
      this.cacheAssessmentDetail(created.id, created);
    }
    this.notify();
    return created;
  }

  async update(
    id: string,
    assessmentUpdate: AssessmentUpdateForm,
    initOverrides?: RequestInit | InitOverrideFunction,
  ): Promise<AssessmentV2> {
    let updated;
    try {
      updated = await this.api.updateAssessmentV2(
        { id, assessmentUpdate },
        initOverrides,
      );
    } catch (err) {
      throw await parseApiError(err, "Failed to update assessment");
    }
    const updatedId = updated.id ?? id;
    const updatedName = updated.name ?? assessmentUpdate.name;
    if (updatedName !== undefined) {
      this.assessments = this.assessments.map((assessment) =>
        assessment.id === updatedId
          ? { ...assessment, name: updatedName }
          : assessment,
      );
    }
    this.cacheAssessmentDetail(updatedId, updated);
    this.notify();
    return updated;
  }

  async remove(
    id: string,
    initOverrides?: RequestInit | InitOverrideFunction,
  ): Promise<AssessmentV2Summary> {
    const deletedAssessment = this.assessments.find((a) => a.id === id);
    if (!deletedAssessment) {
      throw new Error(`Assessment ${id} not found in local state`);
    }

    try {
      await this.api.deleteAssessment({ id }, initOverrides);
    } catch (error) {
      throw await parseApiError(error, "Failed to delete assessment");
    }

    // Track this ID as deleted to prevent it from reappearing if backend is slow
    this.deletedAssessmentIds.add(id);

    // Optimistic update: remove from local state immediately for instant UI feedback
    this.assessments = this.assessments.filter(
      (assessment) => assessment.id !== id,
    );
    this.assessmentDetails = new Map(this.assessmentDetails);
    this.assessmentDetails.delete(id);
    this.notify();

    // Refresh from server in background to ensure consistency. This doesn't block
    // the UI from closing the modal. The list() method will filter out any items
    // in deletedAssessmentIds, preventing the deleted item from reappearing.
    void this.list(undefined, initOverrides).catch((err) => {
      console.error("Background refresh after delete failed:", err);
    });

    return deletedAssessment;
  }

  async share(
    id: string,
    initOverrides?: RequestInit | InitOverrideFunction,
  ): Promise<AssessmentV2Summary> {
    try {
      await this.api.shareAssessment({ id }, initOverrides);
    } catch (err) {
      throw await parseApiError(err, "Failed to share assessment");
    }
    // Fetch the updated assessment to get the sharedBy information
    return this.list(undefined, initOverrides).then((listed) => {
      const assessment = listed.find((entry) => entry.id === id);
      if (!assessment) {
        throw new Error(`Assessment ${id} not found after share`);
      }
      return assessment;
    });
  }

  async unshare(
    id: string,
    initOverrides?: RequestInit | InitOverrideFunction,
  ): Promise<AssessmentV2Summary> {
    try {
      await this.api.unshareAssessment({ id }, initOverrides);
    } catch (err) {
      throw await parseApiError(err, "Failed to unshare assessment");
    }
    // Fetch the updated assessment to clear the sharing information
    return this.list(undefined, initOverrides).then((listed) => {
      const assessment = listed.find((entry) => entry.id === id);
      if (!assessment) {
        throw new Error(`Assessment ${id} not found after unshare`);
      }
      return assessment;
    });
  }

  async getEnhancementData(
    id: string,
    initOverrides?: RequestInit | InitOverrideFunction,
  ): Promise<EnhancementData | null> {
    try {
      return await this.api.getAssessmentEnhancementData({ id }, initOverrides);
    } catch (err) {
      if (err instanceof ResponseError && err.response.status === 404) {
        return null;
      }
      throw await parseApiError(
        err,
        "Failed to load manual environment details",
      );
    }
  }

  async saveEnhancementData(
    id: string,
    enhancementDataRequest: EnhancementDataRequest,
    initOverrides?: RequestInit | InitOverrideFunction,
  ): Promise<EnhancementData> {
    try {
      return await this.api.saveAssessmentEnhancementData(
        { id, enhancementDataRequest },
        initOverrides,
      );
    } catch (err) {
      throw await parseApiError(
        err,
        "Failed to save manual environment details",
      );
    }
  }

  calculateAssessmentClusterRequirements(
    requestParameters: CalculateAssessmentClusterRequirementsRequest,
    initOverrides?: RequestInit | InitOverrideFunction,
  ) {
    return this.api.calculateAssessmentClusterRequirements(
      requestParameters,
      initOverrides,
    );
  }

  getAssessmentClusterRequirementsStoredInput(
    requestParameters: GetAssessmentClusterRequirementsStoredInputRequest,
    initOverrides?: RequestInit | InitOverrideFunction,
  ) {
    return this.api.getAssessmentClusterRequirementsStoredInput(
      requestParameters,
      initOverrides,
    );
  }

  calculateMigrationEstimation(
    requestParameters: CalculateMigrationEstimationRequest,
    initOverrides?: RequestInit | InitOverrideFunction,
  ) {
    return this.api.calculateMigrationEstimation(
      requestParameters,
      initOverrides,
    );
  }

  calculateComplexityEstimation(
    requestParameters: CalculateMigrationComplexityRequest,
    initOverrides?: RequestInit | InitOverrideFunction,
  ) {
    return this.api.calculateMigrationComplexity(
      requestParameters,
      initOverrides,
    );
  }

  calculateEstimationByComplexity(
    requestParameters: CalculateMigrationEstimationByComplexityRequest,
    initOverrides?: RequestInit | InitOverrideFunction,
  ) {
    return this.api.calculateMigrationEstimationByComplexity(
      requestParameters,
      initOverrides,
    );
  }

  async calculateCostEstimation(
    requestParameters: CalculateCostEstimationRequest,
    initOverrides?: RequestInit,
  ): Promise<CostEstimationResponse> {
    try {
      // Access SDK configuration to use basePath and middleware
      // AssessmentApi extends BaseAPI which has a protected configuration property
      const apiWithConfig = this.api as unknown as {
        configuration: Configuration;
      };
      const config = apiWithConfig.configuration;
      const middleware: Middleware[] = config.middleware || [];
      const fetchApi = config.fetchApi || fetch;

      const basePath =
        process.env.MIGRATION_PLANNER_COST_ESTIMATION_API_BASE_URL;
      const url = `${basePath}/v1/cost-estimation`;

      // Prepare request configuration
      let init: RequestInit = {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(requestParameters),
      };

      // Apply initOverrides if provided (only RequestInit, not function overrides)
      if (initOverrides && typeof initOverrides !== "function") {
        init = { ...init, ...initOverrides };
      }

      // Apply middleware (auth headers) using SDK's middleware chain
      let requestContext = {
        fetch: (url: string, init?: RequestInit) => fetchApi(url, init),
        url,
        init,
      };
      for (const mw of middleware) {
        if (mw.pre) {
          const result = await mw.pre(requestContext);
          if (result) {
            requestContext = { ...requestContext, ...result };
          }
        }
      }

      const response = await requestContext.fetch(
        requestContext.url,
        requestContext.init,
      );

      if (!response.ok) {
        const errorData = (await response.json().catch(() => ({}))) as {
          message?: string;
        };
        throw new ResponseError(response, errorData.message);
      }

      return (await response.json()) as CostEstimationResponse;
    } catch (err) {
      throw await parseApiError(err, "Failed to calculate cost estimation");
    }
  }

  override getSnapshot(): AssessmentV2Summary[] {
    return this.assessments;
  }

  private cacheAssessmentDetail(id: string, assessment: AssessmentV2): void {
    this.assessmentDetails = new Map(this.assessmentDetails);
    this.assessmentDetails.set(id, assessment);
  }

  protected override async poll(signal: AbortSignal): Promise<void> {
    await this.list(undefined, { signal });
  }
}
