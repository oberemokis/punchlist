import { envelope, parseContentCommand } from "@punchlist/core";
import { browser } from "wxt/browser";
import { defineContentScript } from "wxt/utils/define-content-script";

import { browserPorts } from "../content/browser-ports.ts";
import { createOverlay } from "../content/overlay.ts";

// The isolated content script. It is never declared in the manifest: the background injects it
// into the active tab on a user gesture (activeTab), so it carries no `matches`, which with
// runtime registration would add host permissions. It turns Punchlist on as soon as it runs.
// A newer copy injected into the same page invalidates this one through WXT's context, and this
// copy then removes everything it added (docs/architecture.md, Content script).
export default defineContentScript({
  registration: "runtime",
  main(context) {
    const overlay = createOverlay({ window, ports: browserPorts });

    function onMessage(
      message: unknown,
      sender: { id?: string },
      sendResponse: (answer: unknown) => void,
    ): undefined {
      if (!browserPorts.alive() || sender.id !== browser.runtime.id) return undefined;

      const parsed = parseContentCommand(message);
      if (!parsed.ok) {
        console.warn("Punchlist: dropped a malformed command at", parsed.path);
        return undefined;
      }

      sendResponse(
        envelope({ type: "operation:reply", accepted: overlay.command(parsed.value.type) }),
      );
      return undefined;
    }

    browser.runtime.onMessage.addListener(onMessage);

    context.onInvalidated(() => {
      try {
        browser.runtime.onMessage.removeListener(onMessage);
      } catch {
        // The extension context is gone after an update; nothing is left to remove.
      }
      overlay.dispose();
    });

    overlay.command("activate");
  },
});
