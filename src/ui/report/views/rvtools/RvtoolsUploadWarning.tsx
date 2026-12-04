import { css } from "@emotion/css";
import {
  Alert,
  AlertActionCloseButton,
  Button,
  Content,
  ContentVariants,
  Stack,
  StackItem,
} from "@patternfly/react-core";
import { PlusCircleIcon } from "@patternfly/react-icons";
import { Table, Tbody, Td, Th, Thead, Tr } from "@patternfly/react-table";
import React, { useState } from "react";

import type { RvtoolsFileUploadResult } from "../../../../data/stores/JobsStore";

const errorTextStyle = css`
  color: var(--pf-t--global--text--color--status--danger--default);
  word-break: break-word;
`;

export type RvtoolsUploadWarningProps = {
  failures: RvtoolsFileUploadResult[];
  onAddRvtoolsFiles: () => void;
};

export const RvtoolsUploadWarning: React.FC<RvtoolsUploadWarningProps> = ({
  failures,
  onAddRvtoolsFiles,
}) => {
  const [isDismissed, setIsDismissed] = useState(false);

  if (isDismissed || failures.length === 0) {
    return null;
  }

  return (
    <Alert
      variant="danger"
      isInline
      title="Some RVTools files couldn't be processed."
      actionClose={
        <AlertActionCloseButton onClose={() => setIsDismissed(true)} />
      }
    >
      <Stack hasGutter>
        <StackItem>
          <Content component={ContentVariants.p}>
            Files with errors were excluded from this upload.
          </Content>
        </StackItem>
        <StackItem>
          <Table aria-label="Failed RVTools uploads" variant="compact">
            <Thead>
              <Tr>
                <Th modifier="wrap">File</Th>
                <Th modifier="wrap">Error</Th>
              </Tr>
            </Thead>
            <Tbody>
              {failures.map((failure) => (
                <Tr key={`${failure.fileName}:${failure.fileSize}`}>
                  <Td dataLabel="File" modifier="breakWord">
                    {failure.fileName}
                  </Td>
                  <Td dataLabel="Error" modifier="breakWord">
                    <span className={errorTextStyle}>
                      {failure.errorMessage}
                    </span>
                  </Td>
                </Tr>
              ))}
            </Tbody>
          </Table>
        </StackItem>
        <StackItem>
          <Button
            variant="secondary"
            icon={<PlusCircleIcon aria-hidden />}
            onClick={onAddRvtoolsFiles}
          >
            Add RVTools files
          </Button>
        </StackItem>
      </Stack>
    </Alert>
  );
};

RvtoolsUploadWarning.displayName = "RvtoolsUploadFailuresWarning";
