import {
  Content,
  ContentVariants,
  MenuToggle,
  type MenuToggleElement,
  Select,
  SelectList,
  SelectOption,
  Stack,
  StackItem,
  Toolbar,
  ToolbarContent,
  ToolbarGroup,
  ToolbarItem,
} from "@patternfly/react-core";
import React, { useState } from "react";

import {
  formatReportScopeCounts,
  type ReportScopeCounts,
} from "../helpers/reportScopeSummary";

type Option = { id: string; label: string };

export interface ReportFilterBar2Props {
  filters: {
    filteredReportCounts: ReportScopeCounts;
    isGroupSelectVisible: boolean;
    isVCenterSelectVisible: boolean;
    isClusterSelectVisible: boolean;
    isClusterSelectDisable: boolean;
    selectedGroupOption: Option;
    groupOptions: Option[];
    onSelectGroupOption: (selectedGroupId: string) => void;
    selectedVCenterOption: Option;
    vCenterOptions: Option[];
    onSelectVCenterOption: (selectedVCenterId: string) => void;
    selectedClusterOption: Option;
    clusterOptions: Option[];
    onSelectClusterOption: (selectedClusterId: string) => void;
  };
}

export const ReportFilterBar2: React.FC<ReportFilterBar2Props> = ({
  filters,
}) => {
  const [isViewingGroupSelectOpen, setIsViewingGroupSelectOpen] =
    useState(false);
  const [isViewingVCenterSelectOpen, setIsViewingVCenterSelectOpen] =
    useState(false);
  const [isViewingClusterSelectOpen, setIsViewingClusterSelectOpen] =
    useState(false);
  const {
    isGroupSelectVisible,
    isVCenterSelectVisible,
    isClusterSelectVisible,
    isClusterSelectDisable,
    selectedGroupOption,
    groupOptions,
    onSelectGroupOption,
    selectedVCenterOption,
    vCenterOptions,
    onSelectVCenterOption,
    selectedClusterOption,
    clusterOptions,
    onSelectClusterOption,
  } = filters;
  return (
    <Stack>
      <StackItem>
        <Toolbar>
          <ToolbarContent>
            {isGroupSelectVisible && (
              <ToolbarItem>
                <Select
                  isScrollable
                  isOpen={isViewingGroupSelectOpen}
                  selected={selectedGroupOption.id}
                  onSelect={(_, selectedGroupId: string) => {
                    onSelectGroupOption(selectedGroupId);
                    setIsViewingGroupSelectOpen(false);
                  }}
                  onOpenChange={(isOpen: boolean) => {
                    setIsViewingGroupSelectOpen(isOpen);
                  }}
                  toggle={(toggleRef: React.Ref<MenuToggleElement>) => (
                    <MenuToggle
                      ref={toggleRef}
                      isExpanded={isViewingGroupSelectOpen}
                      onClick={() => {
                        setIsViewingGroupSelectOpen((isOpen) => !isOpen);
                      }}
                    >
                      {selectedGroupOption.label}
                    </MenuToggle>
                  )}
                >
                  <SelectList>
                    {groupOptions.map((option) => (
                      <SelectOption key={option.id} value={option.id}>
                        {option.label}
                      </SelectOption>
                    ))}
                  </SelectList>
                </Select>
              </ToolbarItem>
            )}
            {isGroupSelectVisible && isVCenterSelectVisible && (
              <ToolbarItem variant="separator" />
            )}
            <ToolbarGroup variant="filter-group">
              {isVCenterSelectVisible && (
                <ToolbarItem>
                  <Select
                    isScrollable
                    isOpen={isViewingVCenterSelectOpen}
                    selected={selectedVCenterOption.id}
                    onSelect={(_, selectedVCenterId: string) => {
                      onSelectVCenterOption(selectedVCenterId);
                      setIsViewingVCenterSelectOpen(false);
                    }}
                    onOpenChange={(isOpen: boolean) => {
                      setIsViewingVCenterSelectOpen(isOpen);
                    }}
                    toggle={(toggleRef: React.Ref<MenuToggleElement>) => (
                      <MenuToggle
                        ref={toggleRef}
                        isExpanded={isViewingVCenterSelectOpen}
                        onClick={() => {
                          setIsViewingVCenterSelectOpen((isOpen) => !isOpen);
                        }}
                      >
                        {selectedVCenterOption.label}
                      </MenuToggle>
                    )}
                  >
                    <SelectList>
                      {vCenterOptions.map((option) => (
                        <SelectOption key={option.id} value={option.id}>
                          {option.label}
                        </SelectOption>
                      ))}
                    </SelectList>
                  </Select>
                </ToolbarItem>
              )}
              {isClusterSelectVisible && (
                <ToolbarItem>
                  <Select
                    isScrollable
                    isOpen={isViewingClusterSelectOpen}
                    selected={selectedClusterOption.id}
                    onSelect={(_, selectedClusterId: string) => {
                      onSelectClusterOption(selectedClusterId);
                      setIsViewingClusterSelectOpen(false);
                    }}
                    onOpenChange={(isOpen: boolean) => {
                      setIsViewingClusterSelectOpen(isOpen);
                    }}
                    toggle={(toggleRef: React.Ref<MenuToggleElement>) => (
                      <MenuToggle
                        ref={toggleRef}
                        isExpanded={isViewingClusterSelectOpen}
                        onClick={() => {
                          setIsViewingClusterSelectOpen((isOpen) => !isOpen);
                        }}
                        isDisabled={isClusterSelectDisable}
                      >
                        {selectedClusterOption.label}
                      </MenuToggle>
                    )}
                  >
                    <SelectList>
                      {clusterOptions.map((option) => (
                        <SelectOption key={option.id} value={option.id}>
                          {option.label}
                        </SelectOption>
                      ))}
                    </SelectList>
                  </Select>
                </ToolbarItem>
              )}
            </ToolbarGroup>
          </ToolbarContent>
        </Toolbar>
      </StackItem>
      <StackItem>
        <Content component={ContentVariants.small}>
          {formatReportScopeCounts(filters.filteredReportCounts)}
        </Content>
      </StackItem>
    </Stack>
  );
};

ReportFilterBar2.displayName = "ReportFilterBar2";
