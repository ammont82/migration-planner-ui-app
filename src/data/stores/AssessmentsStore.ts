import {
  type AssessmentApiInterface,
  type AssessmentVCenterV2,
  type AssessmentV2Summary,
  type CalculateAssessmentClusterRequirementsRequest,
  type CalculateMigrationComplexityRequest,
  type CalculateMigrationEstimationByComplexityRequest,
  type CalculateMigrationEstimationRequest,
  type EnhancementData,
  type EnhancementDataRequest,
  type GetAssessmentClusterRequirementsStoredInputRequest,
  type InventoryData,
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
  type AssessmentModel,
  createAssessmentModelFromSummary,
  createAssessmentModelFromV2,
} from "../../models/AssessmentModel";
import {
  type AssessmentModelMetadata,
  mergeAssessmentMetadata,
  metadataFromModel,
  metadataFromSummary,
} from "../../models/assessmentV2Adapters";
import {
  type CalculateCostEstimationRequest,
  type CostEstimationResponse,
} from "../../models/CostEstimationModel";
import { mergeListedAssessmentPreservingSubsetInventories } from "../../models/mergeListedAssessmentSubsetInventories";
import type { IAssessmentsStore } from "./interfaces/IAssessmentsStore";

type AssessmentCreateForm = Parameters<
  AssessmentApiInterface["createAssessment"]
>[0]["assessmentForm"];
type AssessmentUpdateForm = Parameters<
  AssessmentApiInterface["updateAssessmentV2"]
>[0]["assessmentUpdate"];

const toAssessmentModel = (
  summary: AssessmentV2Summary,
  existing?: AssessmentModel,
): AssessmentModel => {
  if (!existing?.v2Data) {
    return createAssessmentModelFromSummary(summary);
  }
  return createAssessmentModelFromV2(
    {
      id: summary.id,
      name: summary.name,
      data: existing.v2Data,
      vcenters: existing.vcenters ?? [],
      groupsInventories: existing.snapshots[0]?.subsetInventories,
    },
    metadataFromSummary(summary),
  );
};

