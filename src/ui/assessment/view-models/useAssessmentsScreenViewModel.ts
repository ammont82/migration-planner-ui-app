import { useInjection } from "@openshift-migration-advisor/ioc";
import type {
  AssessmentV2,
  AssessmentV2Summary,
} from "@openshift-migration-advisor/planner-sdk";
import { useState, useSyncExternalStore } from "react";
import { useAsyncFn, useMount, useUnmount } from "react-use";

import { Symbols } from "../../../config/Dependencies";
import type { IAssessmentsStore } from "../../../data/stores/interfaces/IAssessmentsStore";
import { DEFAULT_POLLING_DELAY } from "../../../lib/mvvm/PollableStore";

export interface AssessmentsScreenViewModel {
  assessments: AssessmentV2Summary[];
  assessmentDetails: ReadonlyMap<string, AssessmentV2>;
  isLoading: boolean;
  hasInitialLoad: boolean;
}

export const useAssessmentsScreenViewModel = (): AssessmentsScreenViewModel => {
  const assessmentsStore = useInjection<IAssessmentsStore>(
    Symbols.AssessmentsStore,
  );
  const assessments = useSyncExternalStore(
    assessmentsStore.subscribe.bind(assessmentsStore),
    assessmentsStore.getSnapshot.bind(assessmentsStore),
  );
  const assessmentDetails = useSyncExternalStore(
    assessmentsStore.subscribe.bind(assessmentsStore),
    assessmentsStore.getDetailsSnapshot.bind(assessmentsStore),
  );

  const [hasInitialLoad, setHasInitialLoad] = useState(
    assessmentsStore.hasLoaded,
  );

  const [fetchState, fetchAssessments] = useAsyncFn(
    async () => {
      try {
        return await assessmentsStore.list();
      } finally {
        setHasInitialLoad(true);
      }
    },
    [assessmentsStore],
    { loading: !assessmentsStore.hasLoaded },
  );

  useMount(() => {
    if (!assessmentsStore.hasLoaded) {
      void fetchAssessments();
    }
    assessmentsStore.startPolling(DEFAULT_POLLING_DELAY);
  });

  useUnmount(() => {
    assessmentsStore.stopPolling();
  });

  return {
    assessments,
    assessmentDetails,
    isLoading: fetchState.loading,
    hasInitialLoad,
  };
};
