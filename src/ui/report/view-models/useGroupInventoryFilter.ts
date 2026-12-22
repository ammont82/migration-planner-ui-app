import type {
  AssessmentGroup,
  GroupSummary,
  Inventory,
} from "@openshift-migration-advisor/planner-sdk";
import { useCallback, useMemo, useState } from "react";

import {
  type ReportInventorySource,
  resolveActiveInventory,
  resolveEffectiveGroupId,
} from "../helpers/groupInventoryFilter";
import {
  buildGroupViewModel,
  fromGroupOptionId,
  type GroupViewModel,
} from "../helpers/groupViewModel";

export interface GroupInventoryFilterState {
  selectedGroupId: string;
  groupView: GroupViewModel;
  activeInventory: ReportInventorySource | undefined;
  isGroupSelectOpen: boolean;
  setIsGroupSelectOpen: (open: boolean) => void;
  selectGroup: (groupId: string) => void;
  handleGroupSelect: (
    event: React.MouseEvent<Element, MouseEvent> | undefined,
    value: string | number | undefined,
  ) => void;
}

export const useGroupInventoryFilter = ({
  groupSummaries,
  loadedGroupDetail,
  resolveLoadedGroup,
  fullInventory,
  onGroupChange,
}: {
  groupSummaries: GroupSummary[];
  loadedGroupDetail?:
    { groupId: string; response: AssessmentGroup } | undefined;
  resolveLoadedGroup?: (groupId: string) => AssessmentGroup | undefined;
  fullInventory: Inventory | ReportInventorySource | undefined;
  onGroupChange?: () => void;
}): GroupInventoryFilterState => {
  const [userSelectedGroupId, setUserSelectedGroupId] = useState<string | null>(
    null,
  );
  const [isGroupSelectOpen, setIsGroupSelectOpen] = useState(false);

  const selectedGroupId = useMemo(
    () => resolveEffectiveGroupId(userSelectedGroupId, groupSummaries),
    [userSelectedGroupId, groupSummaries],
  );

  const loadedGroup = useMemo(() => {
    if (selectedGroupId === "all") {
      return undefined;
    }
    if (loadedGroupDetail?.groupId === selectedGroupId) {
      return loadedGroupDetail.response;
    }
    return resolveLoadedGroup?.(selectedGroupId);
  }, [loadedGroupDetail, resolveLoadedGroup, selectedGroupId]);

  const groupVmCountById = useMemo(
    () =>
      loadedGroup && selectedGroupId !== "all"
        ? { [selectedGroupId]: loadedGroup.data.data.vms?.total }
        : undefined,
    [loadedGroup, selectedGroupId],
  );

  const groupView = useMemo(
    () =>
      buildGroupViewModel({
        groupSummaries,
        groupVmCountById,
        selectedGroupId,
        labelMode: "viewing-group",
      }),
    [groupSummaries, groupVmCountById, selectedGroupId],
  );

  const activeInventory = useMemo(
    () => resolveActiveInventory(selectedGroupId, loadedGroup, fullInventory),
    [selectedGroupId, loadedGroup, fullInventory],
  );

  const selectGroup = useCallback(
    (groupId: string) => {
      setUserSelectedGroupId(groupId);
      onGroupChange?.();
      setIsGroupSelectOpen(false);
    },
    [onGroupChange],
  );

  const handleGroupSelect = useCallback(
    (
      _event: React.MouseEvent<Element, MouseEvent> | undefined,
      value: string | number | undefined,
    ) => {
      if (value == null) {
        return;
      }
      selectGroup(fromGroupOptionId(String(value)));
    },
    [selectGroup],
  );

  return {
    selectedGroupId,
    groupView,
    activeInventory,
    isGroupSelectOpen,
    setIsGroupSelectOpen,
    selectGroup,
    handleGroupSelect,
  };
};
