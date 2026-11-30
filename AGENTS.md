# Agent instructions for Punchlist

Punchlist is a browser extension for UI review in Chromium browsers, Firefox and Safari on macOS. On a live page the user picks elements, writes a comment for each group of them, and the extension assembles one prompt for Claude Code with the page, the exact place of every element and what to change. There is no backend.

The repository holds the skeleton, the product and architecture documents and the agent workflow. Implementation has not started. What the product does is in [docs/product.md](docs/product.md), how it is built in [docs/architecture.md](docs/architecture.md), why in [docs/decisions.md](docs/decisions.md). The original brief for an in-app developer mode, which this extension replaces, is summarized in the decisions log.

## Sources of truth and precedence

- Explicit instructions from the user in the current conversation define scope and come first.
- This file is the canonical project instruction. The agent host is OpenCode: `.opencode/opencode.json` loads the project skills and restricts which skills may run. The repository has no `CLAUDE.md` and no `.claude/` directory. Project skills live in `.agents/skills/`, reviewer roles in `.agents/agents/`, shared memory in `.agents/memory/`.
- In this repository the project instructions, skills and roles take precedence over user-level instructions and skills (`~/.claude/CLAUDE.md`, `~/.claude/skills`, `~/.agents/skills`, `~/.config/opencode`). User-level references to skills that are not project skills do not apply here. The exceptions are `grill` and `humanizer`, which the user invokes manually.
- User-level rules that do not conflict with this file still apply, including tool choice, model choice, privacy and authorization rules.
- When the documents in `docs/` and the code disagree, stop and ask which one is right; do not silently follow either.

## Language

Everything in the repository is English: code, comments, documentation, agent instructions, skills, memory notes and commit messages. Chat replies follow the user's language. The one exception is user-facing text that the product renders in Russian (the default prompt template, UI strings); it lives in code as data, not in documentation.

## Task workflow

Use [work](.agents/skills/work/SKILL.md) to start, continue and complete a task, and [commit](.agents/skills/commit/SKILL.md) to prepare a commit. Load only the references the current step needs.

- There are no issues, task branches or pull requests. Work is committed directly on `main`, one change per commit.
- Every commit that changes code first passes a correctness review; every push first passes the full review of the unpushed commits. Routing, roles and verdicts are in [review-orchestration](.agents/skills/review-orchestration/SKILL.md).
- The repository has no remote yet. Push only on the user's explicit instruction once one exists. A `BLOCK` verdict stops the push until the fix is committed and the affected roles re-review it. `WARN` findings are reported, and the push waits for the user's decision.
- Reviewer memory notes are committed separately, right after the review, never mixed with code.
- The task brief and the completion report stay in the chat. A handoff file (`.handoff/HANDOFF.md`, ignored by Git) is written only when work moves to another session.
- Deliver the assigned result with verifiable evidence. Preserve unrelated changes in the working tree. A planning-only request does not authorize implementation.
- A change to behavior described in `docs/product.md` updates that document in the same commit. A change to a boundary in `docs/architecture.md` or a reversal of an entry in `docs/decisions.md` needs the user's agreement first.

## Accepted architecture boundaries

- Four packages with a fixed dependency direction, enforced by `no-restricted-imports` and `no-restricted-globals` in `.oxlintrc.json`:

  | Package | Owns | May depend on |
  | --- | --- | --- |
  | `@punchlist/core` | Pure logic: element description, unique selector, redaction, brush and marquee geometry, prompt rendering, stored-state schema and migrations | nothing; DOM types only, never `chrome`, `browser`, global `window` or `document`, storage or timers |
  | `@punchlist/extension` | WXT app: background, isolated content script with the overlay and the panel (form, item list, prompt), MAIN-world component reader, options page | `core`; `testing` in tests only |
  | `@punchlist/vite-plugin` | Vite plugin for target apps that stamps `data-component` on component roots in staging builds | `vite` as a peer; no `@punchlist/*` |
  | `@punchlist/testing` | DOM fixtures and fake component trees for tests | `core` |

- Plain TypeScript, no Effect. Expected failures in `core` are discriminated-union results; exceptions are for programmer errors and platform boundaries. Stored data and cross-context messages are parsed by hand-written guards in `core`; no schema library.
- Chromium (Chrome, Edge, Arc), Firefox 140+ on desktop and Safari on macOS, Manifest V3 in every browser, one WXT 0.21 codebase on Vite 8 with one build per browser, plus a userscript build of the same overlay for Tampermonkey (D18). Extension code uses the `browser` namespace, never `chrome`. The background is a service worker in Chromium and Safari and an event page in Firefox; it keeps no state in memory. There is no side panel: the form, the item list and the prompt live in a panel inside the page overlay, a native `<dialog>` opened with `showModal()`. Every UI (overlay, panel, options page) is plain DOM in TypeScript with no framework or component library; overlay and panel live inside a shadow root.
- No runtime dependencies beyond `wxt` and `@punchlist/core`. A new one needs a decision entry first (D16 in `docs/decisions.md`).
- Page access comes from `activeTab` on a user gesture, plus optional host permissions the user grants per site. No broad host permissions, no remote code, no network requests.
- Bun 1.3.5 manages packages and runs scripts. TypeScript 7.0.2 type-checks every package. Tests follow the five layers of D17: Vitest 5 with happy-dom (property tests with `fast-check`), Vitest browser mode in Chromium, Firefox and WebKit for selector parsing and the overlay and panel DOM, Playwright in Chromium with the built extension, and a manual pass in real browsers. oxlint and oxfmt lint and format.
- `core`, `testing` and `vite-plugin` export `src/*.ts` without a build step; only `extension` is built, by WXT.

## Validation

Run `bun run check` (lint, format check, type check per package, tests) after code changes and report its actual outcome. A change in `packages/extension` also runs `bun run build`. Never claim a check that did not run; an unrun check is a stated limitation. Details are in the [validation guide](.agents/skills/work/references/validation.md).

Repository-maintained agent tools are written in TypeScript and run through `bun run <script>`.

## Memory

- `.agents/memory/project/` holds confirmed facts about this repository and its environment (browser extension APIs, WXT, the toolchain, agent hosts) that any role needs. Each reviewer role owns `.agents/memory/<role>/`.
- Read the relevant index (`MEMORY.md`) before work in its area. Current instructions and owning sources take precedence over a note; a note records a past observation.
- Write only confirmed, reusable facts: one topic per file, with the source and date, why it matters and how to apply it, and one line per entry in `MEMORY.md`. Update an existing note instead of duplicating it. No secrets, transcripts, speculation or task status.
- Facts about this repository go only here. The host's private memory keeps only the user's working preferences.

## Context tools

Prefer lean-ctx tools for orientation, reads, search and commands when they are available; see the [lean-ctx guidance](.agents/skills/work/references/lean-ctx.md).

Keep secrets and credentials out of Git, memory and logs. Real pages used for manual checks may show customer data: never commit screenshots or prompts captured from them.
