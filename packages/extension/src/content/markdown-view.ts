import type { Build } from "./build.ts";

// Shows a prompt's Markdown as formatted text (P-PROMPT-1): headings, paragraphs, nested bullet
// and numbered lists, quotes, fenced code, code spans and bold. It covers what renderPrompt writes
// and the usual shapes of a user's template; anything else stays plain text. Every piece of text
// goes in as a text node, so page data inside the prompt never becomes markup.
const HEADING = /^(#{1,6}) +(.*)$/u;
const LIST_ITEM = /^( *)(?:([-*+])|(\d{1,9})[.)]) +(.*)$/u;
const QUOTE = /^ {0,3}> ?(.*)$/u;
const FENCE = /^ {0,3}(`{3,}|~{3,})/u;
const BACKTICKS = /`+/gu;
const BOLD = /\*\*(.+?)\*\*/gu;
const HEADING_LEVELS = 3;
// Deeper quotes are shown as text; a line of thousands of `>` must not recurse that deep.
const QUOTE_DEPTH = 8;
// Lists nest no deeper than this; a staircase of indented lines continues the deepest list.
const LIST_DEPTH = 8;

type Inline = string | HTMLElement;

interface OpenList {
  readonly indent: number;
  readonly ordered: boolean;
  readonly element: HTMLUListElement | HTMLOListElement;
}

function withBold(build: Build, text: string): Inline[] {
  const parts: Inline[] = [];
  let cursor = 0;

  for (const match of text.matchAll(BOLD)) {
    parts.push(text.slice(cursor, match.index), build("strong", { text: match[1] ?? "" }));
    cursor = match.index + match[0].length;
  }

  parts.push(text.slice(cursor));
  return parts.filter((part) => part !== "");
}

// A code span closes at the next run of exactly as many backticks (CommonMark); one space is
// stripped from each side when both are there and the content is not only spaces. Runs are
// grouped by length so that every run is looked at a bounded number of times.
function inlineOf(build: Build, text: string): Inline[] {
  const runs = [...text.matchAll(BACKTICKS)].map((match) => ({
    index: match.index,
    length: match[0].length,
  }));
  const byLength = new Map<number, number[]>();
  runs.forEach((run, position) => {
    const positions = byLength.get(run.length) ?? [];
    positions.push(position);
    byLength.set(run.length, positions);
  });
  const nextOfLength = new Map<number, number>();

  const parts: Inline[] = [];
  let cursor = 0;
  let position = 0;

  while (position < runs.length) {
    const open = runs[position];
    if (open === undefined) break;

    const positions = byLength.get(open.length) ?? [];
    let next = nextOfLength.get(open.length) ?? 0;
    while (next < positions.length && (positions[next] ?? Infinity) <= position) next += 1;
    nextOfLength.set(open.length, next);

    const closing = positions[next];
    const close = closing === undefined ? undefined : runs[closing];
    if (closing === undefined || close === undefined) {
      position += 1;
      continue;
    }

    let content = text.slice(open.index + open.length, close.index);
    if (
      content.length > 1 &&
      content.startsWith(" ") &&
      content.endsWith(" ") &&
      /[^ ]/u.test(content)
    ) {
      content = content.slice(1, -1);
    }

    for (const part of withBold(build, text.slice(cursor, open.index))) parts.push(part);
    parts.push(build("code", { text: content }));
    cursor = close.index + close.length;
    position = closing + 1;
  }

  for (const part of withBold(build, text.slice(cursor))) parts.push(part);
  return parts;
}

// Parts are added one by one throughout: a page address can hold hundreds of thousands of code
// spans, and spreading that many into one call runs out of call arguments.
function withInline<Target extends HTMLElement>(
  build: Build,
  element: Target,
  text: string,
): Target {
  for (const part of inlineOf(build, text)) element.append(part);
  return element;
}

function isBlockStart(line: string): boolean {
  return HEADING.test(line) || LIST_ITEM.test(line) || QUOTE.test(line) || FENCE.test(line);
}

function blocksOf(build: Build, lines: readonly string[], depth: number): HTMLElement[] {
  const blocks: HTMLElement[] = [];
  let lists: OpenList[] = [];
  let index = 0;

  function addItem(indent: number, number: string | undefined, text: string): void {
    const ordered = number !== undefined;
    while (lists.length > 0 && (lists.at(-1)?.indent ?? 0) > indent) lists.pop();

    const top = lists.at(-1);
    if (top !== undefined && top.indent === indent && top.ordered !== ordered) lists.pop();

    let list = lists.at(-1);
    const deeper = list !== undefined && list.indent < indent && lists.length < LIST_DEPTH;
    if (list === undefined || deeper) {
      const element = ordered
        ? build("ol", { attributes: { start: String(Number(number)) } })
        : build("ul");
      const parentItem = list?.element.lastElementChild;
      if (parentItem === null || parentItem === undefined) blocks.push(element);
      else parentItem.append(element);
      list = { indent, ordered, element };
      lists.push(list);
    }

    list.element.append(withInline(build, build("li"), text));
  }

  while (index < lines.length) {
    const line = lines[index] ?? "";
    const item = LIST_ITEM.exec(line);

    if (item !== null) {
      addItem(item[1]?.length ?? 0, item[3], item[4] ?? "");
      index += 1;
      continue;
    }
    lists = [];

    if (line.trim() === "") {
      index += 1;
      continue;
    }

    const heading = HEADING.exec(line);
    if (heading !== null) {
      const level = Math.min(heading[1]?.length ?? 1, HEADING_LEVELS);
      blocks.push(
        withInline(build, build("p", { className: `md-heading md-h${level}` }), heading[2] ?? ""),
      );
      index += 1;
      continue;
    }

    const fence = FENCE.exec(line)?.[1];
    if (fence !== undefined) {
      const body: string[] = [];
      index += 1;
      while (index < lines.length) {
        const closing = FENCE.exec(lines[index] ?? "")?.[1];
        const closes =
          closing !== undefined &&
          closing[0] === fence[0] &&
          closing.length >= fence.length &&
          (lines[index] ?? "").trim() === closing;
        index += 1;
        if (closes) break;
        body.push(lines[index - 1] ?? "");
      }
      blocks.push(build("pre", { children: [build("code", { text: body.join("\n") })] }));
      continue;
    }

    if (QUOTE.test(line) && depth < QUOTE_DEPTH) {
      const quoted: string[] = [];
      while (index < lines.length) {
        const inner = QUOTE.exec(lines[index] ?? "");
        if (inner === null) break;
        quoted.push(inner[1] ?? "");
        index += 1;
      }
      blocks.push(build("blockquote", { children: blocksOf(build, quoted, depth + 1) }));
      continue;
    }

    const paragraph = [line];
    index += 1;
    while (index < lines.length) {
      const next = lines[index] ?? "";
      if (next.trim() === "" || isBlockStart(next)) break;
      paragraph.push(next);
      index += 1;
    }
    blocks.push(withInline(build, build("p"), paragraph.join("\n")));
  }

  return blocks;
}

export function markdownBlocks(build: Build, markdown: string): HTMLElement[] {
  return blocksOf(build, markdown.split(/\r\n|\n|\r/u), 0);
}
