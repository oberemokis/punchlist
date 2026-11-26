# Template drafts need their original conflict-check baseline

Source: static trace of `packages/extension/src/entrypoints/options/main.ts` in staged diff `4f15a2f430b647e0a8051782a966b1ed368e1f03`, 2026-11-26.

The template editor reloads the complete list when it saves or deletes a template under the storage lock. That can refresh another template while a local draft for it remains based on the older value.

Why it matters: comparing the stored template to the refreshed list entry can accept a stale draft and overwrite the intervening edit, even with serialized writes.

How to apply: keep the expected name and body from when the local edit started with the draft, and compare that baseline inside the lock. Review the sequence “draft A, switch to B, another tab edits A, save B, reopen and save A.”
