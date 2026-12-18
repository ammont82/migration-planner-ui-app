import { Flex, FlexItem, Truncate } from "@patternfly/react-core";
import {
  RhUiConnectedIcon,
  RhUiDocumentIcon,
  RhUiUploadIcon,
} from "@patternfly/react-icons";
import React from "react";

import { getAssessmentSourceLabel } from "../helpers/assessmentSource";

export interface AssessmentSourceDisplayProps {
  sourceType?: string;
}

const sourceTypeIcon = (sourceType: string | undefined): React.ReactElement => {
  const normalized = (sourceType ?? "").toLowerCase();
  switch (normalized) {
    case "rvtools":
      return <RhUiDocumentIcon />;
    case "inventory":
      return <RhUiUploadIcon />;
    case "source":
      return <RhUiConnectedIcon />;
    default:
      return <RhUiConnectedIcon />;
  }
};

export const AssessmentSourceDisplay: React.FC<
  AssessmentSourceDisplayProps
> = ({ sourceType }) => {
  const label = getAssessmentSourceLabel(sourceType ?? "");

  return (
    <Flex
      alignItems={{ default: "alignItemsCenter" }}
      gap={{ default: "gapXs" }}
    >
      <FlexItem>{sourceTypeIcon(sourceType)}</FlexItem>
      <FlexItem>
        <Truncate content={label} />
      </FlexItem>
    </Flex>
  );
};

AssessmentSourceDisplay.displayName = "AssessmentSourceDisplay";
