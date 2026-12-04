import {
  JobStatus,
  ResponseError,
} from "@openshift-migration-advisor/planner-sdk";

/**
 * Parses an error from an API response, attempting to extract a meaningful message.
 * Handles ResponseError instances by parsing the response body as JSON if possible.
 *
 * @param err - The error to parse (can be ResponseError, Error, or unknown)
 * @param fallbackMessage - Default message to use if error parsing fails
 * @returns A normalized Error object with an appropriate message
 */
export async function parseApiError(
  err: unknown,
  fallbackMessage = "An error occurred",
): Promise<Error> {
  if (err instanceof ResponseError) {
    try {
      const responseText = await err.response.text();
      let message = responseText;

      try {
        const parsed: unknown = JSON.parse(responseText);
        if (
          parsed !== null &&
          typeof parsed === "object" &&
          "message" in parsed &&
          typeof (parsed as Record<string, unknown>).message === "string"
        ) {
          message = (parsed as Record<string, unknown>).message as string;
        }
      } catch {
        // Not JSON, use the raw text
      }

      return new Error(message || err.message);
    } catch {
      return new Error(err.message);
    }
  }

  if (err instanceof Error) {
    return err;
  }

  return new Error(fallbackMessage);
}

/**
 * Returns `true` when the error message indicates a name-related validation
 * failure from the backend (duplicate name or invalid characters).
 */
export const isNameError = (error: Error | null): boolean => {
  if (!error) return false;
  const msg = error.message || "";
  return (
    /assessment with name .* already exists/i.test(msg) ||
    /provided name.+invalid/i.test(msg)
  );
};

type CreateRvtoolsJobState = {
  createError?: Error;
  currentJob: {
    assessmentId?: string;
    error?: string;
    status?: JobStatus;
  } | null;
  rvtoolsUpload?: {
    results: Array<{ errorMessage?: string }>;
  };
};

type CreateRvtoolsErrorMessageArgs = {
  jobState: CreateRvtoolsJobState;
  hasInvalidFile: boolean;
};

export const getCreateRvtoolsErrorMessage = ({
  jobState,
  hasInvalidFile,
}: CreateRvtoolsErrorMessageArgs): string | undefined => {
  const { createError, currentJob, rvtoolsUpload } = jobState;
  const uploadNameErrorMessage = rvtoolsUpload?.results.find(
    (result) =>
      result.errorMessage && isNameError(new Error(result.errorMessage)),
  )?.errorMessage;

  if (createError && isNameError(createError)) {
    return createError.message;
  }

  if (uploadNameErrorMessage) {
    return uploadNameErrorMessage;
  }

  if (currentJob?.error && isNameError(new Error(currentJob.error))) {
    return currentJob.error;
  }

  if (currentJob?.status === JobStatus.Failed && !currentJob.assessmentId) {
    const failureMessage =
      currentJob.error?.trim() || "One or more files could not be processed";
    const normalizedFailureMessage = failureMessage.replace(/[.!?]+$/, "");
    return [
      "No assessment was created.",
      `${normalizedFailureMessage}.`,
      "Review the file errors below, replace the failed files, and try again.",
    ].join(" ");
  }

  if (createError && !hasInvalidFile) {
    return createError.message;
  }

  return undefined;
};
