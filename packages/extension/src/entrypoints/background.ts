import { envelope, parseBackgroundRequest } from "@punchlist/core";
import { browser } from "wxt/browser";
import { defineBackground } from "wxt/utils/define-background";

import { carryOut, lockNameOf } from "../background/carry-out.ts";
import { toggleTab } from "../background/toggle-tab.ts";

// The background: a service worker in Chromium and Safari, an event page in Firefox. It keeps
// no state in memory. It flips Punchlist on the toolbar icon and is the only writer of the
// stored items and, for the overlay's template editor, of the templates (docs/architecture.md, Background).
export default defineBackground(() => {
  browser.action.onClicked.addListener((tab) => {
    if (tab.id !== undefined) void toggleTab(tab.id);
  });

  browser.runtime.onMessage.addListener((message: unknown, sender, sendResponse) => {
    // Only this extension's own content scripts, from a tab, may write items.
    if (sender.id !== browser.runtime.id || sender.tab === undefined) return undefined;

    const parsed = parseBackgroundRequest(message);

    if (!parsed.ok) {
      console.warn("Punchlist: dropped a malformed request at", parsed.path);
      return undefined;
    }
    const request = parsed.value;

    // One write at a time across every tab, so two saves never read the same old value.
    function reply(accepted: boolean): void {
      sendResponse(envelope({ type: "operation:reply", accepted }));
    }

    async function handleRequest(): Promise<boolean> {
      if (request.type === "options:open") {
        await browser.runtime.openOptionsPage();
        return true;
      }
      return navigator.locks.request(lockNameOf(request), () =>
        carryOut({ request, storage: browser.storage.local, now: new Date() }),
      );
    }

    void handleRequest().then(reply, (error: unknown) => {
      console.warn("Punchlist: could not carry out the request", error);
      reply(false);
    });

    // Keeps the channel open for the answer; Chrome does not wait for a returned promise.
    return true;
  });
});
