import type { Build } from "./build.ts";
import type { ListActions, ListModel, ListRow } from "./panel-model.ts";

// The items of this page in the panel, by number; a row opens its item in the form (P-MARK-3).
const LINE_BREAK = /\r\n|[\n\r\u0085\u2028\u2029]/u;

function firstLine(comment: string): string {
  const [first = ""] = comment.split(LINE_BREAK);
  return first;
}

interface ItemRow {
  readonly element: HTMLElement;
  readonly button: HTMLButtonElement;
  readonly check: HTMLInputElement;
}

export interface ListBody {
  readonly root: HTMLElement;
  update(model: ListModel): void;
}

export function buildList(build: Build, actions: ListActions, selected: Set<string>): ListBody {
  const empty = build("p", { className: "empty", text: "На этой странице пока нет комментариев." });
  const items = build("ol", { className: "items" });
  const notice = build("p", {
    className: "notice",
    attributes: { role: "status" },
  });
  const rows = new Map<string, ItemRow>();
  const selectAll = build("input", {
    attributes: { type: "checkbox" },
    onClick: () => {
      if (selected.size === rows.size) selected.clear();
      else for (const id of rows.keys()) selected.add(id);
      showSelection();
    },
  });
  const selection = build("span", { attributes: { role: "status" } });
  const controls = build("div", {
    className: "history-controls",
    children: [
      build("label", {
        className: "checkbox-label",
        children: [selectAll, build("span", { text: "Выбрать все" })],
      }),
      selection,
    ],
  });
  const prompt = build("button", {
    text: "Промпт всех",
    attributes: { type: "button" },
    onClick: () => actions.openPrompt(),
  });
  const selectedPrompt = build("button", {
    text: "Промпт выбранных",
    className: "primary",
    attributes: { type: "button" },
    onClick: () => {
      if (selected.size > 0) actions.openPrompt([...selected]);
    },
  });

  function showSelection(): void {
    for (const [id, { check }] of rows) check.checked = selected.has(id);
    selectAll.checked = rows.size > 0 && selected.size === rows.size;
    selectAll.indeterminate = selected.size > 0 && selected.size < rows.size;
    selectedPrompt.disabled = selected.size === 0;
    selection.textContent = `Выбрано: ${selected.size} из ${rows.size}`;
  }

  function itemRow(row: ListRow): ItemRow {
    const button = build("button", {
      className: "item",
      attributes: { type: "button" },
      onClick: () => actions.openItem(row.id),
    });
    const check = build("input", {
      attributes: { type: "checkbox" },
      onClick: () => {
        if (selected.has(row.id)) selected.delete(row.id);
        else selected.add(row.id);
        showSelection();
      },
    });
    return { element: build("li", { children: [check, button] }), button, check };
  }

  const root = build("section", {
    className: "list",
    children: [
      build("header", {
        className: "panel-header",
        children: [
          build("h2", { text: "Комментарии на странице" }),
          build("p", { className: "muted", text: "Выберите, какие записи включить в промпт." }),
        ],
      }),
      empty,
      controls,
      items,
      notice,
      build("div", {
        className: "panel-footer",
        children: [
          build("button", {
            text: "Закрыть",
            className: "quiet",
            attributes: { type: "button" },
            onClick: () => actions.close(),
          }),
          build("div", { className: "actions", children: [prompt, selectedPrompt] }),
        ],
      }),
    ],
  });

  function update(model: ListModel): void {
    const ids = new Set(model.rows.map((row) => row.id));
    for (const id of selected) {
      if (!ids.has(id)) selected.delete(id);
    }
    for (const [id, { element }] of rows) {
      if (ids.has(id)) continue;
      element.remove();
      rows.delete(id);
    }

    for (const [index, row] of model.rows.entries()) {
      const entry = rows.get(row.id) ?? itemRow(row);
      rows.set(row.id, entry);
      const { element, button, check } = entry;
      const label = `${row.number}. ${firstLine(row.comment)}`;
      if (button.textContent !== label) button.textContent = label;
      check.setAttribute("aria-label", `Выбрать комментарий ${label}`);

      const atIndex = items.children.item(index);
      if (atIndex !== element) items.insertBefore(element, atIndex);
    }

    const hasItems = model.rows.length > 0;
    empty.hidden = hasItems || model.readFailed;
    controls.hidden = !hasItems;
    items.hidden = !hasItems;
    prompt.disabled = !hasItems;
    showSelection();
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
