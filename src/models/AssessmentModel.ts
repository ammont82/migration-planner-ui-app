import type {
  AssessmentSharing,
  AssessmentV2,
  AssessmentV2Summary,
  InventoryV2,
  SubResource,
} from "@openshift-migration-advisor/planner-sdk";

import {
  assessmentV2DetailFields,
  type AssessmentModelMetadata,
  type AssessmentPermission,
  buildSnapshotsFromAssessmentV2,
  mergeAssessmentMetadata,
  metadataFromSummary,
} from "./assessmentV2Adapters";
import type { AssessmentSnapshot } from "./AssessmentSnapshot";
import {
  hasUsefulData,
  parseLatestSnapshot,
  type SnapshotData,
  sortSnapshotsDesc,
} from "./SnapshotParser";

export type { AssessmentPermission };

/**
 * Domain model for assessments (v2 API). List rows use summary metadata;
 * detail responses add inventory via {@link v2Data} and synthetic snapshots.
 */
export type AssessmentModel = AssessmentModelMetadata & {
  id: string;
  name: string;
  readonly ownerFullName: string;
  readonly latestSnapshot: SnapshotData;
  readonly hasUsefulData: boolean;
  readonly snapshotsSorted: AssessmentSnapshot[];
  readonly snapshots: AssessmentSnapshot[];
  vcenters?: SubResource[];
  v2Data?: InventoryV2;
};

const DEFAULT_OWNER_PERMISSIONS: AssessmentPermission[] = [
  "read",
  "share",
  "delete",
];

const resolvePermissions = (
  permissions: AssessmentPermission[] | undefined,
): AssessmentPermission[] =>
  permissions?.length ? permissions : DEFAULT_OWNER_PERMISSIONS;

const formatWord = (word: string): string =>
  word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();

const formatName = (name?: string): string | undefined =>
  name?.split(" ").map(formatWord).join(" ");

const computeOwnerFullName = (meta: AssessmentModelMetadata): string => {
  const first = formatName(meta.ownerFirstName);
  const last = formatName(meta.ownerLastName);
  if (first && last) return `${first} ${last}`;
  return first || last || "";
};

const snapshotDataFromCounts = (
  meta: AssessmentModelMetadata,
  createdAt?: string | Date,
): SnapshotData | undefined => {
  if (
    meta.hostsCount == null &&
    meta.vmsCount == null &&
    meta.networksCount == null &&
    meta.datastoresCount == null
  ) {
    return undefined;
  }
  const stamp =
    createdAt != null
      ? String(createdAt)
      : meta.createdAt != null
        ? String(meta.createdAt)
        : "-";
  return {
    hosts: meta.hostsCount ?? "-",
    vms: meta.vmsCount ?? "-",
    networks: meta.networksCount ?? "-",
    datastores: meta.datastoresCount ?? "-",
    lastUpdated: stamp,
  };
};

const buildModel = (
  meta: AssessmentModelMetadata,
  snapshots: AssessmentSnapshot[],
  extras?: { vcenters?: SubResource[]; v2Data?: InventoryV2 },
): AssessmentModel => {
  const snapshotsSorted = sortSnapshotsDesc(snapshots);
  const fromCounts = snapshotDataFromCounts(
    meta,
    snapshotsSorted[0]?.createdAt,
  );
  const latestSnapshot =
    fromCounts ??
    parseLatestSnapshot(snapshotsSorted.length ? snapshotsSorted : undefined);

  const resolved: AssessmentModelMetadata = {
    ...meta,
    permissions: resolvePermissions(meta.permissions),
  };

  if (!resolved.id || !resolved.name) {
    throw new Error("Assessment model requires id and name");
  }

  return {
    ...resolved,
    id: resolved.id,
    name: resolved.name,
    ownerFullName: computeOwnerFullName(resolved),
    latestSnapshot,
    hasUsefulData:
      hasUsefulData(snapshotsSorted) ||
      (meta.vmsCount ?? 0) > 0 ||
      (meta.hostsCount ?? 0) > 0,
    snapshotsSorted,
    snapshots: snapshotsSorted,
    vcenters: extras?.vcenters,
    v2Data: extras?.v2Data,
  };
};

