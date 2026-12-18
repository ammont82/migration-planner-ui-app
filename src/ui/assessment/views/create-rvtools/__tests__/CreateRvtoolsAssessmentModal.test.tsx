import "@testing-library/jest-dom";

import { render, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { CreateRvtoolsAssessmentModal } from "../CreateRvtoolsAssessmentModal";
import type {
  CreateRvtoolsAssessmentFormErrors,
  CreateRvtoolsAssessmentFormValues,
} from "../types";

const makeFile = (name: string): File =>
  new File(["rvtools data"], name, {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });

const renderForm = (
  onSubmit = vi.fn(),
  {
    isLoading = false,
    onCancel = vi.fn(),
    onClose = vi.fn(),
    validateForm = vi.fn().mockResolvedValue({}),
  }: {
    isLoading?: boolean;
    onCancel?: () => void;
    onClose?: () => void;
    validateForm?: (
      values: CreateRvtoolsAssessmentFormValues,
    ) => Promise<CreateRvtoolsAssessmentFormErrors>;
  } = {},
) =>
  render(
    <CreateRvtoolsAssessmentModal
      isOpen
      isLoading={isLoading}
      onCancel={onCancel}
      onClose={onClose}
      onSubmit={onSubmit}
      validateForm={validateForm}
    />,
  );

describe("CreateRvtoolsAssessmentModal form", () => {
  it("renders the assessment name and consent fields", () => {
    const { getByRole } = renderForm();

    expect(
      getByRole("textbox", { name: /Assessment name/i }),
    ).toBeInTheDocument();
    const consentCheckbox = getByRole("checkbox", {
      name: /I agree to share aggregated data about my environment with Red Hat/i,
    });
    expect(consentCheckbox).toBeInTheDocument();
    expect(consentCheckbox).toBeRequired();
    expect(getByRole("button", { name: "Select files" })).toBeInTheDocument();
  });

  it("submits the trimmed name and checked consent", async () => {
    const onSubmit = vi.fn();
    const user = userEvent.setup();
    const { getByLabelText, getByRole } = renderForm(onSubmit);
    const files = [makeFile("rvtools-one.xlsx"), makeFile("rvtools-two.xlsx")];
    const fileInput = document.querySelector('input[type="file"][multiple]');
    if (!(fileInput instanceof HTMLInputElement)) {
      throw new Error("Multiple RVTools file input not found");
    }

    await user.upload(fileInput, files);
    expect(
      getByLabelText("Upload progress for rvtools-one.xlsx"),
    ).toBeInTheDocument();

    await user.type(
      getByRole("textbox", { name: /Assessment name/i }),
      "  RVTools assessment  ",
    );
    await user.click(
      getByRole("checkbox", {
        name: /I agree to share aggregated data about my environment with Red Hat/i,
      }),
    );
    await waitFor(() => {
      expect(getByRole("button", { name: /Create assessment/i })).toBeEnabled();
    });
    await user.click(getByRole("button", { name: /Create assessment/i }));

    await waitFor(() => {
      expect(onSubmit).toHaveBeenCalledWith({
        name: "RVTools assessment",
        consentChecked: true,
        files,
      });
    });
  });

  it("shows a duplicate name error inline and submits after the name changes", async () => {
    const onSubmit = vi.fn();
    const validateForm = vi
      .fn()
      .mockResolvedValueOnce({
        name: "An assessment with this name already exists.",
      })
      .mockResolvedValue({});
    const user = userEvent.setup();
    const { getByRole, getByText, queryByText } = renderForm(onSubmit, {
      validateForm,
    });
    const nameInput = getByRole("textbox", { name: /Assessment name/i });
    const fileInput = document.querySelector('input[type="file"][multiple]');
    if (!(fileInput instanceof HTMLInputElement)) {
      throw new Error("Multiple RVTools file input not found");
    }

    await user.upload(fileInput, makeFile("assessment.xlsx"));
    await user.type(nameInput, "  Existing assessment  ");
    await user.click(
      getByRole("checkbox", {
        name: /I agree to share aggregated data about my environment with Red Hat/i,
      }),
    );
    const submitButton = getByRole("button", { name: /Create assessment/i });
    await waitFor(() => expect(submitButton).toBeEnabled());
    await user.click(submitButton);

    await waitFor(() => {
      expect(
        getByText("An assessment with this name already exists."),
      ).toBeInTheDocument();
    });
    expect(validateForm).toHaveBeenCalledWith(
      expect.objectContaining({ name: "Existing assessment" }),
    );
    expect(onSubmit).not.toHaveBeenCalled();

    await user.clear(nameInput);
    await user.type(nameInput, "New assessment");
    await waitFor(() => {
      expect(
        queryByText("An assessment with this name already exists."),
      ).not.toBeInTheDocument();
      expect(submitButton).toBeEnabled();
    });
    await user.click(submitButton);

    await waitFor(() => {
      expect(onSubmit).toHaveBeenCalledWith({
        name: "New assessment",
        consentChecked: true,
        files: [expect.objectContaining({ name: "assessment.xlsx" })],
      });
    });
  });

  it("keeps the submit button disabled while the form is invalid", () => {
    const onSubmit = vi.fn();
    const { getByRole } = renderForm(onSubmit);

    expect(getByRole("button", { name: /Create assessment/i })).toBeDisabled();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("closes without canceling before an upload starts", async () => {
    const user = userEvent.setup();
    const onCancel = vi.fn();
    const onClose = vi.fn();
    const { getByRole } = renderForm(vi.fn(), { onCancel, onClose });

    await user.click(getByRole("button", { name: "Cancel" }));

    expect(onClose).toHaveBeenCalledOnce();
    expect(onCancel).not.toHaveBeenCalled();
  });

  it("cancels an active upload when closed from the header", async () => {
    const user = userEvent.setup();
    const onCancel = vi.fn();
    const onClose = vi.fn();
    const { getByRole } = renderForm(vi.fn(), {
      isLoading: true,
      onCancel,
      onClose,
    });

    await user.click(getByRole("button", { name: "Close" }));

    expect(onCancel).toHaveBeenCalledOnce();
    expect(onClose).not.toHaveBeenCalled();
  });

  it("cancels an active upload when closed with Escape", async () => {
    const user = userEvent.setup();
    const onCancel = vi.fn();
    const onClose = vi.fn();
    renderForm(vi.fn(), { isLoading: true, onCancel, onClose });

    await user.keyboard("{Escape}");

    expect(onCancel).toHaveBeenCalledOnce();
    expect(onClose).not.toHaveBeenCalled();
  });

  it("enables submit after all Yup-validated fields are valid", async () => {
    const onSubmit = vi.fn();
    const user = userEvent.setup();
    const { getByRole } = renderForm(onSubmit);
    const createButton = getByRole("button", { name: /Create assessment/i });

    await user.type(
      getByRole("textbox", { name: /Assessment name/i }),
      "Assessment",
    );
    expect(createButton).toBeDisabled();

    await user.click(
      getByRole("checkbox", {
        name: /I agree to share aggregated data about my environment with Red Hat/i,
      }),
    );
    const fileInput = document.querySelector('input[type="file"][multiple]');
    if (!(fileInput instanceof HTMLInputElement)) {
      throw new Error("Multiple RVTools file input not found");
    }
    await user.upload(fileInput, makeFile("assessment.xlsx"));

    await waitFor(() => {
      expect(createButton).toBeEnabled();
    });
  });
});
