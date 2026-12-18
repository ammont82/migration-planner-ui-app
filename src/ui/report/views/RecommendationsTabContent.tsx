import type { RecommendationToolId } from "@openshift-migration-advisor/shared-components";
import React, { useState } from "react";

import { useIsPartner } from "../../../hooks/useIdentity";
import { hasClusterResourcesForExport } from "../helpers/reportExportEligibility";
import type { ReportDisplay } from "../view-models/useReportPageViewModel2";
import MigrationRecommendations from "./migration-recommendations/MigrationRecommendations";

interface RecommendationsTabContentProps {
  assessmentId?: string;
  reportDisplay: ReportDisplay;
}

export const RecommendationsTabContent: React.FC<
  RecommendationsTabContentProps
> = ({ assessmentId, reportDisplay }) => {
  const { inventory, scope } = reportDisplay;
  const clusterId = scope === "cluster" ? inventory.id : "all";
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
    />
  );
};

RecommendationsTabContent.displayName = "RecommandationsTabContent";
