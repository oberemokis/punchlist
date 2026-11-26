// Calls every stop function in order, even when one of them throws: a stop that talks to the
// browser throws once the extension is reloaded, and the page must still lose every listener.
export function stopAll(stops: readonly ((() => void) | null)[]): void {
  for (const stop of stops) {
    try {
      stop?.();
    } catch (error) {
      console.warn("Punchlist: could not stop cleanly", error);
    }
  }
}
