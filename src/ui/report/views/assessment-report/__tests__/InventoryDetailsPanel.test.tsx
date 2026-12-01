import "@testing-library/jest-dom";

import type {
  Host,
  Infra,
  InventoryData,
  VMResourceBreakdown,
  VMs,
} from "@openshift-migration-advisor/planner-sdk";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { InventoryDetailsPanel } from "../InventoryDetailsPanel";

vi.mock(
  "@openshift-migration-advisor/shared-components",
  async (importOriginal) => {
    const actual =
      await importOriginal<
        typeof import("@openshift-migration-advisor/shared-components")
      >();

    return {
      ...actual,
      InfrastructureSummary: (): JSX.Element => (
        <div data-testid="infra-summary" />
      ),
      VCenterClusterDetails: (): JSX.Element => (
        <div data-testid="cluster-details" />
      ),
      EsxiHostHardwareDetails: (): JSX.Element => (
        <div data-testid="esxi-host-hardware" />
      ),
      StorageDatastoreDetails: (): JSX.Element => (
        <div data-testid="storage-datastore-details" />
      ),
    };
  },
);

const emptyBreakdown: VMResourceBreakdown = {
  total: 0,
  totalForMigratable: 0,
  totalForMigratableWithWarnings: 0,
  totalForNotMigratable: 0,
};

const histogramBreakdown: VMResourceBreakdown = {
  ...emptyBreakdown,
  histogram: { data: [], minValue: 0, step: 1 },
};

const baseInfra: Infra = {
  clustersPerDatacenter: [],
  hosts: [] as Host[],
  networks: [],
  datastores: [],
  totalHosts: 0,
  hostPowerStates: {},
};

const baseVms: VMs = {
  os: { Linux: 1 },
  total: 2,
  totalMigratable: 1,
  distributionByCpuTier: {},
  distributionByMemoryTier: {},
  ramGB: emptyBreakdown,
  cpuCores: emptyBreakdown,
  diskGB: emptyBreakdown,
  diskCount: emptyBreakdown,
  diskSizeTier: {},
  diskTypes: {},
  nicCount: histogramBreakdown,
  migrationWarnings: [],
  notMigratableReasons: [],
  powerStates: {},
};

afterEach(() => cleanup());

describe("InventoryDetailsPanel", () => {
  it("renders infrastructure summary and cluster details", () => {
    render(
      <InventoryDetailsPanel
        infra={baseInfra}
        clusters={
          {
            A: {
              infra: baseInfra,
              vms: { ...baseVms, total: 5 },
            },
          } satisfies Record<string, InventoryData>
        }
      />,
    );

    expect(screen.getByTestId("infra-summary")).toBeInTheDocument();
    expect(screen.getByTestId("cluster-details")).toBeInTheDocument();
    expect(screen.getByTestId("esxi-host-hardware")).toBeInTheDocument();
    expect(screen.getByTestId("storage-datastore-details")).toBeInTheDocument();
  });

  it("shows empty message when cluster data is missing", () => {
    render(
      <InventoryDetailsPanel
        infra={baseInfra}
        clusters={{}}
        isAggregateView={false}
        clusterFound={false}
      />,
    );

    expect(
      screen.getByText("No data is available for the selected cluster."),
    ).toBeInTheDocument();
  });
});
