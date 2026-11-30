// Assembles the prompt from saved items (P-PROMPT in docs/product.md). The wording comes from
// PromptText; this module decides the Markdown layout: a title naming every site, then one
// numbered section per item with the page, a list of the data of each element and the comment.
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

// Data of a lettered element nests under it.
const NESTED = "  ";
const BACKTICKS = /`+/gu;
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

// Identifiers and the tag go into inline code, so the page cannot turn them into Markdown or
// HTML. The fence is longer than any run of backticks inside. Markdown strips one space from
// each side of a span that has one on both sides and is not all spaces, so such a value, and
// one that starts or ends with a backtick, gets a space of padding on each side.
function code(value: string): string {
  // A loop, not a spread into Math.max: a page can set a test ID with more runs than V8 takes
  // as call arguments.
  let longest = 0;
  for (const [run] of value.matchAll(BACKTICKS)) longest = Math.max(longest, run.length);

  const fence = "`".repeat(longest + 1);
  const spaced = value.startsWith(" ") && value.endsWith(" ") && /[^ ]/u.test(value);
  const padded = spaced || value.startsWith("`") || value.endsWith("`");

  return padded ? `${fence} ${value} ${fence}` : `${fence}${value}${fence}`;
}

function elementLines(element: ElementRecord, text: PromptText): string[] {
  // The tag is the element's local name as recorded, so SVG keeps `foreignObject`.
  const tag = code(`<${oneLine(element.tag)}>`);
  const visible = oneLine(element.text);
  const chain = element.components.map(oneLine).filter((name) => name !== "");
  const { rect, viewport } = element;

  return [
    visible === ""
      ? fillTemplate(text.element, { tag })
      : fillTemplate(text.elementWithText, { tag, text: visible }),
    chain.length === 0
      ? text.componentsUnknown
      : fillTemplate(text.components, { chain: chain.map(code).join(text.componentSeparator) }),
    fillTemplate(text.selector, { selector: code(flattened(element.selector)) }),
    ...(element.testId === undefined
      ? []
      : [fillTemplate(text.testId, { testId: code(flattened(element.testId)) })]),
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

// A one-line comment follows its bold label; a longer one goes into a quote under it, so its
// own lines cannot be mistaken for the next item or field.
function commentLines(comment: string, text: PromptText): string[] {
  const label = `**${text.commentLabel}**`;
  const lines = trimText(comment).split(LINE_BREAK);

  if (lines.length === 1) {
    return [`${label} ${lines[0] ?? ""}`];
  }

  return [label, "", ...lines.map((line) => (line === "" ? ">" : `> ${line}`))];
}

// One element is a plain list of its data; several are lettered items with their data nested,
// and an element from another page than the first one names its page.
function elementBlock(first: ElementRecord, item: ItemInput, text: PromptText): string[] {
  if (item.elements.length === 1) {
    return elementLines(first, text).map((line) => `- ${line}`);
  }

  return item.elements.flatMap((element, index) => {
    const [own = "", ...data] = elementLines(element, text);
    const page =
      element.url === first.url
        ? []
        : [fillTemplate(text.elementPage, { page: pageOf(element, text) })];
    const letter = letterOf(index, text.elementLetters);

    return [`- ${letter}) ${own}`, ...[...page, ...data].map((line) => `${NESTED}- ${line}`)];
  });
}

function itemLines(
  item: ItemInput,
  number: number,
  { text = RUSSIAN_PROMPT_TEXT, format }: PromptOptions,
): string[] {
  const [first] = item.elements;
  const heading = first === undefined ? `## ${number}.` : `## ${number}. ${pageOf(first, text)}`;
  const elements = first === undefined ? [] : ["", ...elementBlock(first, item, text)];
  const comment = format === "context" ? [] : ["", ...commentLines(item.comment, text)];

  return [heading, ...elements, ...comment];
}

/** The prompt for the given items, or an empty string when there are none. */
export function renderPrompt(items: readonly ItemInput[], options: PromptOptions = {}): string {
  if (items.length === 0) {
    return "";
  }

  const text = options.text ?? RUSSIAN_PROMPT_TEXT;
  const blocks = items.map((item, index) => itemLines(item, index + 1, options).join("\n"));
  const header = [
    `# ${fillTemplate(text.header, { sites: siteList(items, options, text) })}`,
    "",
    ...(options.format === "context" ? [CONTEXT_INTRO] : text.intro),
  ];

  return [header.join("\n"), ...blocks]
    .join("\n\n")
    .split("\n")
    .map((line) => line.trimEnd())
    .join("\n");
}
