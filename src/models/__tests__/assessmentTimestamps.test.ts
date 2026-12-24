import { describe, expect, it } from "vitest";

import {
  makeAssessmentV2,
  makeAssessmentV2Summary,
  makeInventoryV2,
} from "../../test-utils/assessmentApiFixtures";
import {
  getAssessmentDataCollectedMs,
  getAssessmentImportedMs,
} from "../assessmentTimestamps";

const collected = new Date("2026-06-18T08:20:00.000Z");
const imported = new Date("2026-06-20T10:00:00.000Z");

describe("assessmentTimestamps", () => {
  it("reads collection time from the list summary", () => {
    const summary = makeAssessmentV2Summary({ collectionTime: collected });
    expect(getAssessmentDataCollectedMs(undefined, summary)).toBe(
      collected.getTime(),
    );
  });

  it("prefers summary collection time over cached detail inventory", () => {
    const summaryCollected = new Date("2026-07-01T12:00:00.000Z");
    const detailCollected = new Date("2026-06-01T12:00:00.000Z");
    const summary = makeAssessmentV2Summary({
      collectionTime: summaryCollected,
    });
    const assessment = makeAssessmentV2({
      data: makeInventoryV2({ id: "vc-1", collectionTime: detailCollected }),
    });
    expect(getAssessmentDataCollectedMs(assessment, summary)).toBe(
      summaryCollected.getTime(),
    );
  });

  it("reads collection time from the SDK v2 inventory", () => {
    const assessment = makeAssessmentV2({
      data: makeInventoryV2({ id: "vc-1", collectionTime: collected }),
    });
    expect(getAssessmentDataCollectedMs(assessment)).toBe(collected.getTime());
  });

  it("falls back to subset inventory collection time", () => {
    const assessment = makeAssessmentV2({
      data: makeInventoryV2({ id: "vc-1" }),
      groupsInventories: [
        {
          id: "22222222-2222-4222-8222-222222222222",
          name: "subset",
          vcenterId: "vc-1",
          vmsCount: 1,
          createdAt: imported,
          inventory: makeInventoryV2({
            id: "vc-1",
            collectionTime: collected,
          }),
        },
      ],
    });
    expect(getAssessmentDataCollectedMs(assessment)).toBe(collected.getTime());
  });

  it("returns imported time from assessment createdAt", () => {
    const summary = makeAssessmentV2Summary({ createdAt: imported });
    expect(getAssessmentImportedMs(summary)).toBe(imported.getTime());
  });

  it("returns undefined when collection metadata is missing", () => {
    const assessment = makeAssessmentV2({
      data: makeInventoryV2({ id: "vc-1" }),
      groupsInventories: [],
    });
    const summary = makeAssessmentV2Summary();
    expect(getAssessmentDataCollectedMs(assessment, summary)).toBeUndefined();
    expect(getAssessmentDataCollectedMs(assessment)).toBeUndefined();
  });
});
