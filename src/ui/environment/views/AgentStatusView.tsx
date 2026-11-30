import type { Agent } from "@openshift-migration-advisor/planner-sdk";
import {
  Button,
  Content,
  Icon,
  Popover,
  Spinner,
  Split,
  SplitItem,
} from "@patternfly/react-core";
import {
  RhUiCheckCircleIcon,
  RhUiDisconnectedIcon,
  RhUiErrorFillIcon,
  RhUiInformationFillIcon,
  RhUiQuestionMarkCircleIcon,
} from "@patternfly/react-icons";
import { t_global_color_status_success_default as globalSuccessColor100 } from "@patternfly/react-tokens/dist/js/t_global_color_status_success_default";
import { t_global_icon_color_status_danger_default as globalDangerColor200 } from "@patternfly/react-tokens/dist/js/t_global_icon_color_status_danger_default";
import { t_global_icon_color_status_info_default as globalInfoColor100 } from "@patternfly/react-tokens/dist/js/t_global_icon_color_status_info_default";
import React, { useMemo } from "react";
import { Link } from "react-router-dom";

import { formatAssessmentDateTime } from "../../../lib/common/Time";
import { themePopoverFlyoutProps } from "../../../lib/patternfly/flyoutAppendTo";
import { OVASetUpInstructions } from "../../core/components/OVASetUpInstructions";
import { safeExternalUrl } from "../../core/utils/urlValidation";
import { getDiscoveryVmStatusLabel } from "../helpers/discoveryVmStatus";

const StatusInfoWaitingForCredentials: React.FC<{
  credentialUrl?: Agent["credentialUrl"];
}> = ({ credentialUrl }) => {
  const safeUrl = safeExternalUrl(credentialUrl);

  return (
    <>
      <Content>
        <Content component="p">
          Click the link below to connect the Discovery Environment to your
          VMware environment.
        </Content>
      </Content>
      {safeUrl && (
        <Link to={safeUrl} target="_blank">
          {safeUrl}
        </Link>
      )}
    </>
  );
};

type AgentStatusViewProps = {
  status: Agent["status"];
  statusInfo?: Agent["statusInfo"];
  credentialUrl?: Agent["credentialUrl"];
  uploadedManually?: boolean;
  updatedAt?: string | Date;
  disableInteractions?: boolean;
};

export function AgentStatusView({
  status,
  statusInfo,
  credentialUrl,
  uploadedManually,
  updatedAt,
  disableInteractions,
}: AgentStatusViewProps) {
  const statusView = useMemo(() => {
    const text = getDiscoveryVmStatusLabel(status, uploadedManually);

    switch (status) {
      case "not-connected":
        return {
          icon: uploadedManually ? (
            <Icon size="md" isInline>
              <RhUiCheckCircleIcon color={globalSuccessColor100.var} />
            </Icon>
          ) : (
            <Icon isInline>
              <RhUiDisconnectedIcon />
            </Icon>
          ),
          text,
        };
      case "waiting-for-credentials":
        return {
          icon: (
            <Icon size="md" isInline>
              <RhUiInformationFillIcon color={globalInfoColor100.var} />
            </Icon>
          ),
          text,
        };
      case "gathering-initial-inventory":
        return {
          icon: (
            <Icon size="md" isInline>
              <Spinner />
            </Icon>
          ),
          text,
        };
      case "error":
        return {
          icon: (
            <Icon size="md" isInline>
              <RhUiErrorFillIcon color={globalDangerColor200.var} />
            </Icon>
          ),
          text,
        };
      case "up-to-date":
        return {
          icon: (
            <Icon size="md" isInline>
              <RhUiCheckCircleIcon color={globalSuccessColor100.var} />
            </Icon>
          ),
          text,
        };
      case "source-gone":
        return {
          icon: (
            <Icon isInline>
              <RhUiDisconnectedIcon />
            </Icon>
          ),
          text,
        };
    }
  }, [status, uploadedManually]);

  if (disableInteractions) {
    return (
      <Split hasGutter style={{ gap: "0.66rem" }}>
        <SplitItem>{statusView && statusView.icon}</SplitItem>
        <SplitItem>{statusView && statusView.text}</SplitItem>
      </Split>
    );
  }

  const hasStatusInfo = !!(statusInfo && String(statusInfo).trim());
  const isWaitingForCredentials = status === "waiting-for-credentials";
  const isNotConnected = status === "not-connected" && !uploadedManually;

  return (
    <Split hasGutter style={{ gap: "0.66rem" }}>
      <SplitItem>{statusView && statusView.icon}</SplitItem>
      <SplitItem>
        {isWaitingForCredentials ||
        uploadedManually ||
        (hasStatusInfo &&
          status !== "not-connected" &&
          status !== "up-to-date") ? (
          <Popover
            {...themePopoverFlyoutProps}
            aria-label={statusView && statusView.text}
            headerContent={statusView && statusView.text}
            headerComponent="h1"
            bodyContent={
              statusView && statusView.text === "Waiting for credentials" ? (
                <StatusInfoWaitingForCredentials
                  credentialUrl={credentialUrl}
                />
              ) : uploadedManually && !statusInfo ? (
                <Content>
                  <Content component="p">{`Last updated via inventory file on ${formatAssessmentDateTime(updatedAt)}`}</Content>
                </Content>
              ) : (
                <Content>
                  <Content component="p">{statusInfo}</Content>
                </Content>
              )
            }
          >
            <Button variant="link" isInline style={{ textDecoration: "none" }}>
              {statusView && statusView.text}
            </Button>
          </Popover>
        ) : (
          statusView && statusView.text
        )}
      </SplitItem>
      {isNotConnected && (
        <SplitItem>
          <Popover
            {...themePopoverFlyoutProps}
            aria-label="Setup instructions"
            headerContent="Setup instructions"
            headerComponent="h2"
            bodyContent={<OVASetUpInstructions />}
            minWidth="600px"
          >
            <Button
              variant="plain"
              aria-label="More info for not connected status"
              style={{ padding: 0, minWidth: "auto" }}
            >
              <Icon isInline>
                <RhUiQuestionMarkCircleIcon color={globalInfoColor100.var} />
              </Icon>
            </Button>
          </Popover>
        </SplitItem>
      )}
    </Split>
  );
}

AgentStatusView.displayName = "AgentStatusView";
