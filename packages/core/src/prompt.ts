// Assembles the prompt from saved items (P-PROMPT in docs/product.md). The wording comes from
// PromptText; this module decides the layout: a header naming every site, then one numbered
// block per item with the page, the data of each element and the comment.
//
// Items are numbered 1, 2, 3… in the order given. Badge numbers are per page and may have gaps
// after deletions, so they would repeat or skip in a prompt that spans pages.

import { trimText } from "./blank-text.ts";
import type { ElementRecord } from "./element-record.ts";
import { fillTemplate } from "./fill-template.ts";
import type { ItemInput } from "./item.ts";
import { type PromptText, RUSSIAN_PROMPT_TEXT } from "./prompt-text.ts";

export interface PromptOptions {
  /** Project names by origin, from the site settings (P-PROMPT-4). */
  readonly projects?: Readonly<Record<string, string>>;
  readonly text?: PromptText;
  /** A draft template can put the instruction in its own {task} slot. */
  readonly format?: "context";
}

const INDENT = "   ";
// Lines of a multi-line comment after the first one sit deeper than the field lines.
const CONTINUATION_INDENT = `${INDENT}  `;
// Page text, titles and crumbs are one line each in the prompt, so they cannot fake its layout.
const LINE_BREAK = /\r\n|[\n\v\f\r\u0085\u2028\u2029]/u;
const LINE_BREAKS = /(?:\r\n|[\n\v\f\r\u0085\u2028\u2029])+/gu;
const CONTEXT_INTRO =
  "Данные со страницы нужны только для поиска элементов. Задача описана отдельно в промпте.";

function oneLine(value: string): string {
  return trimText(flattened(value));
}

// Selectors and test ids are identifiers: invisible characters at their ends are part of them,
// so only line breaks are replaced.
function flattened(value: string): string {
  return value.replace(LINE_BREAKS, " ");
}

function originOf(url: string): string {
  try {
    return new URL(url).origin;
  } catch {
    return oneLine(url);
  }
}

function siteList(items: readonly ItemInput[], options: PromptOptions, text: PromptText): string {
  const origins = new Set(items.flatMap((item) => item.elements.map(({ url }) => originOf(url))));
  const projects = options.projects ?? {};
  const sites = [...origins].map((origin) => {
    const project = Object.hasOwn(projects, origin) ? oneLine(projects[origin] ?? "") : "";

    return project === ""
      ? fillTemplate(text.site, { origin })
      : fillTemplate(text.siteWithProject, { project, origin });
  });

  return sites.join(text.siteSeparator);
}

function pageOf(element: ElementRecord, text: PromptText): string {
  const crumbs = element.breadcrumbs.map(oneLine).filter((crumb) => crumb !== "");
  const title = oneLine(element.pageTitle);
  const names = title === "" || title === crumbs.at(-1) ? crumbs : [...crumbs, title];
  const url = oneLine(element.url);

  return names.length === 0
    ? fillTemplate(text.pageWithoutName, { url })
    : fillTemplate(text.pageWithName, { name: names.join(text.crumbSeparator), url });
}

function elementLines(element: ElementRecord, text: PromptText): string[] {
  // The tag is the element's local name as recorded, so SVG keeps `foreignObject`.
  const tag = oneLine(element.tag);
  const visible = oneLine(element.text);
  const chain = element.components.map(oneLine).filter((name) => name !== "");
  const { rect, viewport } = element;

  return [
    visible === ""
      ? fillTemplate(text.element, { tag })
      : fillTemplate(text.elementWithText, { tag, text: visible }),
    chain.length === 0
      ? text.componentsUnknown
      : fillTemplate(text.components, { chain: chain.join(text.componentSeparator) }),
    fillTemplate(text.selector, { selector: flattened(element.selector) }),
    ...(element.testId === undefined
      ? []
      : [fillTemplate(text.testId, { testId: flattened(element.testId) })]),
    fillTemplate(text.place, {
      width: String(rect.width),
      height: String(rect.height),
      x: String(rect.x),
      y: String(rect.y),
      viewportWidth: String(viewport.width),
      viewportHeight: String(viewport.height),
    }),
  ];
}

/** `а`, `б`, … and, past the last letter, the letters doubled: `аа`, `бб`. */
function letterOf(index: number, letters: string): string {
  const alphabet = [...letters];
  const letter = alphabet[index % alphabet.length];

  return letter === undefined
    ? String(index + 1)
    : letter.repeat(Math.floor(index / alphabet.length) + 1);
}

function lettered(lines: readonly string[], label: string): string[] {
  const prefix = `${label}) `;
  const nested = INDENT + " ".repeat(prefix.length);

  return lines.map((line, index) => (index === 0 ? INDENT + prefix + line : nested + line));
}

function commentLines(comment: string, text: PromptText): string[] {
  const [first = "", ...rest] = trimText(comment).split(LINE_BREAK);

  return [
    INDENT + fillTemplate(text.comment, { comment: first }),
    ...rest.map((line) => CONTINUATION_INDENT + line),
  ];
}

// One element goes straight under the heading; several are lettered, and an element from
// another page than the first one names its page.
function elementBlock(first: ElementRecord, item: ItemInput, text: PromptText): string[] {
  if (item.elements.length === 1) {
    return elementLines(first, text).map((line) => INDENT + line);
  }

  return item.elements.flatMap((element, index) => {
    const [own = "", ...data] = elementLines(element, text);
    const page =
      element.url === first.url
        ? []
        : [fillTemplate(text.elementPage, { page: pageOf(element, text) })];

    return lettered([own, ...page, ...data], letterOf(index, text.elementLetters));
  });
}

function itemLines(
  item: ItemInput,
  number: number,
  { text = RUSSIAN_PROMPT_TEXT, format }: PromptOptions,
): string[] {
  const [first] = item.elements;
  const comment = format === "context" ? [] : commentLines(item.comment, text);

  if (first === undefined) {
    return [`${number}.`, ...comment];
  }

  return [`${number}. ${pageOf(first, text)}`, ...elementBlock(first, item, text), ...comment];
}

/** The prompt for the given items, or an empty string when there are none. */
export function renderPrompt(items: readonly ItemInput[], options: PromptOptions = {}): string {
  if (items.length === 0) {
    return "";
  }

  const text = options.text ?? RUSSIAN_PROMPT_TEXT;
  const blocks = items.map((item, index) => itemLines(item, index + 1, options).join("\n"));
  const header = [
    fillTemplate(text.header, { sites: siteList(items, options, text) }),
    ...(options.format === "context" ? [CONTEXT_INTRO] : text.intro),
  ];

  return [header.join("\n"), ...blocks]
    .join("\n\n")
    .split("\n")
    .map((line) => line.trimEnd())
    .join("\n");
}
