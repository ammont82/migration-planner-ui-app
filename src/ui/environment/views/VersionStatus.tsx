import { css } from "@emotion/css";
import {
  Alert,
  Button,
  Content,
  Icon,
  Popover,
  Split,
  SplitItem,
  Stack,
  StackItem,
} from "@patternfly/react-core";
import {
  RhUiAttentionBellFillIcon,
  RhUiCheckCircleIcon,
  RhUiInformationFillIcon,
  RhUiWarningFillIcon,
} from "@patternfly/react-icons";
import { t_global_color_status_success_default as globalSuccessColor } from "@patternfly/react-tokens/dist/js/t_global_color_status_success_default";
import { t_global_icon_color_status_info_default as globalInfoColor } from "@patternfly/react-tokens/dist/js/t_global_icon_color_status_info_default";
import { t_global_text_color_status_warning_default as globalTextWarningColor } from "@patternfly/react-tokens/dist/js/t_global_text_color_status_warning_default";
import React, { useCallback, useState } from "react";

import { themePopoverFlyoutProps } from "../../../lib/patternfly/flyoutAppendTo";
import { OVASetUpInstructions } from "../../core/components/OVASetUpInstructions";
import {
  AGENT_LABEL_DOWNLOAD_PENDING,
  AGENT_LABEL_OUTDATED,
  AGENT_LABEL_UP_TO_DATE,
  AGENT_LABEL_UPDATE_AVAILABLE,
  AGENT_VERSION_NOT_AVAILABLE,
  type AgentVersionStatusInput,
  formatApplianceVersionForDisplay,
  formatImageDownloadedLabel,
  formatUpdateAvailabilitySummary,
  getAgentVersionCellStatus,
  getAgentVersionDisplayLabel,
} from "../helpers/versionStatusLogic";
import { useApplianceVersionViewModel } from "../view-models/useApplianceVersionViewModel";

const APPLIANCE_SOFTWARE_UPDATES_HELP =
  "Open your discovery appliance and upload the image on the Software Updates page.";

const APPLIANCE_CONNECTED_UPDATE_HELP =
  "To update, open your discovery appliance and go to the Software Updates page.";

const rowGap = css`
  gap: 0.5rem;
  align-items: center;
`;

const defaultLabelStyle = css`
  color: var(--pf-t--global--text--color--regular);
`;

const popoverLinkLabelStyle = css`
  && {
    padding: 0;
    min-width: auto;
    text-decoration: none;
    color: var(--pf-t--global--text--color--link--default);

    &:hover {
      color: var(--pf-t--global--text--color--link--hover);
      text-decoration: none;
    }
  }
`;

const sectionActionsStyle = css`
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem 1rem;
  align-items: center;
`;

type StatusIconVariant = "success" | "warning" | "info" | "update";

const StatusIcon: React.FC<{ variant: StatusIconVariant }> = ({ variant }) => {
  switch (variant) {
    case "success":
      return (
        <Icon size="md" isInline>
          <RhUiCheckCircleIcon color={globalSuccessColor.var} />
        </Icon>
      );
    case "warning":
      return (
        <Icon size="md" isInline>
          <RhUiWarningFillIcon color={globalTextWarningColor.var} />
        </Icon>
      );
    case "update":
      return (
        <Icon size="md" isInline>
          <RhUiAttentionBellFillIcon color={globalInfoColor.var} />
        </Icon>
      );
    case "info":
    default:
      return (
        <Icon size="md" isInline>
          <RhUiInformationFillIcon color={globalInfoColor.var} />
        </Icon>
      );
  }
};

const VersionStatusRow: React.FC<{
  icon: StatusIconVariant;
  children: React.ReactNode;
}> = ({ icon, children }) => (
  <Split hasGutter className={rowGap}>
    <SplitItem>
      <StatusIcon variant={icon} />
    </SplitItem>
    <SplitItem>{children}</SplitItem>
  </Split>
);

type PopoverActionsProps = {
  isDownloadingUpdate?: boolean;
  downloadUpdateError?: string | null;
  onDownloadUpdate?: () => void;
  onDownloadOva?: () => void;
};

const OvaDeploymentInstructionsLink: React.FC = () => (
  <Popover
    {...themePopoverFlyoutProps}
    aria-label="OVA set up instructions"
    headerContent="OVA set up instructions"
    headerComponent="h3"
    bodyContent={<OVASetUpInstructions />}
    minWidth="600px"
  >
    <Button variant="link" isInline>
      View deployment instructions
    </Button>
  </Popover>
);

const DownloadUpdateImageLink: React.FC<
  PopoverActionsProps & { buttonLabel: string }
