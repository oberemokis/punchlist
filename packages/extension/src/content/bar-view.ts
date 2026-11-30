import { PICK_LIMIT } from "@punchlist/core";

import type { Build } from "./build.ts";
import { commentCount } from "./comment-count.ts";
import { hasFocus } from "./has-focus.ts";
import { keyChipsOf } from "./key-chips.ts";
import type { ShortcutLabels } from "./shortcut-labels.ts";

// The bar at the bottom of the page (P-ACT-5): the name, the comment count of this page, the hint
// for picking and the buttons to pick, finish picking, open the list, copy the prompt of the page,
// undo a deletion and turn Punchlist off. The name folds the bar down to itself and the count.
export interface BarActions {
  pickCommand(): void;
  finishPicking(): void;
  openList(): void;
  copyAll(): Promise<boolean>;
  undoDelete(): void;
  turnOff(): void;
}

export interface BarModel {
  readonly picking: boolean;
  readonly pickedCount: number;
  readonly atLimit: boolean;
  readonly count: number;
  // The list has something to show: items, or the notice that they could not be read.
  readonly listAvailable: boolean;
  // An item was just deleted and can still be restored.
  readonly undoAvailable: boolean;
  // Restoring the deleted item failed.
  readonly restoreFailed: boolean;
  // The extension was reloaded under this page; nothing can be saved until the page reloads.
  readonly stale: boolean;
}

export interface BarView {
  readonly root: HTMLElement;
  show(model: BarModel): void;
}

const STALE_HINT = "Расширение обновилось — перезагрузите страницу.";
const COPIED_LABEL = "Скопировано ✓";
const COPY_LABEL = "Скопировать промпт";
const COPIED_MS = 2000;

function hintOf(model: BarModel, keys: ShortcutLabels): string {
  if (model.stale) return STALE_HINT;
  if (model.picking) return pickingHintOf(model);
  if (model.restoreFailed) return "Не удалось вернуть комментарий.";
  if (model.undoAvailable) return "Комментарий удалён.";
  return `${keys.pick} — выбрать элемент · Shift+клик — несколько`;
}

function pickingHintOf(model: BarModel): string {
  if (model.atLimit) return `Лимит: ${PICK_LIMIT} элементов · Esc — отмена`;
  if (model.pickedCount === 0) return "Кликните элемент · Shift+клик — несколько";
  return "Shift+клик — ещё элемент · Esc — отмена";
}

function button(build: Build, text: string, onClick: () => void): HTMLButtonElement {
  return build("button", { text, attributes: { type: "button" }, onClick });
}

export function createBarView(
  build: Build,
  { actions, keys }: { readonly actions: BarActions; readonly keys: ShortcutLabels },
): BarView {
  let collapsed = false;
  let copiedTimer: ReturnType<typeof setTimeout> | undefined;
  let model: BarModel | null = null;

  const count = build("span", { className: "count" });
  const hint = build("span", { className: "hint", attributes: { role: "status" } });
  const brand = build("button", {
    text: "Punchlist",
    className: "brand",
    attributes: { type: "button", "aria-expanded": "true", title: "Свернуть панель" },
    onClick: toggleCollapsed,
  });
  const pick = button(build, "Выбрать", actions.pickCommand);
  pick.setAttribute("aria-keyshortcuts", "Alt+P");
  // "Done" and "Restore" hide themselves when used; focus moves to "Select" first, so it is
  // not lost, and the dialog returns it there when it closes.
  const done = button(build, "Готово", () => {
    pick.focus();
    actions.finishPicking();
  });
  done.className = "primary";
  const list = button(build, "Список", actions.openList);
  const copy = button(build, COPY_LABEL, () => void copyAll());
  copy.setAttribute("title", "Промпт по всем комментариям страницы, стандартный шаблон");
  const undo = button(build, "Вернуть", () => {
    pick.focus();
    actions.undoDelete();
  });
  const close = build("button", {
    text: "×",
    className: "close",
    attributes: {
      type: "button",
      "aria-label": "Выключить Punchlist. Комментарии сохранятся",
      title: "Выключить Punchlist. Комментарии сохранятся",
    },
    onClick: actions.turnOff,
  });
  const root = build("div", {
    className: "bar",
    attributes: { role: "toolbar", "aria-label": "Punchlist" },
    children: [
      build("div", { className: "bar-identity", children: [brand, count] }),
      build("div", { className: "bar-actions", children: [undo, done, pick, list, copy] }),
      close,
      hint,
    ],
  });

  function toggleCollapsed(): void {
    collapsed = !collapsed;
    if (model !== null) show(model);
  }

  async function copyAll(): Promise<void> {
    const copied = await actions.copyAll();
    if (!copied || !root.isConnected) return;

    clearTimeout(copiedTimer);
    copy.textContent = COPIED_LABEL;
    copiedTimer = setTimeout(() => {
      copy.textContent = COPY_LABEL;
    }, COPIED_MS);
  }

  function show(next: BarModel): void {
    model = next;
    const folded = collapsed && !next.picking;
    root.classList.toggle("picking", next.picking);
    root.classList.toggle("collapsed", folded);
    brand.setAttribute("aria-expanded", String(!folded));
    brand.title = folded ? "Развернуть панель" : "Свернуть панель";
    count.textContent = commentCount(next.count);
    const hintText = hintOf(next, keys);
    if (hint.textContent !== hintText) hint.replaceChildren(...keyChipsOf(build, hintText));

    pick.textContent = next.picking ? "Отмена" : "Выбрать";
    pick.classList.toggle("primary", !next.picking);
    pick.disabled = next.stale && !next.picking;
    done.textContent = `Готово · ${next.pickedCount}`;
    done.hidden = !next.picking || next.pickedCount === 0;
    list.hidden = next.picking;
    list.disabled = !next.listAvailable;
    copy.hidden = next.picking;
    copy.disabled = next.count === 0 || next.stale;
    const undoHidden = next.picking || !next.undoAvailable;
    // Restore expires on its own; focus must not fall out of the bar with it.
    if (undoHidden && hasFocus(undo)) (pick.disabled ? brand : pick).focus();
    undo.hidden = undoHidden;
    undo.disabled = next.stale;
  }

  return { root, show };
}
