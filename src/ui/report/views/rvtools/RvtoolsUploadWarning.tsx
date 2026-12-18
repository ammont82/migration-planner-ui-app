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
import React from "react";

import { useRvtoolsUploadWarningViewModel } from "../../view-models/useRvtoolsUploadWarningViewModel";

const errorTextStyle = css`
  color: var(--pf-t--global--text--color--status--danger--default);
  word-break: break-word;
`;

export type RvtoolsUploadWarningProps = {
  onAddRvtoolsFiles: () => void;
};

export const RvtoolsUploadWarning: React.FC<RvtoolsUploadWarningProps> = ({
  onAddRvtoolsFiles,
}) => {
  const vm = useRvtoolsUploadWarningViewModel();

  if (!vm.isVisible) {
    return null;
  }

  return (
    <StackItem>
      <Alert
        variant="danger"
        isInline
        title="Some RVTools files couldn't be processed."
        actionClose={<AlertActionCloseButton onClose={vm.dismiss} />}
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
                {vm.failures.map((failure) => (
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
    </StackItem>
  );
};

RvtoolsUploadWarning.displayName = "RvtoolsUploadFailuresWarning";
