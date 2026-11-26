// pushState and replaceState do not emit popstate. Check the address while the
// overlay is on, and recheck synchronously before actions that use page data.
export function watchPage(window: Window, changed: () => void): () => void {
  const controller = new AbortController();
  const { signal } = controller;
  window.addEventListener("popstate", changed, { signal });
  window.addEventListener("hashchange", changed, { signal });
  const timer = window.setInterval(changed, 200);

  return () => {
    window.clearInterval(timer);
    controller.abort();
  };
}
