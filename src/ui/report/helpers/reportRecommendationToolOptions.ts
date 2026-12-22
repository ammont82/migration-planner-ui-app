import type { UseClusterSizingWizardOptions } from "../view-models/RecommendationToolOptions";
import type { ReportDisplay } from "../view-models/useReportPageViewModel2";
import { sizingWorkloadFromInventory } from "./sizingWorkloadFromInventory";

export const buildReportRecommendationToolOptions = (
  assessmentSourceType: string | undefined,
  reportDisplay: ReportDisplay | undefined,
): UseClusterSizingWizardOptions | undefined => {
  if (
    !reportDisplay ||
    assessmentSourceType !== "rvtools" ||
    reportDisplay.scope !== "cluster"
  ) {
    return undefined;
  }
  const sizingWorkload = sizingWorkloadFromInventory(reportDisplay.inventory);
  return sizingWorkload ? { sizingWorkload } : undefined;
};
