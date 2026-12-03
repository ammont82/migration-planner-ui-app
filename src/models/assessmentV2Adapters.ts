import type {
  AssessmentSharing,
  AssessmentSubsetInventory,
  AssessmentV2,
  AssessmentV2Summary,
  AssessmentV2SummaryPermissionsEnum,
  Inventory,
  InventoryData,
  InventoryV2,
  SubResource,
} from "@openshift-migration-advisor/planner-sdk";

import type { ReportInventorySource } from "../ui/report/helpers/groupInventoryFilter";
import type { AssessmentSnapshot } from "./AssessmentSnapshot";

export type AssessmentPermission = AssessmentV2SummaryPermissionsEnum;

export const inventoryV2ToLegacyInventory = (v2: InventoryV2): Inventory => {
  const { data, id, vcenterVersion, createdAt, collectionTime } = v2;
  const vcenter: InventoryData = (data.vcenter as
    InventoryData | undefined) ?? {
    infra: data.infra,
    vms: data.vms,
  };

  return {
    vcenterId: id,
    vcenterVersion,
    vcenter,
    clusters: {},
    createdAt,
    collectionTime: collectionTime ?? undefined,
  };
};

/** RVTools GET v2 lists vCenters in `vcenters[]` and does not populate `groupsInventories`. */
export const subsetInventoriesFromVcenters = (
  vcenters: SubResource[],
  createdAt: Date = new Date(),
): AssessmentSubsetInventory[] =>
  vcenters.map((vcenter) => {
    const vid = vcenter.id;
    return {
      id: vid,
      name: "",
      vcenterId: vid,
      vmsCount: 0,
      createdAt,
      inventory: makeMinimalInventoryV2Stub(vid),
    };
  });

const makeMinimalInventoryV2Stub = (vid: string): InventoryV2 => ({
  id: vid,
  data: {
    infra: { totalHosts: 0, networks: [], datastores: [] },
    vms: { total: 0 },
  } as unknown as InventoryData,
});

type InventoryDataWithClusters = InventoryData & {
  clusters?: Record<string, InventoryData>;
};

const isInventoryV2Shape = (value: unknown): value is InventoryV2 =>
  typeof value === "object" &&
  value != null &&
  "data" in value &&
  (value as InventoryV2).data != null;

/** Normalize v2 subset inventory or legacy snapshot inventory for the report layer. */
export const toReportInventorySource = (
  inventory: InventoryV2 | ReportInventorySource,
): ReportInventorySource =>
  isInventoryV2Shape(inventory)
    ? inventoryV2ToReportSource(inventory)
    : inventory;

export const inventoryV2ToReportSource = (
  v2: InventoryV2,
): ReportInventorySource => {
  const { data, id, vcenterVersion } = v2;
  const embedded = data as InventoryDataWithClusters;
  return {
    vcenterId: id,
    vcenterVersion,
    vcenter: {
      id,
      infra: data.infra,
      vms: data.vms,
    },
    infra: data.infra,
    vms: data.vms,
    clusters: embedded.clusters,
  };
};

export const buildSnapshotsFromAssessmentV2 = (
  v2: AssessmentV2,
  createdAt?: string | Date,
): AssessmentSnapshot[] => {
  const inventory = inventoryV2ToLegacyInventory(v2.data);
  const snapshotCreatedAt =
    v2.data.createdAt ?? createdAt ?? new Date().toISOString();

  return [
    {
      createdAt: snapshotCreatedAt,
      inventory,
      subsetInventories: v2.groupsInventories,
    },
  ];
};

export type AssessmentModelMetadata = {
  id?: string;
  name?: string;
  sourceType?: string;
  sourceId?: string;
  createdAt?: string | Date;
  ownerFirstName?: string;
  ownerLastName?: string;
  permissions?: AssessmentPermission[];
  sharing?: AssessmentSharing;
  hostsCount?: number;
  vmsCount?: number;
  networksCount?: number;
  datastoresCount?: number;
};

export const metadataFromModel = (
  model: AssessmentModelMetadata & { id: string; name: string },
): AssessmentModelMetadata => ({
  id: model.id,
  name: model.name,
  sourceType: model.sourceType,
  sourceId: model.sourceId,
  createdAt: model.createdAt,
  ownerFirstName: model.ownerFirstName,
  ownerLastName: model.ownerLastName,
  permissions: model.permissions,
  sharing: model.sharing,
  hostsCount: model.hostsCount,
  vmsCount: model.vmsCount,
  networksCount: model.networksCount,
  datastoresCount: model.datastoresCount,
});

export const metadataFromSummary = (
  summary: AssessmentV2Summary,
): AssessmentModelMetadata => ({
  id: summary.id,
  name: summary.name,
  sourceType: summary.sourceType,
  sourceId: summary.sourceId,
  createdAt: summary.createdAt,
  ownerFirstName: summary.ownerFirstName,
  ownerLastName: summary.ownerLastName,
  permissions: summary.permissions,
  sharing: summary.sharing,
  hostsCount: summary.hostsCount,
  vmsCount: summary.vmsCount,
  networksCount: summary.networksCount,
  datastoresCount: summary.datastoresCount,
});

export const mergeAssessmentMetadata = (
  base: AssessmentModelMetadata | undefined,
  patch: AssessmentModelMetadata,
): AssessmentModelMetadata => ({
  ...base,
  ...patch,
  id: patch.id ?? base?.id,
  name: patch.name ?? base?.name,
  permissions: patch.permissions ?? base?.permissions,
  sharing: patch.sharing ?? base?.sharing,
});

export const mergeSubsetInventoriesFromExisting = (
  incoming: AssessmentSubsetInventory[] | undefined,
  existing: AssessmentSubsetInventory[] | undefined,
): AssessmentSubsetInventory[] | undefined => {
  if (!existing?.length) {
    return incoming;
  }
  if (!incoming?.length) {
    return existing;
  }

  return incoming.map((subset) => {
    const prior = existing.find((entry) => entry.id === subset.id);
    if (!prior) {
      return subset;
    }
    const incomingCollectionTime = prior.inventory.collectionTime;
    const needsCollectionTime =
      subset.inventory.collectionTime == null && incomingCollectionTime != null;
    if (!needsCollectionTime) {
      return subset;
    }
    return {
      ...subset,
      inventory: {
        ...subset.inventory,
        collectionTime: incomingCollectionTime,
      },
    };
  });
};

export const assessmentV2DetailFields = (
  v2: AssessmentV2,
): {
  vcenters: SubResource[];
  v2Data: InventoryV2;
  snapshots: AssessmentSnapshot[];
} => ({
  vcenters: v2.vcenters,
  v2Data: v2.data,
  snapshots: buildSnapshotsFromAssessmentV2(v2),
});
