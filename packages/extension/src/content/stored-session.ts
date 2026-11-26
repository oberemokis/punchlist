interface StoredSession {
  readonly read: () => Promise<unknown>;
  readonly watch: (listener: (value: unknown) => void) => () => void;
  readonly onValue: (value: unknown) => void;
  readonly onError: (error: unknown) => void;
}

// Reads a stored value once and follows its changes until stopped. The latest change wins over
// the first read when they cross, and a read that ends after the stop belongs to an old session.
export function followStored({ read, watch, onValue, onError }: StoredSession): () => void {
  let changed = false;
  let active = true;
  const stopWatching = watch((value) => {
    if (!active) return;
    changed = true;
    onValue(value);
  });

  void read().then(
    (value) => {
      if (!changed && active) onValue(value);
    },
    (error: unknown) => {
      if (!changed && active) onError(error);
    },
  );

  return () => {
    active = false;
    stopWatching();
  };
}
