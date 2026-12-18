import { useInjection } from "@openshift-migration-advisor/ioc";
import { useSyncExternalStore } from "react";

import { Symbols } from "../../../config/Dependencies";
import type { IJobsStore } from "../../../data/stores/interfaces/IJobsStore";
import type { RvtoolsFileUploadResult } from "../../../data/stores/JobsStore";
import { getRvtoolsUploadFailures } from "../helpers/getRvtoolsUploadFailures";

export interface RvtoolsUploadWarningViewModel {
  failures: RvtoolsFileUploadResult[];
  isVisible: boolean;
  dismiss: () => void;
}

export const useRvtoolsUploadWarningViewModel =
  (): RvtoolsUploadWarningViewModel => {
    const jobsStore = useInjection<IJobsStore>(Symbols.JobsStore);
    const jobState = useSyncExternalStore(
      jobsStore.subscribe.bind(jobsStore),
      jobsStore.getSnapshot.bind(jobsStore),
    );
    const failures = getRvtoolsUploadFailures(jobState.rvtoolsUpload?.results);

    return {
      failures,
      isVisible: failures.length > 0,
      dismiss: () => jobsStore.clearRvtoolsUploadResults(),
    };
  };
