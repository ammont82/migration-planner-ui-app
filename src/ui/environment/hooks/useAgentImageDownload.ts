import { useCallback, useState } from "react";

import { parseApiError } from "../../../lib/common/ErrorParser";
import { useEnvironmentPage } from "../view-models/EnvironmentPageContext";

const triggerBrowserDownload = (url: string, filename: string): void => {
  const anchor = document.createElement("a");
  anchor.download = filename;
  anchor.href = url;
  anchor.click();
  anchor.remove();
};

export const useAgentImageDownload = (): {
  downloadAgentImage: (sourceId: string, sourceName: string) => Promise<void>;
  isDownloading: boolean;
  downloadingSourceId: string | null;
  downloadError: string | null;
  downloadErrorSourceId: string | null;
  clearDownloadError: () => void;
} => {
  const vm = useEnvironmentPage();
  const [isDownloading, setIsDownloading] = useState(false);
  const [downloadingSourceId, setDownloadingSourceId] = useState<string | null>(
    null,
  );
  const [downloadError, setDownloadError] = useState<string | null>(null);
  const [downloadErrorSourceId, setDownloadErrorSourceId] = useState<
    string | null
  >(null);

  const clearDownloadError = useCallback(() => {
    setDownloadError(null);
    setDownloadErrorSourceId(null);
  }, []);

  const downloadAgentImage = useCallback(
    async (sourceId: string, sourceName: string) => {
      setIsDownloading(true);
      setDownloadingSourceId(sourceId);
      setDownloadError(null);
      setDownloadErrorSourceId(null);
      try {
        const url = await vm.fetchAgentImageDownloadUrl(sourceId);
        const safeName = sourceName.trim() || "appliance";
        triggerBrowserDownload(url, `${safeName}-update.tar`);
      } catch (error) {
        const parsed = await parseApiError(
          error,
          "Failed to download the appliance update image.",
        );
        setDownloadError(parsed.message);
        setDownloadErrorSourceId(sourceId);
      } finally {
        setIsDownloading(false);
        setDownloadingSourceId(null);
      }
    },
    [vm],
  );

  return {
    downloadAgentImage,
    isDownloading,
    downloadingSourceId,
    downloadError,
    downloadErrorSourceId,
    clearDownloadError,
  };
};
