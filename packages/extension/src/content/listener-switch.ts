// A set of page listeners that runs only while the overlay wants it. `set` with a context starts
// the listeners once; `set(null)` stops them. The context does not change while they run: the
// overlay stops every switch before it mounts a new UI.
export interface ListenerSwitch<Context> {
  set(context: Context | null): void;
}

export function listenerSwitch<Context>(
  start: (context: Context) => () => void,
): ListenerSwitch<Context> {
  let stop: (() => void) | null = null;

  return {
    set(context) {
      if (context !== null) {
        stop ??= start(context);
        return;
      }

      const running = stop;
      stop = null;
      running?.();
    },
  };
}
