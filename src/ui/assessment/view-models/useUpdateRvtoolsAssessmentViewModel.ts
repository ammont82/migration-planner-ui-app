import { useInjection } from "@openshift-migration-advisor/ioc";
import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
} from "react";
import { useAsyncFn } from "react-use";

import { Symbols } from "../../../config/Dependencies";
import type { IAssessmentsStore } from "../../../data/stores/interfaces/IAssessmentsStore";
import type { IJobsStore } from "../../../data/stores/interfaces/IJobsStore";
import {
  JOB_POLLING_INTERVAL,
  TERMINAL_JOB_STATUSES,
} from "../../../data/stores/JobsStore";
import { getFileKey } from "../rvtools/fileKey";
import { formatRvtoolsBackendErrorMessage } from "../rvtools/formatters";
import { getRVToolsFileUploadProgress } from "../rvtools/jobProgress";
import type { FileStatus } from "../rvtools/types";
import type { UpdateRvtoolsAssessmentFormValues } from "../views/create-rvtools/types";

export interface UpdateRVToolsAssessmentViewModel {
  isOpen: boolean;
  openRVtoolAssessmentModal: () => void;
  closeRVtoolAssessmentModal: () => void;
  onSubmit: (payload: UpdateRvtoolsAssessmentFormValues) => void;
  onCancel: () => void;
  onClearError: () => void;
  onFileRemoved: (file: File) => void;
  isLoading: boolean;
  hasError: boolean;
  errorMessage?: string;
  filesStatusByKey: Record<string, FileStatus>;
  successMessage: string | null;
  dismissSuccess: () => void;
}

const SUCCESS_MESSAGE =
  "RVTools files were added. Report metrics have been updated.";

export const useUpdateRVToolsAssessmentViewModel = (
  assessmentId: string | undefined,
): UpdateRVToolsAssessmentViewModel => {
  const assessmentsStore = useInjection<IAssessmentsStore>(
    Symbols.AssessmentsStore,
  );
  const jobsStore = useInjection<IJobsStore>(Symbols.JobsStore);
  const jobState = useSyncExternalStore(
    jobsStore.subscribe.bind(jobsStore),
    jobsStore.getSnapshot.bind(jobsStore),
  );
  const [isOpen, setIsOpen] = useState(false);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const [submitState, submit] = useAsyncFn(
    async ({ files: selectedFiles }: UpdateRvtoolsAssessmentFormValues) => {
      if (!assessmentId) {
        throw new Error("The assessment could not be identified.");
      }
      const job = await jobsStore.appendRvtoolsToAssessment(
        assessmentId,
        selectedFiles,
      );
      if (job) {
        jobsStore.startPolling(JOB_POLLING_INTERVAL);
      }
    },
    [jobsStore, assessmentId],
  );

  const isJobProcessing = Boolean(
    jobState.currentJob &&
    !TERMINAL_JOB_STATUSES.includes(jobState.currentJob.status),
  );
  const isLoading =
    jobState.isCreating ||
    (jobState.currentJob === null && submitState.loading) ||
    isJobProcessing;

  const onSubmit = useCallback(
    (payload: UpdateRvtoolsAssessmentFormValues): void => {
      jobsStore.stopPolling();
      jobsStore.reset();
      setSuccessMessage(null);
      void submit(payload);
    },
    [jobsStore, submit],
  );

  const openRVtoolAssessmentModal = useCallback((): void => {
    if (!isLoading) {
      jobsStore.stopPolling();
      jobsStore.reset();
    }
    setIsOpen(true);
  }, [isLoading, jobsStore]);

  const closeRVtoolAssessmentModal = useCallback((): void => {
    setIsOpen(false);
  }, []);

  const onCancel = useCallback((): void => {
    void jobsStore.cancelRVToolsJob();
    closeRVtoolAssessmentModal();
  }, [jobsStore, closeRVtoolAssessmentModal]);

  const dismissSuccess = useCallback((): void => {
    setSuccessMessage(null);
  }, []);

  const onClearError = useCallback((): void => {
    jobsStore.clearCreateError();
  }, [jobsStore]);

  const onFileRemoved = useCallback(
    (file: File): void => {
      jobsStore.removeRvtoolsUploadResult(file.name, file.size);
    },
    [jobsStore],
  );

  const filesStatusByKey = useMemo((): Record<string, FileStatus> => {
    return Object.fromEntries(
      (jobState.rvtoolsUpload?.results ?? []).map(
        (result): [string, FileStatus] => {
          const fileStatus: FileStatus = {
            fileName: result.fileName,
            fileSize: result.fileSize,
            status: result.status,
            progress: getRVToolsFileUploadProgress(
              result.status,
              jobState.currentJob?.status,
            ),
            errorMessage: result.errorMessage
              ? formatRvtoolsBackendErrorMessage(result.errorMessage)
              : undefined,
          };
          return [
            getFileKey(fileStatus.fileName, fileStatus.fileSize),
            fileStatus,
          ];
        },
      ),
    );
  }, [jobState.currentJob, jobState.rvtoolsUpload]);

  const hasInvalidFile = Object.values(filesStatusByKey).some(
    (fileStatus) => fileStatus.status === "invalid",
  );
  const errorMessage =
    jobState.createError && !hasInvalidFile
      ? jobState.createError.message
      : undefined;
  const hasError = Boolean(errorMessage);

  const refreshAfterAppend = useCallback(async () => {
    if (!assessmentId) {
      return;
    }

    try {
      await assessmentsStore.get(assessmentId);
    } catch (e) {
      console.error(e);
    }
  }, [assessmentId, assessmentsStore]);

  useEffect(() => {
    const { currentJob } = jobState;

    if (!currentJob) return;

    if (!TERMINAL_JOB_STATUSES.includes(currentJob.status)) {
      return;
    }

    jobsStore.stopPolling();

    const jobHasError =
      currentJob.status === "cancelled" || currentJob.status === "failed";
    if (jobHasError) {
      return;
    }

    const results = jobState.rvtoolsUpload?.results ?? [];
    const isFullSuccess = results.every((result) => result.status === "valid");

    const handleJobCompletion = async () => {
      await refreshAfterAppend();
      if (isFullSuccess) {
        setSuccessMessage(SUCCESS_MESSAGE);
      }
      closeRVtoolAssessmentModal();
    };

    void handleJobCompletion();
  }, [jobState, jobsStore, closeRVtoolAssessmentModal, refreshAfterAppend]);

  return {
    isOpen,
    openRVtoolAssessmentModal,
    closeRVtoolAssessmentModal,
    onCancel,
    onSubmit,
    onClearError,
    onFileRemoved,
    isLoading,
    hasError,
    errorMessage,
    filesStatusByKey,
    successMessage,
    dismissSuccess,
  };
};
