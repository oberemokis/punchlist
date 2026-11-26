import type { PickedRow } from "./panel-model.ts";
import type { Targets } from "./targets.ts";

export interface PickedRows {
  rowOf(target: number): PickedRow;
  retain(ids: readonly number[]): void;
}

// Rows of the picked elements in the form (P-FORM-1). A row is worked out once per target and
// kept, so the panel sees the same rows on every render and rebuilds only when they change.
export function createPickedRows(targets: Targets): PickedRows {
  const rows = new Map<number, PickedRow>();

  function describe(target: number): PickedRow {
    const record = targets.get(target)?.record;
    return {
      target,
      tag: record?.tag ?? "?",
      text: record?.text ?? "",
      selector: record?.selector ?? "",
    };
  }

  function rowOf(target: number): PickedRow {
    const known = rows.get(target);
    if (known !== undefined) return known;

    const row = describe(target);
    rows.set(target, row);
    return row;
  }

  function retain(ids: readonly number[]): void {
    const kept = new Set(ids);
    for (const id of rows.keys()) {
      if (!kept.has(id)) rows.delete(id);
    }
  }

  return { rowOf, retain };
}