export type AssessmentModelInput = AssessmentModelMetadata & {
  snapshots?: AssessmentSnapshot[];
  vcenters?: SubResource[];
  v2Data?: InventoryV2;
};

/**
 * Build a domain model from summary metadata, optional snapshots, or test fixtures.
 */
export const createAssessmentModel = (
  raw: AssessmentModelInput,
): AssessmentModel => {
  const { snapshots: rawSnapshots, vcenters, v2Data, ...meta } = raw;
  const snapshots =
    rawSnapshots ??
    (v2Data
      ? buildSnapshotsFromAssessmentV2({
          data: v2Data,
          vcenters: vcenters ?? [],
        })
      : []);

  return buildModel(meta, snapshots, { vcenters, v2Data });
};

export const createAssessmentModelFromSummary = (
  summary: AssessmentV2Summary,
): AssessmentModel => {
  const stubSnapshot: AssessmentSnapshot = {
    createdAt: summary.createdAt,
  };
  return buildModel(metadataFromSummary(summary), [stubSnapshot]);
};

export const createAssessmentModelFromV2 = (
  v2: AssessmentV2,
  metadata?: AssessmentModelMetadata,
): AssessmentModel => {
  const merged = mergeAssessmentMetadata(metadata, {
    id: v2.id ?? metadata?.id,
    name: v2.name ?? metadata?.name,
  });
  if (!merged.id || !merged.name) {
    throw new Error("Assessment v2 response is missing id or name");
  }
  const { snapshots, vcenters, v2Data } = assessmentV2DetailFields(v2);
  return buildModel(merged, snapshots, { vcenters, v2Data });
};

export const mergeListedAssessmentWithDetail = (
  incoming: AssessmentModel,
  existing: AssessmentModel,
): AssessmentModel => {
  const mergedMeta = mergeAssessmentMetadata(existing, incoming);
  const incomingSnapshots = incoming.snapshots;
  if (!incomingSnapshots.length) {
    return incoming;
  }

  const latestIncoming = sortSnapshotsDesc(incomingSnapshots)[0];
  const existingSorted = existing.snapshotsSorted;
  if (!existingSorted.length) {
    return createAssessmentModel({
      ...mergedMeta,
      snapshots: incomingSnapshots,
      vcenters: incoming.vcenters ?? existing.vcenters,
      v2Data: incoming.v2Data ?? existing.v2Data,
    });
  }

  const latestExisting = existingSorted[0];
  const snapshotHasCollectionMetadata = (
    snapshot: AssessmentSnapshot | undefined,
  ): boolean => {
    if (!snapshot?.inventory?.collectionTime) {
      const subsets = snapshot?.subsetInventories;
      if (!Array.isArray(subsets)) {
        return false;
      }
      return subsets.some((subset) => subset.inventory.collectionTime != null);
    }
    return true;
  };
  const incomingHasRichDetail =
    (latestIncoming.subsetInventories?.length ?? 0) > 0 ||
    snapshotHasCollectionMetadata(latestIncoming);
  const existingHasDetail =
    snapshotHasCollectionMetadata(latestExisting) ||
    (latestExisting.subsetInventories?.length ?? 0) > 0;

  if (incomingHasRichDetail || !existingHasDetail) {
    return createAssessmentModel({
      ...mergedMeta,
      snapshots: incomingSnapshots,
      vcenters: incoming.vcenters ?? existing.vcenters,
      v2Data: incoming.v2Data ?? existing.v2Data,
    });
  }

  const mergedSnapshots = incomingSnapshots.map((snapshot) => {
    const isLatest =
      String(snapshot.createdAt ?? "") ===
      String(latestIncoming.createdAt ?? "");
    if (!isLatest) {
      return snapshot;
    }
    return {
      ...snapshot,
      inventory: snapshot.inventory ?? latestExisting.inventory,
      subsetInventories:
        snapshot.subsetInventories ?? latestExisting.subsetInventories,
    };
  });

  return createAssessmentModel({
    ...mergedMeta,
    snapshots: mergedSnapshots,
    vcenters: incoming.vcenters ?? existing.vcenters,
    v2Data: incoming.v2Data ?? existing.v2Data,
  });
};
