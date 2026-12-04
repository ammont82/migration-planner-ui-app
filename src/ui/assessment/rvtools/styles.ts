import { css } from "@emotion/css";

export const filesPanelStyle = css`
  margin-top: var(--pf-t--global--spacer--md);
  & ul {
    max-height: calc(4.5rem * 3 + var(--pf-t--global--spacer--md) * 2);
    overflow-y: auto;
    overscroll-behavior: contain;
    padding-right: var(--pf-t--global--spacer--xs);
  }
`;

export const fileRowStyle = css`
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  grid-template-rows: auto auto;
  column-gap: var(--pf-t--global--spacer--sm);
  row-gap: var(--pf-t--global--spacer--xs);
  align-items: center;
  padding-bottom: var(--pf-t--global--spacer--sm);
  border-bottom: 1px solid var(--pf-t--global--border--color--default);

  &:last-child {
    border-bottom: none;
    padding-bottom: 0;
  }
`;

export const fileMetaStyle = css`
  grid-column: 1;
  grid-row: 1;
  min-width: 0;
  display: flex;
  align-items: center;
  gap: var(--pf-t--global--spacer--sm);
`;

export const fileNameStyle = css`
  min-width: 0;
  flex: 1;
`;

export const fileActionsStyle = css`
  grid-column: 2;
  grid-row: 1;
  display: flex;
  align-items: center;
  gap: var(--pf-t--global--spacer--sm);
`;

export const fileStatusStyle = css`
  grid-column: 1 / -1;
  grid-row: 2;
`;

export const filePercentStyle = css`
  color: var(--pf-t--global--text--color--subtle);
  font-size: var(--pf-t--global--font--size--sm);
`;

export const fileStatusSummaryStyle = css`
  display: flex;
  align-items: center;
  gap: var(--pf-t--global--spacer--sm);
  margin-bottom: var(--pf-t--global--spacer--xs);
`;

export const fileCompleteIconStyle = css`
  color: var(--pf-t--global--icon--color--status--success--default);
`;

export const reviewTableStyle = css`
  margin-top: var(--pf-t--global--spacer--md);
`;

export const reviewTableActionsStyle = css`
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: var(--pf-t--global--spacer--md);
  white-space: nowrap;
  min-width: 7.5rem;
`;
