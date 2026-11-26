import type { ElementRecord } from "@punchlist/core";

// What a numeric target id of the overlay state stands for: a live element on the page, the record
// of a stored element, or both. A stored element that is no longer found keeps its record, so the
// item can still be edited and saved without losing it (P-MARK-2). A freshly picked element gets
// its record at once, so a page that replaces the element before the save does not lose it.
export interface Target {
  readonly element: Element | null;
  readonly record: ElementRecord;
}

type Reference = Omit<Target, "element"> & { readonly element: WeakRef<Element> | null };

export interface Targets {
  // A retained target keeps its snapshot; a reused node can represent several targets.
  idOf(element: Element, record: ElementRecord): number;
  // The id of a stored element, joined with the live element found for it, if any.
  idOfRecord(record: ElementRecord, element: Element | null): number;
  get(id: number): Target | undefined;
  // The elements of these targets that are still on the page.
  liveElements(ids: readonly number[]): readonly Element[];
  retain(ids: readonly number[]): void;
  clear(): void;
}

export function createTargets(): Targets {
  const byId = new Map<number, Reference>();
  let nextId = 1;

  function add(target: Target): number {
    const id = nextId;
    nextId += 1;
    byId.set(id, {
      ...target,
      element: target.element === null ? null : new WeakRef(target.element),
    });
    return id;
  }

  function idOf(element: Element, record: ElementRecord): number {
    for (const [id, target] of byId) {
      if (
        target.element?.deref() === element &&
        target.record.fingerprint === record.fingerprint &&
        target.record.selector === record.selector
      )
        return id;
    }
    return add({ element, record });
  }

  function idOfRecord(record: ElementRecord, element: Element | null): number {
    // Two stored records can match the same node; each still has its own identity.
    return add({ element, record });
  }

  function get(id: number): Target | undefined {
    const target = byId.get(id);
    if (target === undefined) return undefined;

    return { ...target, element: target.element?.deref() ?? null };
  }

  function retain(ids: readonly number[]): void {
    const kept = new Set(ids);
    for (const id of byId.keys()) {
      if (!kept.has(id)) byId.delete(id);
    }
  }

  function liveElements(ids: readonly number[]): readonly Element[] {
    return ids.flatMap((id) => {
      const element = byId.get(id)?.element?.deref();
      return element?.isConnected === true ? [element] : [];
    });
  }

  return {
    idOf,
    idOfRecord,
    get,
    liveElements,
    retain,
    clear: () => byId.clear(),
  };
}
