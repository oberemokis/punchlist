import type { Build } from "./build.ts";
import type { ListActions, ListModel, ListRow } from "./panel-model.ts";

// The items of this page in the panel, by number; a row opens its item in the form (P-MARK-3).
const LINE_BREAK = /\r\n|[\n\r\u0085\u2028\u2029]/u;

function firstLine(comment: string): string {
  const [first = ""] = comment.split(LINE_BREAK);
  return first;
}

function itemRow(build: Build, row: ListRow, actions: ListActions): HTMLElement {
  return build("li", {
    children: [
      build("button", {
        className: "item",
        attributes: { type: "button" },
        onClick: () => actions.openItem(row.id),
      }),
    ],
  });
}

export interface ListBody {
  readonly root: HTMLElement;
  update(model: ListModel): void;
}

export function buildList(build: Build, actions: ListActions): ListBody {
  const empty = build("p", { className: "empty", text: "На этой странице пока нет комментариев." });
  const items = build("ol", { className: "items" });
  const notice = build("p", {
    className: "notice",
    attributes: { role: "status" },
  });
  const rows = new Map<string, HTMLElement>();
  const prompt = build("button", {
    text: "Промпт",
    className: "primary",
    attributes: { type: "button" },
    onClick: () => actions.openPrompt(),
  });

  const root = build("section", {
    className: "list",
    children: [
      build("h2", { text: "Комментарии на странице" }),
      empty,
      items,
      notice,
      build("div", {
        className: "actions",
        children: [
          prompt,
          build("button", {
            text: "Закрыть",
            attributes: { type: "button" },
            onClick: () => actions.close(),
          }),
        ],
      }),
    ],
  });

  function update(model: ListModel): void {
    const ids = new Set(model.rows.map((row) => row.id));
    for (const [id, element] of rows) {
      if (ids.has(id)) continue;
      element.remove();
      rows.delete(id);
    }

    for (const [index, row] of model.rows.entries()) {
      const element = rows.get(row.id) ?? itemRow(build, row, actions);
      rows.set(row.id, element);
      const label = `${row.number}. ${firstLine(row.comment)}`;
      const button = element.firstElementChild;
      if (button !== null && button.textContent !== label) button.textContent = label;

      const atIndex = items.children.item(index);
      if (atIndex !== element) items.insertBefore(element, atIndex);
    }

    const hasItems = model.rows.length > 0;
    empty.hidden = hasItems || model.readFailed;
    items.hidden = !hasItems;
    prompt.disabled = !hasItems;
    notice.textContent = [
      model.readFailed ? "Не удалось загрузить комментарии." : "",
      model.deleteFailed ? "Не удалось удалить комментарий. Попробуйте ещё раз." : "",
    ]
      .filter(Boolean)
      .join(" ");
    notice.hidden = notice.textContent === "";
  }

  return { root, update };
}
