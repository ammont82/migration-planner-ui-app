import type { AssessmentV2Summary } from "@openshift-migration-advisor/planner-sdk";

const formatName = (name?: string): string | undefined =>
  name
    ?.split(" ")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join(" ");

export const formatAssessmentOwner = (
  assessment: AssessmentV2Summary,
): string => {
  const first = formatName(assessment.ownerFirstName);
  const last = formatName(assessment.ownerLastName);
  if (first && last) return `${first} ${last}`;
  return first || last || "";
};
