import { describe, expect, it } from "vitest";

import { makeAssessmentV2 } from "../../test-utils/assessmentApiFixtures";
import { createAssessmentModelFromV2 } from "../AssessmentModel";
import { assessmentV2DetailFields } from "../assessmentV2Adapters";

describe("assessmentV2Adapters", () => {
  it("exposes vcenters on the model without copying them into subsetInventories", () => {
    const v2 = makeAssessmentV2({
      vcenters: [{ id: "vc-1" }, { id: "vc-2" }],
      groupsInventories: undefined,
    });

    const fields = assessmentV2DetailFields(v2);
    expect(fields.vcenters).toEqual([{ id: "vc-1" }, { id: "vc-2" }]);
    expect(fields.snapshots[0].subsetInventories).toBeUndefined();
  });

  it("keeps agent VM groups in snapshot subsetInventories", () => {
    const group = {
      id: "group-1",
      name: "Prod",
      vcenterId: "vc-1",
      vmsCount: 5,
      createdAt: new Date(),
      inventory: makeAssessmentV2().data,
    };
    const v2 = makeAssessmentV2({
      vcenters: [{ id: "vc-1" }],
      groupsInventories: [group],
    });

    const model = createAssessmentModelFromV2(v2, { sourceType: "source" });
    expect(model.snapshotsSorted[0].subsetInventories).toEqual([group]);
    expect(model.vcenters).toEqual([{ id: "vc-1" }]);
  });
});
