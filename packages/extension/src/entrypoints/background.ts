// Background: a service worker in Chromium and Safari, an event page in Firefox. The browser may
// stop it at any moment, so it keeps no state in memory: everything lives in browser.storage.
// Later it toggles Punchlist on the toolbar icon and the commands, injects the content scripts on
// the user's gesture, writes the items and captures screenshots for the in-page panel.
export default defineBackground(() => {
  // Nothing yet.
});
