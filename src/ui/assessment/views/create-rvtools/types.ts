export interface CreateRvtoolsAssessmentFormValues {
  name: string;
  consentChecked: boolean;
  files: File[];
}

export type CreateRvtoolsAssessmentFormErrors = Partial<
  Record<keyof CreateRvtoolsAssessmentFormValues, string>
>;

export interface UpdateRvtoolsAssessmentFormValues {
  files: File[];
}
