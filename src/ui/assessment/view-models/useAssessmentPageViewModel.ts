import { useInjection } from "@openshift-migration-advisor/ioc";
import { useCallback, useMemo, useState, useSyncExternalStore } from "react";
import { useSearchParams } from "react-router-dom";
import { useAsyncFn, useMount } from "react-use";

import { Symbols } from "../../../config/Dependencies";
import type { IAssessmentsStore } from "../../../data/stores/interfaces/IAssessmentsStore";
import type { ISourcesStore } from "../../../data/stores/interfaces/ISourcesStore";
import useLocalStorage from "../../../hooks/useLocalStorage";
import type { SourceModel } from "../../../models/SourceModel";
import type { ColumnKey, SortableColumn } from "../views/AssessmentsTable";
import {
  DEFAULT_VISIBLE_COLUMNS,
  MANDATORY_COLUMNS,
} from "../views/AssessmentsTable";

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

const VISIBLE_COLUMNS_KEY = "migration-advisor:visible-columns";

// ---------------------------------------------------------------------------
// View-model interface
// ---------------------------------------------------------------------------

export interface AssessmentPageViewModel {
  /** Available appliances used to label and populate the appliance filter. */
  sources?: SourceModel[];

  /** `true` while a delete-assessment request is in flight. */
  isDeletingAssessment: boolean;

  // -- Column visibility & sorting -------------------------------------------

  /** Whether the column management modal is open. */
  isColumnModalOpen: boolean;
  /** Toggle the column management modal. */
  setIsColumnModalOpen: (open: boolean) => void;
  /** Visible columns (includes mandatory columns). */
  visibleColumns: ColumnKey[];
  /** Set visible columns (bulk update). */
  setVisibleColumns: (columns: ColumnKey[]) => void;
  /** Current sort state. */
  sortBy: { columnKey: SortableColumn; direction: "asc" | "desc" } | undefined;
  /** Update the sort state. */
  setSortBy: (
    sort: { columnKey: SortableColumn; direction: "asc" | "desc" } | undefined,
  ) => void;

  // -- Actions ---------------------------------------------------------------
  /** Update an existing assessment's name. */
  updateAssessment: (id: string, name: string) => Promise<void>;

  /** Delete an assessment by id. */
  deleteAssessment: (id: string) => Promise<void>;

  /** Share assessment with partner. */
  shareAssessment: (id: string) => Promise<void>;
  isSharingAssessment: boolean;

  /** Revoke an assessment share with the partner. */
  unshareAssessment: (id: string) => Promise<void>;
  isUnsharingAssessment: boolean;

  // -- Filters ---------------------------------------------------------------
  selectedSources: string[];
  setSelectedSources: (sources: string[]) => void;
  selectedOwners: string[];
  setSelectedOwners: (owners: string[]) => void;
  nameFilter: string;
  setNameFilter: (name: string) => void;
  clearAllFilters: () => void;
}

// ---------------------------------------------------------------------------
// Hook
// ---------------------------------------------------------------------------

