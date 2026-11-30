// A tiny element builder for the overlay. Text goes in through textContent only: page data must
// never become markup (docs/architecture.md, Content script).
import { isSynthetic } from "./synthetic-event.ts";

export interface BuildOptions {
  readonly className?: string;
  readonly text?: string;
  readonly attributes?: Readonly<Record<string, string>>;
  readonly children?: readonly Node[];
  readonly onClick?: () => void;
}

export type Build = <Tag extends keyof HTMLElementTagNameMap>(
  tag: Tag,
  options?: BuildOptions,
) => HTMLElementTagNameMap[Tag];

export function builder(document: Document): Build {
  return (tag, options = {}) => {
    const element = document.createElement(tag);

    if (options.className !== undefined) element.className = options.className;
    if (options.text !== undefined) element.textContent = options.text;

    for (const [name, value] of Object.entries(options.attributes ?? {})) {
      element.setAttribute(name, value);
    }

    // One by one: spreading a long list into append() runs out of call arguments.
    for (const child of options.children ?? []) element.append(child);

    // A click that page script dispatches never acts (see isSynthetic).
    const { onClick } = options;
    if (onClick !== undefined) {
      element.addEventListener("click", (event) => {
        if (element.isConnected && !isSynthetic(event)) onClick();
      });
    }

    return element;
  };
}
