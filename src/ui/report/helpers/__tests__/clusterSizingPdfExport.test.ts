import { describe, expect, it } from "vitest";

import { mockClusterRequirementsResponse } from "../../views/cluster-sizer/__tests__/mocks/ClusterRequirementsResponse.mock";
import { EXAMPLE_FORM_VALUES } from "../../views/example-data/clusterSizingFixture";
import {
  buildClusterSizingPdfPages,
  type SizingPdfData,
} from "../clusterSizingPdfExport";

const createSizingPdfData = (
  clusterId: string,
  clusterName: string,
): SizingPdfData => ({
  clusterId,
  clusterName,
  formValues: EXAMPLE_FORM_VALUES,
  result: mockClusterRequirementsResponse,
});

const assessmentWideScope = {
  reportScope: "assessment" as const,
  groupId: "all",
  vcenterId: "all",
};

describe("buildClusterSizingPdfPages", () => {
  it("includes aggregate sizing when export scope matches", () => {
    const saved = {
      all: {
        ...createSizingPdfData("all", "All vSphere clusters"),
        exportScope: assessmentWideScope,
      },
    };
    const pages = buildClusterSizingPdfPages(
      saved,
      true,
      new Set(["cluster-1"]),
      "all",
      assessmentWideScope,
    );

    expect(pages).toHaveLength(1);
    expect(pages[0].title).toContain("All vSphere clusters");
  });

  it("omits aggregate sizing from a broader report scope after narrowing filters", () => {
    const saved = {
      "all:assessment:all:all": {
        ...createSizingPdfData("all", "All vSphere clusters"),
        exportScope: assessmentWideScope,
      },
    };
    const pages = buildClusterSizingPdfPages(
      saved,
      true,
      new Set(["cluster-1"]),
      "all",
      {
        reportScope: "vcenter",
        groupId: "all",
        vcenterId: "vc-1",
      },
    );

    expect(pages).toHaveLength(0);
  });
});
