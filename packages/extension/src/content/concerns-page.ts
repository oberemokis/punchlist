// A changed attribute of the overlay host, or the host itself coming and going, is no page change.
export function concernsPage(record: MutationRecord, host: Element): boolean {
  if (record.target === host) return false;
  if (record.type !== "childList") return true;

  const changed = [...record.addedNodes, ...record.removedNodes];
  return changed.length === 0 || changed.some((node) => node !== host);
}
