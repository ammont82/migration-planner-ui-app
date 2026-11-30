import { Alert, Button, Stack, StackItem } from "@patternfly/react-core";
import React from "react";
import { Navigate } from "react-router-dom";

import { LoadingSpinner } from "../../core/components/LoadingSpinner";
import { useHomeLandingRedirectViewModel } from "../view-models/useHomeLandingRedirectViewModel";

export const HomeLandingRedirect: React.FC = () => {
  const vm = useHomeLandingRedirectViewModel();

  if (vm.isLoading) return <LoadingSpinner />;

  if (vm.error) {
    return (
      <Stack hasGutter>
        <StackItem>
          <Alert isInline variant="danger" title="Failed to load assessments">
            {vm.error.message || "An unexpected error occurred."}
          </Alert>
        </StackItem>
        <StackItem>
          <Button variant="primary" onClick={vm.retry}>
            Retry
          </Button>
        </StackItem>
      </Stack>
    );
  }

  if (!vm.destination) return <LoadingSpinner />;

  return <Navigate to={vm.destination} replace />;
};

HomeLandingRedirect.displayName = "HomeLandingRedirect";
