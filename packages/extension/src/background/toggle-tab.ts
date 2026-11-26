import { envelope, parseOperationReply } from "@punchlist/core";
import { browser } from "wxt/browser";

const CONTENT_SCRIPT = "/content-scripts/overlay.js";

// The toolbar icon flips Punchlist in its tab (P-ACT-1). A content script already in the page
// answers the toggle; when nothing answers (never injected, or the page was reloaded), the
// script is injected under activeTab and turns itself on. Pages the extension may not touch,
// like the browser's own pages, reject the injection; there is nothing to show there.
export async function toggleTab(tabId: number): Promise<void> {
  try {
    await navigator.locks.request(`punchlist:toggle:${tabId}`, () => toggle(tabId));
  } catch (error) {
    console.warn("Punchlist: cannot run on this page", error);
  }
}

async function toggle(tabId: number): Promise<void> {
  try {
    const answer = parseOperationReply(
      await browser.tabs.sendMessage(tabId, envelope({ type: "toggle" })),
    );
    if (!answer.ok) console.warn("Punchlist: dropped a malformed toggle reply at", answer.path);
    else if (answer.value.accepted) return;
  } catch {
    // No content script listens in this tab yet.
  }

  await browser.scripting.executeScript({ target: { tabId }, files: [CONTENT_SCRIPT] });
}
