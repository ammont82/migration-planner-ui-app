import type {
  Host,
  Infra,
  InventoryData,
  VMs,
} from "@openshift-migration-advisor/planner-sdk";
import { describe, expect, it } from "vitest";

import { makeInventoryV2 } from "../../../../test-utils/assessmentApiFixtures";
import {
  reportInventorySourceFromV2,
  resolveActiveInventory,
  resolveEffectiveGroupId,
} from "../groupInventoryFilter";
import { ALL_VMS_GROUP_ID } from "../groupViewModel";

const createInfra = (totalHosts: number): Infra => ({
  totalHosts,
  hosts: Array(totalHosts).fill({}) as Host[],
  clustersPerDatacenter: [],
  hostPowerStates: {},
  networks: [],
  datastores: [],
});

const createVMs = (total: number): VMs => ({
  total,
  totalMigratable: total,
  os: { Linux: total },
  cpuCores: {
    total,
    totalForMigratable: total,
    totalForMigratableWithWarnings: 0,
    totalForNotMigratable: 0,
  },
  ramGB: {
    total,
    totalForMigratable: total,
    totalForMigratableWithWarnings: 0,
    totalForNotMigratable: 0,
  },
  diskGB: {
    total: 0,
    totalForMigratable: 0,
    totalForMigratableWithWarnings: 0,
    totalForNotMigratable: 0,
  },
  diskCount: {
    total: 0,
    totalForMigratable: 0,
    totalForMigratableWithWarnings: 0,
    totalForNotMigratable: 0,
  },
  diskSizeTier: {},
  diskTypes: {},
  nicCount: {
    total: 0,
    totalForMigratable: 0,
    totalForMigratableWithWarnings: 0,
    totalForNotMigratable: 0,
  },
  migrationWarnings: [],
  notMigratableReasons: [],
  powerStates: {},
  distributionByCpuTier: {},
  distributionByMemoryTier: {},
});

describe("groupInventoryFilter", () => {
  describe("resolveEffectiveGroupId", () => {
    it("defaults to all VMs when nothing is selected", () => {
      expect(resolveEffectiveGroupId(null, [])).toBe(ALL_VMS_GROUP_ID);
    });

    it("returns a valid user selection", () => {
      const subsets = [{ id: "group-1", name: "G1" }] as never[];
      expect(resolveEffectiveGroupId("group-1", subsets)).toBe("group-1");
    });

    it("falls back to all VMs for invalid selections", () => {
      const subsets = [{ id: "group-1", name: "G1" }] as never[];
      expect(resolveEffectiveGroupId("missing", subsets)).toBe(
        ALL_VMS_GROUP_ID,
      );
    });
  });

  describe("resolveActiveInventory", () => {
    const clusterData: InventoryData = {
      infra: createInfra(5),
      vms: createVMs(10),
    };
    const fullInventory = {
      vcenterId: "vc-1",
      clusters: { "Cluster-A": clusterData },
      vcenter: { infra: createInfra(5), vms: createVMs(10) },
    };

    it("returns full inventory for all VMs selection", () => {
      expect(resolveActiveInventory(ALL_VMS_GROUP_ID, [], fullInventory)).toBe(
        fullInventory,
      );
    });

    it("returns subset inventory when a group is selected", () => {
      const clusterA = {
        infra: createInfra(2),
        vms: createVMs(3),
      };
      const subsetInventoryV2 = makeInventoryV2({
        id: "vc-1",
        data: {
          infra: createInfra(2),
          vms: createVMs(3),
          vcenter: clusterA,
          clusters: { "Cluster-A": clusterA },
        } as unknown as InventoryData,
      });
      const subsets = [
        { id: "group-1", name: "G1", inventory: subsetInventoryV2 },
      ] as never[];

      expect(resolveActiveInventory("group-1", subsets, fullInventory)).toEqual(
        {
          vcenterId: "vc-1",
          vcenterVersion: undefined,
          vcenter: {
            id: "vc-1",
            infra: createInfra(2),
            vms: createVMs(3),
          },
          infra: createInfra(2),
          vms: createVMs(3),
          clusters: { "Cluster-A": clusterA },
        },
      );
    });
  });

  describe("reportInventorySourceFromV2", () => {
    it("reads infra and vms nested under data.vcenter (discovery appliance shape)", () => {
      const infra = createInfra(8);
      const vms = {
        total: 386,
        totalMigratable: 386,
        os: { Linux: 386 },
      } as unknown as VMs;

      const inventory = makeInventoryV2({
        id: "vcenter-uuid",
        data: {
          vcenter: { infra, vms },
          clusters: {},
        } as unknown as InventoryData,
      });

      expect(reportInventorySourceFromV2(inventory)).toMatchObject({
        vcenterId: "vcenter-uuid",
        infra,
        vms,
        vcenter: { id: "vcenter-uuid", infra, vms },
      });
    });
  });
});
