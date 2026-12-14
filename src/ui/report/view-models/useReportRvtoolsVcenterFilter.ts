import type {
  AssessmentSubsetInventory,
  SubResource,
} from "@openshift-migration-advisor/planner-sdk";
import { type MouseEvent, useCallback, useMemo, useState } from "react";

import {
  ALL_VMS_GROUP_ID,
  buildGroupViewModel,
  fromGroupOptionId,
  type GroupViewModel,
} from "../helpers/groupViewModel";
import {
  resolveRvtoolsEffectiveVcenterSubsetId,
  resolveRvtoolsScopedVcenterApiId,
  rvtoolsVcenterScopeInventories,
} from "../helpers/rvtoolsReportInventoryScope";

export const useReportRvtoolsVcenterFilter = ({
  assessmentId,
  assessmentSourceType,
  groupsInventories,
  assessmentVcenters,
  resetClusterSelection,
}: {
  assessmentId: string | undefined;
  assessmentSourceType: string | undefined;
  groupsInventories: AssessmentSubsetInventory[] | undefined;
  assessmentVcenters?: SubResource[];
  resetClusterSelection: () => void;
}): {
  rvtoolsSubsetInventories: AssessmentSubsetInventory[];
  rvtoolsEffectiveVcenterSubsetId: string;
  scopedVcenterApiId: string | undefined;
  rvtoolsVcenterFilterView: GroupViewModel;
  userSelectedRvtoolsVcenterSubsetId: string | null;
  selectRvtoolsVcenterSubset: (groupId: string) => void;
  handleVcenterSelect: (
    event: MouseEvent<Element, globalThis.MouseEvent> | undefined,
    value: string | number | undefined,
  ) => void;
  isVcenterSelectOpen: boolean;
  setVcenterSelectOpen: (open: boolean) => void;
} => {
  const [isVcenterSelectOpen, setVcenterSelectOpen] = useState(false);
  const rvtoolsSubsetInventories = useMemo(
    (): AssessmentSubsetInventory[] =>
      rvtoolsVcenterScopeInventories(
        assessmentSourceType,
        groupsInventories,
        assessmentVcenters,
      ),
    [assessmentSourceType, assessmentVcenters, groupsInventories],
  );

  const [
    userSelectedRvtoolsVcenterSubsetId,
    setUserSelectedRvtoolsVcenterSubsetId,
  ] = useState<string | null>(null);
  const [boundAssessmentId, setBoundAssessmentId] = useState(assessmentId);

  if (boundAssessmentId !== assessmentId) {
    setBoundAssessmentId(assessmentId);
    setUserSelectedRvtoolsVcenterSubsetId(null);
  }

  const rvtoolsEffectiveVcenterSubsetId = useMemo(
    () =>
      resolveRvtoolsEffectiveVcenterSubsetId(
        rvtoolsSubsetInventories,
        userSelectedRvtoolsVcenterSubsetId,
      ),
    [rvtoolsSubsetInventories, userSelectedRvtoolsVcenterSubsetId],
  );

  const scopedVcenterApiId = useMemo(
    () =>
      resolveRvtoolsScopedVcenterApiId(
        rvtoolsSubsetInventories,
        rvtoolsEffectiveVcenterSubsetId,
      ),
    [rvtoolsEffectiveVcenterSubsetId, rvtoolsSubsetInventories],
  );

  const rvtoolsVcenterFilterView = useMemo(
    () =>
      buildGroupViewModel({
        subsetInventories: rvtoolsSubsetInventories,
        selectedGroupId: rvtoolsEffectiveVcenterSubsetId,
        labelMode: "vcenter",
      }),
    [rvtoolsEffectiveVcenterSubsetId, rvtoolsSubsetInventories],
  );

  const selectRvtoolsVcenterSubset = useCallback(
    (groupId: string) => {
      setUserSelectedRvtoolsVcenterSubsetId(
        groupId === ALL_VMS_GROUP_ID ? ALL_VMS_GROUP_ID : groupId,
      );
      resetClusterSelection();
      setVcenterSelectOpen(false);
    },
    [resetClusterSelection],
  );

  const handleVcenterSelect = useCallback(
    (
      _event: MouseEvent<Element, globalThis.MouseEvent> | undefined,
      value: string | number | undefined,
    ) => {
      if (value == null) {
        return;
      }
      selectRvtoolsVcenterSubset(fromGroupOptionId(String(value)));
    },
    [selectRvtoolsVcenterSubset],
  );

  return {
    rvtoolsSubsetInventories,
    rvtoolsEffectiveVcenterSubsetId,
    scopedVcenterApiId,
    rvtoolsVcenterFilterView,
    userSelectedRvtoolsVcenterSubsetId,
    selectRvtoolsVcenterSubset,
    handleVcenterSelect,
    isVcenterSelectOpen,
    setVcenterSelectOpen,
  };
};