> = ({
  onDownloadUpdate,
  isDownloadingUpdate = false,
  downloadUpdateError,
  buttonLabel,
}) => {
  if (!onDownloadUpdate) {
    return null;
  }
  return (
    <Stack hasGutter>
      {downloadUpdateError ? (
        <StackItem>
          <Alert variant="danger" title={downloadUpdateError} isInline />
        </StackItem>
      ) : null}
      <StackItem>
        <Button
          variant="link"
          isInline
          isLoading={isDownloadingUpdate}
          isDisabled={isDownloadingUpdate}
          onClick={onDownloadUpdate}
        >
          {buttonLabel}
        </Button>
      </StackItem>
    </Stack>
  );
};

type StatusPopoverBodyProps = {
  closePopover: () => void;
};

type StatusWithPopoverProps = {
  icon: StatusIconVariant;
  label: string;
  headerContent: string;
  body: React.ReactNode | ((props: StatusPopoverBodyProps) => React.ReactNode);
};

const StatusWithPopover: React.FC<StatusWithPopoverProps> = ({
  icon,
  label,
  headerContent,
  body,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const closePopover = useCallback(() => setIsOpen(false), []);
  const bodyContent =
    typeof body === "function" ? body({ closePopover }) : body;

  return (
    <VersionStatusRow icon={icon}>
      <Popover
        {...themePopoverFlyoutProps}
        aria-label={headerContent}
        headerContent={headerContent}
        headerComponent="h2"
        bodyContent={bodyContent}
        minWidth="480px"
        isVisible={isOpen}
        shouldClose={closePopover}
        hideOnOutsideClick
        showClose
      >
        <Button
          variant="link"
          isInline
          className={popoverLinkLabelStyle}
          onClick={() => setIsOpen((open) => !open)}
        >
          {label}
        </Button>
      </Popover>
    </VersionStatusRow>
  );
};

const DownloadPending: React.FC = () => (
  <StatusWithPopover
    icon="info"
    label={AGENT_LABEL_DOWNLOAD_PENDING}
    headerContent="Install the OVA in your vCenter"
    body={<OVASetUpInstructions />}
  />
);

const ImageDownloaded: React.FC<
  { downloadedVersion?: string | null } & PopoverActionsProps
> = ({
  downloadedVersion,
  onDownloadUpdate,
  isDownloadingUpdate,
  downloadUpdateError,
  onDownloadOva,
}) => {
  const label = formatImageDownloadedLabel(downloadedVersion);
  const versionDisplay = downloadedVersion
    ? formatApplianceVersionForDisplay(downloadedVersion)
    : null;

  return (
    <StatusWithPopover
      icon="info"
      label={label}
      headerContent="Image downloaded"
      body={
        <Stack hasGutter>
          <StackItem>
            <strong>To update an existing appliance:</strong>{" "}
            {versionDisplay
              ? `Update image version ${versionDisplay} has been downloaded. ${APPLIANCE_SOFTWARE_UPDATES_HELP}`
              : APPLIANCE_SOFTWARE_UPDATES_HELP}
          </StackItem>
          <StackItem>
            <DownloadUpdateImageLink
              onDownloadUpdate={onDownloadUpdate}
              isDownloadingUpdate={isDownloadingUpdate}
              downloadUpdateError={downloadUpdateError}
              buttonLabel="Download update image again"
            />
          </StackItem>
          <StackItem>
            <strong>Haven&apos;t deployed an appliance yet?</strong> Generate an
            updated OVA, then deploy it in your virtualization environment.
          </StackItem>
          <StackItem className={sectionActionsStyle}>
            {onDownloadOva ? (
              <Button variant="link" isInline onClick={onDownloadOva}>
                Download OVA
              </Button>
            ) : null}
            <OvaDeploymentInstructionsLink />
          </StackItem>
        </Stack>
      }
    />
  );
};

const UpdateAvailableConnected: React.FC<{ warning: string }> = ({
  warning,
}) => (
  <StatusWithPopover
    icon="update"
    label={AGENT_LABEL_UPDATE_AVAILABLE}
    headerContent="Appliance update available"
    body={
      <Stack hasGutter>
        <StackItem>{warning}</StackItem>
        <StackItem>
          <Content component="p">{APPLIANCE_CONNECTED_UPDATE_HELP}</Content>
        </StackItem>
      </Stack>
    }
  />
);

const UpdateAvailableDisconnected: React.FC<
  {
    warning: string;
    lastDownloadedVersion?: string | null;
  } & PopoverActionsProps
> = ({
  warning,
  lastDownloadedVersion,
  onDownloadUpdate,
  isDownloadingUpdate,
  downloadUpdateError,
}) => {
  const { displayVersion: servedVersion } = useApplianceVersionViewModel();
  const versionSummary =
    formatUpdateAvailabilitySummary(
      servedVersion !== "Unknown" ? servedVersion : null,
      lastDownloadedVersion,
    ) ?? warning;

  return (
    <StatusWithPopover
      icon="update"
      label={AGENT_LABEL_UPDATE_AVAILABLE}
      headerContent="Appliance update available"
      body={
        <Stack hasGutter>
          <StackItem>{versionSummary}</StackItem>
          <StackItem>
            <Stack hasGutter>
              <StackItem>
                <strong>For an existing appliance:</strong> Download the update
                image, transfer it to the appliance, and upload it on the
                Software updates page.
              </StackItem>
              <StackItem>
                <DownloadUpdateImageLink
                  onDownloadUpdate={onDownloadUpdate}
                  isDownloadingUpdate={isDownloadingUpdate}
                  downloadUpdateError={downloadUpdateError}
                  buttonLabel="Download update image"
                />
              </StackItem>
            </Stack>
          </StackItem>
          <StackItem>
            <Stack hasGutter>
              <StackItem>
                <strong>For a new appliance:</strong> Generate a new OVA, then
                deploy it in your virtualization environment.
              </StackItem>
              <StackItem>
                <OvaDeploymentInstructionsLink />
              </StackItem>
            </Stack>
          </StackItem>
        </Stack>
      }
    />
  );
};

const GenerateOvaAction: React.FC<{ onGenerateNewOva?: () => void }> = ({
  onGenerateNewOva,
}) => {
  if (!onGenerateNewOva) {
    return null;
  }
  return (
    <Stack hasGutter>
      <StackItem>
        <Popover
          {...themePopoverFlyoutProps}
          aria-label="OVA set up instructions"
          headerContent="OVA set up instructions"
          headerComponent="h3"
          bodyContent={<OVASetUpInstructions />}
          minWidth="600px"
        >
          <Button variant="link" isInline>
            View instructions
          </Button>
        </Popover>
      </StackItem>
      <StackItem>
        <Button variant="primary" onClick={onGenerateNewOva}>
          Generate new OVA file
        </Button>
      </StackItem>
    </Stack>
  );
};

const OutdatedStatus: React.FC<
  { warning: string; disconnected: boolean } & PopoverActionsProps
> = ({ warning, disconnected, onDownloadOva }) => (
  <StatusWithPopover
    icon="warning"
    label={AGENT_LABEL_OUTDATED}
    headerContent={
      disconnected
        ? "The downloaded OVA file is outdated"
        : "Appliance is outdated"
    }
    body={({ closePopover }) => (
      <Stack hasGutter>
        <StackItem>{warning}</StackItem>
        <GenerateOvaAction
          onGenerateNewOva={
            onDownloadOva
              ? () => {
                  closePopover();
                  onDownloadOva();
                }
              : undefined
          }
        />
      </Stack>
    )}
  />
);

type VersionStatusProps = AgentVersionStatusInput & {
  onDownloadAgentImage?: () => void;
  isDownloadingAgentImage?: boolean;
  agentImageDownloadError?: string | null;
  onDownloadOva?: () => void;
};

export const VersionStatus: React.FC<VersionStatusProps> = (props) => {
  const cellStatus = getAgentVersionCellStatus(props);
  const disconnected =
    props.displayStatus === "not-connected" && !props.isUploadedManually;

  switch (cellStatus) {
    case "download-pending":
      return <DownloadPending />;
    case "image-downloaded":
      return (
        <ImageDownloaded
          downloadedVersion={props.agentVersion}
          onDownloadUpdate={props.onDownloadAgentImage}
          isDownloadingUpdate={props.isDownloadingAgentImage}
          downloadUpdateError={props.agentImageDownloadError}
          onDownloadOva={props.onDownloadOva}
        />
      );
    case "not-available":
      return (
        <span className={defaultLabelStyle}>{AGENT_VERSION_NOT_AVAILABLE}</span>
      );
    case "up-to-date":
      return (
        <VersionStatusRow icon="success">
          <span className={defaultLabelStyle}>{AGENT_LABEL_UP_TO_DATE}</span>
        </VersionStatusRow>
      );
    case "update-available":
      return disconnected ? (
        <UpdateAvailableDisconnected
          warning={props.agentVersionWarning!}
          lastDownloadedVersion={props.agentVersion}
          onDownloadUpdate={props.onDownloadAgentImage}
          isDownloadingUpdate={props.isDownloadingAgentImage}
          downloadUpdateError={props.agentImageDownloadError}
          onDownloadOva={props.onDownloadOva}
        />
      ) : (
        <UpdateAvailableConnected warning={props.agentVersionWarning!} />
      );
    case "outdated":
      return (
        <OutdatedStatus
          warning={props.agentVersionWarning!}
          disconnected={disconnected}
          onDownloadOva={props.onDownloadOva}
        />
      );
    default:
      return (
        <VersionStatusRow icon="success">
          <span className={defaultLabelStyle}>
            {getAgentVersionDisplayLabel(props)}
          </span>
        </VersionStatusRow>
      );
  }
};
