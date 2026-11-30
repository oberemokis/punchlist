import type { Build } from "./build.ts";
import { hasFocus } from "./has-focus.ts";
import { hueClassOf } from "./marker-hues.ts";
import type { ListActions, ListModel, ListRow } from "./panel-model.ts";

// The items of this page in the panel, by number; a row opens its item in the form (P-MARK-3).
// Pointing at a row outlines its elements on the page.
const LINE_BREAK = /\r\n|[\n\r\u0085\u2028\u2029]/u;

function firstLine(comment: string): string {
  const [first = ""] = comment.split(LINE_BREAK);
  return first;
}

const COPIED = "Скопировано ✓";
const COPIED_MS = 2000;

function copyLabel(selectedCount: number, rowCount: number): string {
  if (selectedCount > 0) return `Скопировать выбранные · ${selectedCount}`;
  return rowCount === 0 ? "Скопировать все" : `Скопировать все · ${rowCount}`;
}

interface ItemRow {
  readonly element: HTMLElement;
  readonly button: HTMLButtonElement;
  readonly title: HTMLElement;
  readonly detail: HTMLElement;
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
    attributes: { role: "alert" },
  });
  const rows = new Map<string, ItemRow>();
  const selectAll = build("input", {
    attributes: { type: "checkbox" },
    onClick: () => {
      if (selected.size === rows.size) selected.clear();
      else for (const id of rows.keys()) selected.add(id);
      changeSelection();
    },
  });
  const selection = build("span", { className: "muted", attributes: { role: "status" } });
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
  // The checked items, or every item when none is checked.
  function chosen(): readonly string[] | undefined {
    return selected.size === 0 ? undefined : [...selected];
  }

  // The confirmation stays until it times out or the items it was for change: a row is checked
  // or unchecked, or rows come or go. `scope` counts those changes, so a copy that resolves
  // after one does not confirm items it did not copy.
  let copied = false;
  let copiedTimer: ReturnType<typeof setTimeout> | undefined;
  let scope = 0;

  function showCopied(next: boolean): void {
    clearTimeout(copiedTimer);
    copied = next;
    if (next) copiedTimer = setTimeout(() => showCopied(false), COPIED_MS);
    showSelection();
  }

  function changeScope(): void {
    scope += 1;
    clearTimeout(copiedTimer);
    copied = false;
  }

  // Copies the standard prompt at once; the prompt view stays one click away for a template.
  const copy = build("button", {
    className: "primary",
    attributes: { type: "button" },
    onClick: () => {
      const copiedScope = scope;
      void actions.copyPrompt(chosen()).then((done) => {
        if (done && copiedScope === scope && copy.isConnected) showCopied(true);
      });
    },
  });
  const prompt = build("button", {
    text: "Открыть промпт",
    attributes: { type: "button" },
    onClick: () => actions.openPrompt(chosen()),
  });
  const close = build("button", {
    text: "Закрыть",
    attributes: { type: "button" },
    onClick: () => actions.close(),
  });
  const restore = build("button", {
    text: "Вернуть",
    attributes: { type: "button" },
    onClick: () => {
      close.focus();
      actions.undoDelete();
    },
  });
  // The bar is hidden under the open panel, so a deletion from here is restored from here.
  const undo = build("div", {
    className: "undo",
    attributes: { role: "status" },
    children: [build("span", { text: "Комментарий удалён." }), restore],
  });

  function showSelection(): void {
    for (const [id, { check }] of rows) check.checked = selected.has(id);
    selectAll.checked = rows.size > 0 && selected.size === rows.size;
    selectAll.indeterminate = selected.size > 0 && selected.size < rows.size;
    copy.textContent = copied ? COPIED : copyLabel(selected.size, rows.size);
    selection.textContent = selected.size === 0 ? "" : `Выбрано: ${selected.size} из ${rows.size}`;
  }

  function changeSelection(): void {
    changeScope();
    showSelection();
  }

  function itemRow(row: ListRow): ItemRow {
    const title = build("span", { className: "item-title" });
    const detail = build("span", { className: "item-detail" });
    const button = build("button", {
      className: "item",
      attributes: { type: "button" },
      children: [title, detail],
      onClick: () => actions.openItem(row.id),
    });
    const check = build("input", {
      attributes: { type: "checkbox" },
      onClick: () => {
        if (selected.has(row.id)) selected.delete(row.id);
        else selected.add(row.id);
        changeSelection();
      },
    });
    const element = build("li", {
      // The dot before the title has the color of the comment's marker on the page.
      className: hueClassOf(row.number),
      children: [build("label", { className: "item-check", children: [check] }), button],
    });
    element.addEventListener("pointerenter", () => actions.spotlightItem(row.id));
    element.addEventListener("pointerleave", () => actions.spotlightItem(null));
    button.addEventListener("focus", () => actions.spotlightItem(row.id));
    button.addEventListener("blur", () => actions.spotlightItem(null));
    return { element, button, title, detail, check };
  }

  const root = build("section", {
    className: "list",
    children: [
      build("header", {
        className: "panel-header",
        children: [build("h2", { text: "Комментарии на странице" })],
      }),
      undo,
      empty,
      notice,
      controls,
      items,
      build("div", {
        className: "panel-footer",
        children: [close, build("div", { className: "actions", children: [prompt, copy] })],
      }),
    ],
  });

  function update(model: ListModel): void {
    const ids = new Set(model.rows.map((row) => row.id));
    const rowsChanged = ids.size !== rows.size || [...rows.keys()].some((id) => !ids.has(id));
    if (rowsChanged) changeScope();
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
      const { element, title, detail, check } = entry;
      element.className = hueClassOf(row.number);
      const label = `${row.number}. ${firstLine(row.comment)}`;
      if (title.textContent !== label) title.textContent = label;
      detail.textContent = row.found ? row.detail : `${row.detail} · не найден на странице`;
      detail.classList.toggle("missing", !row.found);
      check.setAttribute("aria-label", `Выбрать комментарий ${label}`);

      const atIndex = items.children.item(index);
      if (atIndex !== element) items.insertBefore(element, atIndex);
    }

    const hasItems = model.rows.length > 0;
    empty.hidden = hasItems || model.readFailed;
    controls.hidden = !hasItems;
    items.hidden = !hasItems;
    prompt.disabled = !hasItems;
    copy.disabled = !hasItems;
    showSelection();
    // Restore expires on its own; focus must not fall out of the dialog with it.
    if (!model.undoAvailable && hasFocus(restore)) close.focus();
    undo.hidden = !model.undoAvailable;
    notice.textContent = [
      model.readFailed ? "Не удалось загрузить комментарии." : "",
      model.deleteFailed ? "Не удалось удалить комментарий. Попробуйте ещё раз." : "",
      model.restoreFailed ? "Не удалось вернуть комментарий." : "",
    ]
      .filter(Boolean)
      .join(" ");
    notice.hidden = notice.textContent === "";
  }

  return { root, update };
}
