import type {
  AssessmentGroup,
  InventoryData,
  InventoryV2,
  VCenterSummary,
} from "@openshift-migration-advisor/planner-sdk";

/**
 * Row shape for RVTools vCenter scoping (synthetic rows from vCenter summaries
 * or persisted UI state). Agent groups use SDK `GroupSummary` + `getSubsetGroupInventory`.
 */
export interface ReportGroupScopeRow {
  id: string;
  name?: string;
  vcenterId?: string;
  vmsCount?: number;
  createdAt?: Date;
  inventory: InventoryV2;
}

export const reportGroupScopeRowsFromVcenters = (
  vcenters: VCenterSummary[],
  createdAt = new Date(),
): ReportGroupScopeRow[] =>
  vcenters.map(({ id }) => {
    const inventory: InventoryV2 = {
      id,
      data: {
        infra: { totalHosts: 0, networks: [], datastores: [] },
        vms: { total: 0 },
      } as unknown as InventoryData,
    };
    return {
      id,
      name: "",
      vcenterId: id,
      vmsCount: 0,
      createdAt,
      inventory,
    };
  });

export const reportGroupScopeRowFromAssessmentGroup = (
  groupId: string,
  group: AssessmentGroup,
  meta?: Pick<ReportGroupScopeRow, "name" | "vcenterId">,
): ReportGroupScopeRow => ({
  id: groupId,
  inventory: group.data,
  vmsCount: group.data.data.vms?.total,
  ...meta,
});