export const useAssessmentPageViewModel = (): AssessmentPageViewModel => {
  const [searchParams, setSearchParams] = useSearchParams();
  const [nameFilter, setNameFilter] = useState("");
  const [selectedOwners, setSelectedOwners] = useState<string[]>([]);
  const [selectedSources, setSelectedSources] = useState<string[]>(() =>
    searchParams.getAll("sourceId"),
  );

  const clearAllFilters = useCallback(() => {
    setNameFilter("");
    setSelectedOwners([]);
    setSelectedSources([]);
    setSearchParams(new URLSearchParams(), { replace: true });
  }, [setNameFilter, setSearchParams, setSelectedOwners, setSelectedSources]);

  const assessmentsStore = useInjection<IAssessmentsStore>(
    Symbols.AssessmentsStore,
  );
  const sourcesStore = useInjection<ISourcesStore>(Symbols.SourcesStore);
  const sources = useSyncExternalStore(
    sourcesStore.subscribe.bind(sourcesStore),
    sourcesStore.getSnapshot.bind(sourcesStore),
  );
  const [_, fetchSources] = useAsyncFn(
    async () => {
      return await sourcesStore.list();
    },
    [sourcesStore],
    { loading: true },
  );

  useMount(() => {
    void fetchSources();
  });

  // ---- Column visibility and sorting --------------------------------------

  const [isColumnModalOpen, setIsColumnModalOpen] = useState(false);

  const userSelectedColumnsVersion = 6;
  const [userSelectedColumns, setUserSelectedColumns] = useLocalStorage<
    ColumnKey[]
  >(VISIBLE_COLUMNS_KEY, DEFAULT_VISIBLE_COLUMNS, userSelectedColumnsVersion);

  const [internalSortBy, setInternalSortBy] = useState<
    { columnKey: SortableColumn; direction: "asc" | "desc" } | undefined
  >({
    columnKey: "Name",
    direction: "asc",
  });

  // Ensure mandatory columns are always included
  const visibleColumns = useMemo(() => {
    const legacyKeyMap: Record<string, ColumnKey> = {
      LastUpdated: "ImportedToConsole",
    };
    const normalized = userSelectedColumns
      .map((key) => legacyKeyMap[key] ?? key)
      .filter((key): key is ColumnKey => DEFAULT_VISIBLE_COLUMNS.includes(key));
    const columns =
      normalized.length > 0 ? normalized : [...DEFAULT_VISIBLE_COLUMNS];
    return Array.from(new Set([...columns, ...MANDATORY_COLUMNS]));
  }, [userSelectedColumns]);

  // Reset sort to Name column if the currently sorted column becomes hidden
  const sortBy = useMemo(() => {
    if (internalSortBy) {
      const sortedColumn = internalSortBy.columnKey;
      const sortedColumnNotInVisibleColumns =
        !visibleColumns.includes(sortedColumn);
      if (sortedColumn && sortedColumnNotInVisibleColumns) {
        return { columnKey: "Name" as const, direction: "asc" as const };
      }
    }
    return internalSortBy;
  }, [internalSortBy, visibleColumns]);

  const setVisibleColumns = useCallback(
    (columns: ColumnKey[]) => {
      setUserSelectedColumns(columns);
    },
    [setUserSelectedColumns],
  );

  // ---- Actions ------------------------------------------------------------

  const [_updateState, doUpdateAssessment] = useAsyncFn(
    async (id: string, name: string): Promise<void> => {
      await assessmentsStore.update(id, { name });
    },
    [assessmentsStore],
  );

  const [shareState, doShareAssessment] = useAsyncFn(
    async (id: string): Promise<void> => {
      await assessmentsStore.share(id);
    },
    [assessmentsStore],
  );

  const [unshareState, doUnshareAssessment] = useAsyncFn(
    async (id: string): Promise<void> => {
      await assessmentsStore.unshare(id);
    },
    [assessmentsStore],
  );

  const [deleteState, doDeleteAssessment] = useAsyncFn(
    async (id: string): Promise<void> => {
      await assessmentsStore.remove(id);
    },
    [assessmentsStore],
  );

  return {
    sources,
    isDeletingAssessment: deleteState.loading,
    isColumnModalOpen,
    setIsColumnModalOpen,
    visibleColumns,
    setVisibleColumns,
    sortBy,
    setSortBy: setInternalSortBy,
    updateAssessment: doUpdateAssessment,
    deleteAssessment: doDeleteAssessment,
    shareAssessment: doShareAssessment,
    isSharingAssessment: shareState.loading,
    unshareAssessment: doUnshareAssessment,
    isUnsharingAssessment: unshareState.loading,
    selectedSources,
    setSelectedSources,
    selectedOwners,
    setSelectedOwners,
    nameFilter,
    setNameFilter,
    clearAllFilters,
  };
};