export class AssessmentsStore
  extends PollableStoreBase<AssessmentModel[]>
  implements IAssessmentsStore
{
  private assessments: AssessmentModel[] = [];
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
  ): Promise<AssessmentModel[]> {
    const response = await this.api.listAssessmentsV2({}, initOverrides);
    const listedAssessments = response.map((summary) => {
      const existing = this.assessments.find((a) => a.id === summary.id);
      if (existing?.v2Data) {
        return toAssessmentModel(summary, existing);
      }
      return createAssessmentModelFromSummary(summary);
    });
    // The current assessment API lists every assessment. Keep source filtering
    // in the store so callers can still request one source.
    const rawAssessments = sourceId
      ? listedAssessments.filter(
          (assessment) => assessment.sourceId === sourceId,
        )
      : listedAssessments;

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

    this.assessments = filtered.map((incoming) => {
      const existing = this.assessments.find(
        (assessment) => assessment.id === incoming.id,
      );
      if (!existing) {
        return incoming;
      }
      return mergeListedAssessmentPreservingSubsetInventories(
        incoming,
        existing,
      );
    });

    if (!sourceId) {
      this.hasLoadedAssessments = true;
    }

    this.notify();
    return this.assessments;
  }

  getById(id: string): AssessmentModel | undefined {
    return this.assessments.find((assessment) => assessment.id === id);
  }

  /**
   * GET v2 omits list-only fields (e.g. `sourceType`). After create, the
   * assessment may not be in the store yet; resolve metadata from list summary.
   */
  private async resolveMetadataForGet(
    id: string,
    existing: AssessmentModel | undefined,
    initOverrides?: RequestInit | InitOverrideFunction,
  ): Promise<AssessmentModelMetadata | undefined> {
    const fromExisting = existing ? metadataFromModel(existing) : undefined;
    if (fromExisting?.sourceType) {
      return fromExisting;
    }
    try {
      const summaries = await this.api.listAssessmentsV2({}, initOverrides);
      const summary = summaries.find((entry) => entry.id === id);
      if (summary) {
        return mergeAssessmentMetadata(
          fromExisting,
          metadataFromSummary(summary),
        );
      }
    } catch {
      // Report can still render with partial metadata if list fails.
    }
    return fromExisting;
  }

  async get(
    id: string,
    initOverrides?: RequestInit | InitOverrideFunction,
  ): Promise<AssessmentModel> {
    let raw;
    try {
      raw = await this.api.getAssessmentV2({ id }, initOverrides);
    } catch (err) {
      throw await parseApiError(err, "Failed to fetch assessment");
    }
    const existing = this.getById(id);
    const metadata = await this.resolveMetadataForGet(
      id,
      existing,
      initOverrides,
    );
    const model = createAssessmentModelFromV2(raw, metadata);
    const existingIndex = this.assessments.findIndex(
      (assessment) => assessment.id === model.id,
    );
    if (existingIndex >= 0) {
      this.assessments = this.assessments.map((assessment) =>
        assessment.id === model.id ? model : assessment,
      );
    } else {
      this.assessments = [...this.assessments, model];
    }
    this.notify();
    return model;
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

  async create(
    assessmentForm: AssessmentCreateForm,
    initOverrides?: RequestInit | InitOverrideFunction,
  ): Promise<AssessmentModel> {
    let created;
    try {
      created = await this.api.createAssessment(
        { assessmentForm },
        initOverrides,
      );
    } catch (err) {
      throw await parseApiError(err, "Failed to create assessment");
    }
    const model = createAssessmentModelFromV2(created, {
      name: assessmentForm.name,
      sourceType: assessmentForm.sourceType,
      sourceId: assessmentForm.sourceId,
    });
    this.assessments = [...this.assessments, model];
    this.notify();
    return model;
  }

  async update(
    id: string,
    assessmentUpdate: AssessmentUpdateForm,
    initOverrides?: RequestInit | InitOverrideFunction,
  ): Promise<AssessmentModel> {
    let updated;
    try {
      updated = await this.api.updateAssessmentV2(
        { id, assessmentUpdate },
        initOverrides,
      );
    } catch (err) {
      throw await parseApiError(err, "Failed to update assessment");
    }
    const model = createAssessmentModelFromV2(updated, {
      ...this.getById(id),
      name: assessmentUpdate.name ?? this.getById(id)?.name,
    });
    this.assessments = this.assessments.map((assessment) =>
      assessment.id === model.id ? model : assessment,
    );
    this.notify();
    return model;
  }

  async remove(
    id: string,
    initOverrides?: RequestInit | InitOverrideFunction,
  ): Promise<AssessmentModel> {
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
  ): Promise<AssessmentModel> {
    try {
      await this.api.shareAssessment({ id }, initOverrides);
    } catch (err) {
      throw await parseApiError(err, "Failed to share assessment");
    }
    // Fetch the updated assessment to get the sharedBy information
    return this.list(undefined, initOverrides).then((listed) => {
      const model = listed.find((entry) => entry.id === id);
      if (!model) {
        throw new Error(`Assessment ${id} not found after share`);
      }
      return model;
    });
  }

  async unshare(
    id: string,
    initOverrides?: RequestInit | InitOverrideFunction,
  ): Promise<AssessmentModel> {
    try {
      await this.api.unshareAssessment({ id }, initOverrides);
    } catch (err) {
      throw await parseApiError(err, "Failed to unshare assessment");
    }
    // Fetch the updated assessment to clear the sharing information
    return this.list(undefined, initOverrides).then((listed) => {
      const model = listed.find((entry) => entry.id === id);
      if (!model) {
        throw new Error(`Assessment ${id} not found after unshare`);
      }
      return model;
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

  override getSnapshot(): AssessmentModel[] {
    return this.assessments;
  }

  protected override async poll(signal: AbortSignal): Promise<void> {
    await this.list(undefined, { signal });
  }
}
