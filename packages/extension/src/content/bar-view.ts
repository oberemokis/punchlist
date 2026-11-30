import { PICK_LIMIT } from "@punchlist/core";

import type { Build } from "./build.ts";
import { hasFocus } from "./has-focus.ts";

// The bar at the bottom of the page (P-ACT-5): the buttons to pick, finish picking, open the list,
// copy the prompt of the page, undo a deletion and turn Punchlist off, and a status line below
// them that is shown only when there is something to say.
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

function hintOf(model: BarModel): string {
  if (model.stale) return STALE_HINT;
  if (model.picking) return pickingHintOf(model);
  if (model.restoreFailed) return "Не удалось вернуть комментарий.";
  if (model.undoAvailable) return "Комментарий удалён.";
  return "";
}

function pickingHintOf(model: BarModel): string {
  if (model.atLimit) return `Выбрано максимум: ${PICK_LIMIT} элементов.`;
  return model.pickedCount === 0 ? "Кликните элемент на странице." : "";
}

function button(build: Build, text: string, onClick: () => void): HTMLButtonElement {
  return build("button", { text, attributes: { type: "button" }, onClick });
}

export function createBarView(build: Build, actions: BarActions): BarView {
  let copiedTimer: ReturnType<typeof setTimeout> | undefined;

  const hint = build("span", { className: "hint", attributes: { role: "status" } });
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
      build("div", { className: "bar-actions", children: [undo, done, pick, list, copy] }),
      close,
      hint,
    ],
  });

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
    root.classList.toggle("picking", next.picking);
    // Every render passes here; rewriting the same text would make some screen readers repeat it.
    const hintText = hintOf(next);
    if (hint.textContent !== hintText) hint.textContent = hintText;

    pick.textContent = next.picking ? "Отмена" : "Выбрать";
    pick.classList.toggle("primary", !next.picking);
    pick.disabled = next.stale && !next.picking;
    done.textContent = `Готово · ${next.pickedCount}`;
    done.hidden = !next.picking || next.pickedCount === 0;
    const listHidden = next.picking || !next.listAvailable;
    const copyHidden = next.picking || next.count === 0;
    const undoHidden = next.picking || !next.undoAvailable;
    // Buttons go away on their own (Restore expires, the last comment vanishes in another tab);
    // focus must not fall out of the bar with them.
    const losesFocus =
      (listHidden && hasFocus(list)) ||
      (copyHidden && hasFocus(copy)) ||
      (undoHidden && hasFocus(undo));
    if (losesFocus) (pick.disabled ? close : pick).focus();

    // Without comments there is nothing to list or copy, so the buttons are not shown at all.
    list.hidden = listHidden;
    copy.hidden = copyHidden;
    copy.disabled = next.stale;
    undo.hidden = undoHidden;
    undo.disabled = next.stale;
  }

  return { root, show };
}
