// The overlay shares the page's DOM, so page script can reach it and dispatch events that
// imitate the user: click Save or Delete, pick an element, type into the field. A browser marks
// such events `isTrusted: false`, and the overlay ignores them. happy-dom leaves `isTrusted`
// undefined, so only an explicit `false` counts; real engines always set it (tested in
// test/synthetic-event.browser.test.ts).
export function isSynthetic(event: Event): boolean {
  return event.isTrusted === false;
}
