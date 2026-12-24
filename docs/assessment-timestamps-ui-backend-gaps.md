# Assessment & discovery timestamp columns — UI ↔ API gaps

This document is for the **migration-planner backend** team. It describes how the SaaS UI maps **Data collected on** and **Imported to console**, what still renders as **"—"**, and remaining API improvements.

## UI field mapping (current)

| UI label                | Assessments (report + table)                                                                                                                                  | Discovery appliances (table)       |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------- |
| **Data collected on**   | List: `AssessmentV2Summary.collectionTime`; report/detail: main `data.collectionTime` or newest RVTools subset `groupsInventories[].inventory.collectionTime` | `source.inventory.collection_time` |
| **Imported to console** | `assessment.createdAt`                                                                                                                                        | `source.createdAt`                 |

**Note:** The product definition of **Last updated** (inventory edited in SaaS, e.g. VM excluded) is **not** shown on these views in the current design. If we add it later, we need an explicit API timestamp (see gaps below).

---

## What the UI cannot show (or shows as "—")

| UI label                                | Surface                                       | When UI shows **"—"**                            | Root cause                                                                                                                                                                                                                                                                          |
| --------------------------------------- | --------------------------------------------- | ------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Data collected on**                   | Assessments **table**                         | `collectionTime` is null on list summary         | Backend has no stored `collection_time` on the **main** inventory row (legacy payloads, RVTools export without parseable `vMetaData` / `xlsx creation datetime`, agent path without collection metadata). List no longer requires `getAssessment` per row (OMA-3306 / UI OMA-3526). |
| **Data collected on**                   | Assessments **report**                        | No `collection_time` on main or subset inventory | Same ingest/storage gaps as above for detail payloads.                                                                                                                                                                                                                              |
| **Data collected on**                   | Discovery appliances **table**                | No inventory or `collection_time` is null        | List returns full `Source` + `inventory` JSON; **"—"** means stored data has no `collection_time`.                                                                                                                                                                                  |
| **Imported to console**                 | Assessments & appliances                      | Rare                                             | `createdAt` is required on API models; should almost always render.                                                                                                                                                                                                                 |
| **Last updated** (inventory edits)      | Not in current design                         | N/A — not displayed                              | SaaS “inventory changed” time exists in DB as `Assessment.updatedAt` but is **not** on public OpenAPI `Assessment`. Latest snapshot `createdAt` ≈ latest stored inventory row, not “first import”.                                                                                  |
| **Imported** = first inventory received | Discovery appliances                          | N/A — UI uses `source.createdAt`                 | No API field for “first time inventory landed on this source” if that differs from environment `createdAt`.                                                                                                                                                                         |
| **Per–vCenter collection time**         | Assessments **table** (multi–vCenter RVTools) | Single cell may not match newest subset only     | List `collectionTime` is projected from the **main** (non-subset) inventory; UI falls back to newest subset time only when **detail** is loaded, not from list summaries.                                                                                                           |

---

## Assessments list vs GET

| Endpoint                       | `collectionTime` on list/summary | `groupsInventories` on list | Notes                                                                          |
| ------------------------------ | -------------------------------- | --------------------------- | ------------------------------------------------------------------------------ |
| `GET /api/v2/assessments`      | **Yes** (nullable)               | **No**                      | From main inventory `collection_time` in store (`AssessmentSummaryFromStore`). |
| `GET /api/v2/assessments/{id}` | **Yes** (on `data` / subsets)    | **Yes** (RVTools)           | Full inventory payloads.                                                       |

Mapper reference: `AssessmentSummaryToApi` in migration-planner (`internal/handlers/v1alpha1/mappers/outbound.go`).

---

## Recommended backend changes

| Priority   | Change                                                                                                                                       | Benefit                                                                               |
| ---------- | -------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| ~~**P0**~~ | ~~Add `collectionTime` to assessment list summary~~ — **done** (OMA-3306)                                                                    | UI table uses list payload via `@openshift-migration-advisor/planner-sdk` + OMA-3526. |
| **P1**     | Ensure `collection_time` is always populated on ingest (agent, RVTools, manual upload paths)                                                 | Fewer **"—"** cells on discovery appliances and assessments.                          |
| **P2**     | Expose `updatedAt` or `lastInventoryUpdatedAt` on `Assessment` if product needs **Last updated** separate from **Imported**                  | Clear SaaS edit/regenerate timestamp without overloading snapshot `createdAt`.        |
| **P2**     | Optional `importedAt` if “imported to console” must differ from `createdAt` (re-upload flows)                                                | Aligns with product copy without UI heuristics.                                       |
| **P3**     | Optional per–vCenter or aggregated `collectionTime` on list summary for multi–vCenter RVTools when main inventory has no date but subsets do | Richer table without opening report.                                                  |

---

## OpenAPI / schema references

- `AssessmentV2Summary.collectionTime` — collection metadata on list responses (nullable).
- `Inventory.collection_time` — oldest known source collection time on detail inventories (nullable).
- `Assessment.createdAt` — assessment row creation (UI: **Imported to console**).
- `Source.createdAt` — discovery appliance creation (UI: **Imported to console**).

Full schema: `migration-planner/api/v1alpha1/openapi.yaml`.
