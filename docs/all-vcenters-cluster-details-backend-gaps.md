# All vCenters — cluster details table (historical UI ↔ API note)

**Product decision:** The **vCenter cluster details** card is shown only when a **specific vCenter** (or cluster) is selected. At **All vCenters**, the UI prompts the user to select a vCenter instead of loading assessment-wide cluster rows.

The notes below remain for context if that scope is revisited.

## Symptom (before scope gating)

Filter bar showed aggregate counts (e.g. `2 vCenters · 6 clusters · 974 VMs`) from `GET /api/v2/assessments/{id}`, but **vCenter cluster details** showed **“No vSphere clusters detected”** while **All vCenters** was selected.

## Root cause

- Aggregate **infra / VM totals** on assessment `data` are present.
- **Per-cluster rows** are not on that response; full payloads live under `GET .../vcenters/{vid}/clusters/{cid}` only.
- Recent summary refactor (`clusters` / `ClusterSummary` on the assessment) exposes **ids and `vmCount`**, not hosts / DRS / vMotion / vSAN needed for the table.

UI reads embedded `data.clusters` when present (legacy shape); v2 assessment mapping no longer includes that map on main inventory.

## What the table needs (per cluster)

| Column  | Data                         |
| ------- | ---------------------------- |
| Name    | Cluster id                   |
| Hosts   | Host count                   |
| VMs     | `vmCount` / `vms.total`      |
| vMotion | enabled / disabled / unknown |
| DRS     | enabled / disabled / unknown |
| vSAN    | enabled / disabled / unknown |

Infrastructure summary **vCenters** count also needs distinct vCenter ids per cluster (or an explicit count).

## Recommended changes (pick one)

| Option            | Change                                                                                                                                                                                           |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **A (preferred)** | Enrich assessment `clusters[]` on `GET /api/v2/assessments/{id}` with row fields above (extend `ClusterSummary` or add `ClusterDetailsSummary`). Document cluster id uniqueness across vCenters. |
| **B**             | Restore merged `clusters` map on main `InventoryData` (`Record<clusterId, InventoryData>`) on the same GET — heavier, matches legacy embedded inventory.                                         |
| **C**             | New list endpoint, e.g. `GET /api/v2/assessments/{id}/clusters`, returning the enriched array in **one** request (not one GET per cluster).                                                      |

## Acceptance criteria

1. **All vCenters** scope: cluster details table renders from **one** assessment-level call (no per-cluster GET fan-out).
2. OpenAPI + client generation updated; UI maps new fields to `VCenterClusterDetails`.

## Related (same v2 refactor)

- `groupsInventories[]` → `groups[]` + `GET .../groups/{gid}` for discovery VM groups (separate UI/SDK follow-up).
- Reference: `AssessmentToV2API` / `AssessmentClustersToAPI` in migration-planner `internal/handlers/v1alpha1/mappers/outbound.go`.
