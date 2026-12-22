import { useInjection } from "@openshift-migration-advisor/ioc";
import { useState } from "react";
import { useAsyncFn } from "react-use";

import { Symbols } from "../../../config/Dependencies";
import type { ISizingStore } from "../../../data/stores/interfaces/ISizingStore";
import { toApiClusterId } from "../helpers/clusterViewModel";
import {
  DEFAULT_FORM_VALUES,
  SMT_THREADS_MAX,
  SMT_THREADS_MIN,
  WORKER_NODE_PRESETS,
} from "../views/cluster-sizer/constants";
import type {
  ClusterRequirementsResponse,
  SizingFormValues,
} from "../views/cluster-sizer/types";
import {
  formValuesToRequest,
  standaloneResponseToClusterRequirementsResponse,
  workloadAndFormValuesToStandaloneRequest,
} from "../views/cluster-sizer/types";
import type { UseArchitectureToolOptions } from "./RecommendationToolOptions";
import {
  useAssessmentsStore,
  useCapturedOnce,
  useMappedAsyncError,
} from "./useRecommendationToolRuntime";

export interface ArchitectureToolViewModel {
  formValues: SizingFormValues;
  setFormValues: (v: SizingFormValues) => void;
  showWorkerNode: boolean;
  showControlPlane: boolean;
  showControlPlaneScheduling: boolean;
  showSmt: boolean;
  sizerOutput: ClusterRequirementsResponse | null;
  isCalculating: boolean;
  calculateError: Error | undefined;
  calculate: () => Promise<void>;
  isFormValid: boolean;
}

export const useArchitectureToolViewModel = (
  assessmentId: string,
  clusterId: string,
  options?: UseArchitectureToolOptions,
): ArchitectureToolViewModel => {
  const assessmentsStore = useAssessmentsStore();
  const sizingStore = useInjection<ISizingStore>(Symbols.SizingStore);
  const apiError = useMappedAsyncError();

  const initialValues = useCapturedOnce(() => ({
    formValues: options?.initialFormValues ?? DEFAULT_FORM_VALUES,
    sizerOutput: options?.initialSizerOutput ?? null,
    sizingWorkload: options?.sizingWorkload,
  }));

  const [formValues, setFormValues] = useState<SizingFormValues>(
    initialValues.formValues,
  );
  const [sizerOutput, setSizerOutput] =
    useState<ClusterRequirementsResponse | null>(initialValues.sizerOutput);

  const smtVisible =
    formValues.clusterMode === "full-ha" ||
    formValues.clusterMode === "hosted-control-plane";

  const hasSmtError =
    smtVisible &&
    formValues.smtEnabled &&
    (formValues.smtThreads < SMT_THREADS_MIN ||
      formValues.smtThreads > SMT_THREADS_MAX);

  const [calculateState, doCalculate] = useAsyncFn(async () => {
    if (hasSmtError) {
      return;
    }

    apiError.clear();
    const workerCpu =
      formValues.workerNodePreset !== "custom"
        ? WORKER_NODE_PRESETS[formValues.workerNodePreset].cpu
        : formValues.customCpu;
    const workerMemory =
      formValues.workerNodePreset !== "custom"
        ? WORKER_NODE_PRESETS[formValues.workerNodePreset].memoryGb
        : formValues.customMemoryGb;

    try {
      if (initialValues.sizingWorkload) {
        const standaloneClusterRequirementsRequest =
          workloadAndFormValuesToStandaloneRequest(
            initialValues.sizingWorkload,
            formValues,
            workerCpu,
            workerMemory,
          );
        const standaloneResult = await sizingStore.calculateClusterRequirements(
          {
            standaloneClusterRequirementsRequest,
          },
        );
        setSizerOutput(
          standaloneResponseToClusterRequirementsResponse(
            standaloneResult,
            initialValues.sizingWorkload,
          ),
        );
        return;
      }

      const clusterRequirementsRequest = formValuesToRequest(
        toApiClusterId(clusterId),
        formValues,
        workerCpu,
        workerMemory,
      );
      const result =
        await assessmentsStore.calculateAssessmentClusterRequirements({
          id: assessmentId,
          clusterRequirementsRequest,
        });
      setSizerOutput(result);
    } catch (err) {
      throw await apiError.capture(err, "Failed to calculate sizing");
    }
  }, [
    assessmentId,
    assessmentsStore,
    clusterId,
    formValues,
    hasSmtError,
    initialValues.sizingWorkload,
    sizingStore,
  ]);

  return {
    formValues,
    setFormValues,
    showWorkerNode:
      formValues.clusterMode === "full-ha" ||
      formValues.clusterMode === "hosted-control-plane",
    showControlPlane:
      formValues.clusterMode === "full-ha" ||
      formValues.clusterMode === "single-node" ||
      formValues.clusterMode === "compact",
    showControlPlaneScheduling: formValues.clusterMode === "full-ha",
    showSmt: smtVisible,
    sizerOutput,
    isCalculating: calculateState.loading,
    calculateError: apiError.resolve(calculateState.error),
    calculate: doCalculate,
    isFormValid: !hasSmtError,
  };
};
