import type { RecommendationToolId } from "@openshift-migration-advisor/shared-components";
import React, { useState } from "react";

import { useIsPartner } from "../../../hooks/useIdentity";
import type {
  SizingPdfData,
  SizingPdfExportScope,
} from "../helpers/clusterSizingPdfExport";
import { hasClusterResourcesForExport } from "../helpers/reportExportEligibility";
import { sizingWorkloadStamp } from "../helpers/sizingWorkloadStamp";
import type { UseClusterSizingWizardOptions } from "../view-models/RecommendationToolOptions";
import type { ReportDisplay } from "../view-models/useReportPageViewModel2";
import MigrationRecommendations from "./migration-recommendations/MigrationRecommendations";

interface RecommendationsTabContentProps {
  assessmentId?: string;
  reportDisplay: ReportDisplay;
  sizingClusterId: string;
  sizingPdfExportScope?: SizingPdfExportScope;
  recommendationToolOptions?: UseClusterSizingWizardOptions;
  onSizingCalculated?: (data: SizingPdfData) => void;
}

export const RecommendationsTabContent: React.FC<
  RecommendationsTabContentProps
> = ({
  assessmentId,
  reportDisplay,
  sizingClusterId,
  sizingPdfExportScope,
  recommendationToolOptions,
  onSizingCalculated,
}) => {
  const { inventory, scope } = reportDisplay;
  const clusterId = sizingClusterId;
  const clusterName = scope === "cluster" ? clusterId : "All vSphere clusters";
  const isPartner = useIsPartner();
  const [selectedRecommendationTool, setSelectedRecommendationTool] =
    useState<RecommendationToolId | null>(null);
  const canUseRecommendationTools = (inventory?.data.vms.total ?? 0) > 0;
  const canShowClusterRecommendations = hasClusterResourcesForExport(
    inventory?.data.infra,
    inventory?.data.vms,
  );

  return (
    <MigrationRecommendations
      selectedTool={selectedRecommendationTool}
      onSelectTool={setSelectedRecommendationTool}
      onBack={() => setSelectedRecommendationTool(null)}
      isAggregateView={scope !== "cluster"}
      areToolsDisabled={!canUseRecommendationTools}
      canOpenArchitecture={canShowClusterRecommendations}
      isPartner={isPartner}
      assessmentId={assessmentId || ""}
      clusterId={clusterId}
      clusterName={clusterName}
      options={recommendationToolOptions}
      onCalculated={
        onSizingCalculated
          ? (result, formValues) => {
              onSizingCalculated({
                result,
                formValues,
                clusterName,
                clusterId,
                exportScope: sizingPdfExportScope,
                workloadStamp:
                  scope === "cluster"
                    ? sizingWorkloadStamp(inventory)
                    : undefined,
              });
            }
          : undefined
      }
    />
  );
};

RecommendationsTabContent.displayName = "RecommandationsTabContent";
