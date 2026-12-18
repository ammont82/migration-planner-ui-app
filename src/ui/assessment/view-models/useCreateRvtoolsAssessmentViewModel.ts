import { useInjection } from "@openshift-migration-advisor/ioc";
import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
} from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useAsyncFn } from "react-use";

import { Symbols } from "../../../config/Dependencies";
import type { IAssessmentsStore } from "../../../data/stores/interfaces/IAssessmentsStore";
import type { IJobsStore } from "../../../data/stores/interfaces/IJobsStore";
import {
  JOB_POLLING_INTERVAL,
  TERMINAL_JOB_STATUSES,
} from "../../../data/stores/JobsStore";
import {
  getCreateRvtoolsErrorMessage,
  isNameError,
} from "../../../lib/common/ErrorParser";
import { routes } from "../../../routing/Routes";
import { getFileKey } from "../rvtools/fileKey";
import { formatRvtoolsBackendErrorMessage } from "../rvtools/formatters";
import { getRVToolsFileUploadProgress } from "../rvtools/jobProgress";
import type { FileStatus } from "../rvtools/types";
import type {
  CreateRvtoolsAssessmentFormErrors,
  CreateRvtoolsAssessmentFormValues,
} from "../views/create-rvtools/types";

export interface CreateRVToolsAssessmentViewModel {
  isOpen: boolean;
  openRVtoolAssessmentModal: () => void;
  closeRVtoolAssessmentModal: () => void;
  onSubmit: (payload: CreateRvtoolsAssessmentFormValues) => void;
  validateForm: (
    values: CreateRvtoolsAssessmentFormValues,
  ) => Promise<CreateRvtoolsAssessmentFormErrors>;
  onCancel: () => void;
  onClearError: () => void;
  onFileRemoved: (file: File) => void;
  isLoading: boolean;
  hasError: boolean;
  errorMessage?: string;
  filesStatusByKey: Record<string, FileStatus>;
}

export const RVTOOL_MODAL_IS_OPEN_PARAM = "rvtoolsModalIsOpen";

export const useCreateRVToolsAssessmentViewModel =
  (): CreateRVToolsAssessmentViewModel => {
    const navigate = useNavigate();
    const [searchParams] = useSearchParams();
    const assessmentsStore = useInjection<IAssessmentsStore>(
      Symbols.AssessmentsStore,
    );
    const jobsStore = useInjection<IJobsStore>(Symbols.JobsStore);
    const jobState = useSyncExternalStore(
      jobsStore.subscribe.bind(jobsStore),
      jobsStore.getSnapshot.bind(jobsStore),
    );
    const [isOpen, setIsOpen] = useState(
      searchParams.has(RVTOOL_MODAL_IS_OPEN_PARAM),
    );

    const [submitState, submit] = useAsyncFn(
      async ({
        name,
        files: selectedFiles,
      }: CreateRvtoolsAssessmentFormValues) => {
        const job = await jobsStore.createRVToolsJob(name, selectedFiles);
        if (job) {
          jobsStore.startPolling(JOB_POLLING_INTERVAL);
        }
      },
      [jobsStore],
    );

    const isJobProcessing = Boolean(
      jobState.currentJob &&
      !TERMINAL_JOB_STATUSES.includes(jobState.currentJob.status),
    );
    const hasUnfinishedUploadFiles = Boolean(
      jobState.rvtoolsUpload?.results.some(
        (result) =>
          result.status === "pending" || result.status === "processing",
      ),
    );
    const isLoading =
      jobState.isCreating ||
      (jobState.currentJob === null && submitState.loading) ||
      isJobProcessing ||
      hasUnfinishedUploadFiles;

    const onSubmit = useCallback(
      (payload: CreateRvtoolsAssessmentFormValues): void => {
        jobsStore.stopPolling();
        jobsStore.reset();
        void submit(payload);
      },
      [jobsStore, submit],
    );

    const validateForm = useCallback(
      async ({
        name,
      }: CreateRvtoolsAssessmentFormValues): Promise<CreateRvtoolsAssessmentFormErrors> => {
        try {
          const assessments = await assessmentsStore.list();
          const hasOwnedName = assessments.some(
            (assessment) =>
              assessment.name === name.trim() && !assessment.sharing?.sharedBy,
          );
          return hasOwnedName
            ? { name: "An assessment with this name already exists." }
            : {};
        } catch {
          return {
            name: "Unable to verify the assessment name. Please try again.",
          };
        }
      },
      [assessmentsStore],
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
            const isFileNameError = Boolean(
              result.errorMessage &&
              isNameError(new Error(result.errorMessage)),
            );
            const status = isFileNameError ? "pending" : result.status;
            const fileStatus: FileStatus = {
              fileName: result.fileName,
              fileSize: result.fileSize,
              status,
              progress: getRVToolsFileUploadProgress(
                status,
                jobState.currentJob?.status,
              ),
              errorMessage:
                isFileNameError || !result.errorMessage
                  ? undefined
                  : formatRvtoolsBackendErrorMessage(result.errorMessage),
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
    const errorMessage = getCreateRvtoolsErrorMessage({
      jobState,
      hasInvalidFile,
    });
    const hasError = Boolean(errorMessage);

    useEffect(() => {
      const { currentJob } = jobState;

      if (!currentJob) return;

      if (!TERMINAL_JOB_STATUSES.includes(currentJob.status)) {
        return;
      }

      if (hasUnfinishedUploadFiles) {
        return;
      }

      jobsStore.stopPolling();

      const jobHasError =
        currentJob.status === "cancelled" || currentJob.status === "failed";
      if (jobHasError) {
        return;
      }

      if (currentJob.assessmentId === undefined) {
        return;
      }

      void navigate(routes.assessmentReport(currentJob.assessmentId));
    }, [hasUnfinishedUploadFiles, jobState, jobsStore, navigate]);

    return {
      isOpen,
      openRVtoolAssessmentModal,
      closeRVtoolAssessmentModal,
      onCancel,
      onSubmit,
      validateForm,
      onClearError,
      onFileRemoved,
      isLoading,
      hasError,
      errorMessage,
      filesStatusByKey,
    };
  };
