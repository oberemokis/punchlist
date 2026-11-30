import { PICK_LIMIT } from "@punchlist/core";

import type { Build } from "./build.ts";
import { hasFocus } from "./has-focus.ts";

// The bar at the bottom of the page (P-ACT-5): the buttons to pick, finish picking, open the list,
// undo a deletion and turn Punchlist off, and a status line below them that is shown only when
// there is something to say.
export interface BarActions {
  pickCommand(): void;
  finishPicking(): void;
  openList(): void;
  openTemplates(): void;
  undoDelete(): void;
  turnOff(): void;
}

export interface BarModel {
  readonly picking: boolean;
  readonly pickedCount: number;
  readonly atLimit: boolean;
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
  const templates = button(build, "Шаблон", actions.openTemplates);
  templates.title = "Составить шаблон промпта";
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
      build("div", { className: "bar-actions", children: [undo, pick, done, list, templates] }),
      close,
      hint,
    ],
  });

  function show(next: BarModel): void {
    root.classList.toggle("picking", next.picking);
    // Every render passes here; rewriting the same text would make some screen readers repeat it.
    const hintText = hintOf(next);
    if (hint.textContent !== hintText) hint.textContent = hintText;

    pick.textContent = next.picking ? "Отмена" : "Выбрать";
    pick.classList.toggle("primary", !next.picking);
    pick.disabled = next.stale && !next.picking;
    done.textContent = `Готово · ${next.pickedCount}`;
    const doneHidden = !next.picking || next.pickedCount === 0;
    const listHidden = next.picking;
    const listDisabled = !next.listAvailable;
    const undoHidden = next.picking || !next.undoAvailable;
    // Buttons go away on their own (Restore expires, the last comment vanishes in another tab,
    // picking is cancelled with Escape);
    // focus must not fall out of the bar with them.
    const losesFocus =
      (doneHidden && hasFocus(done)) ||
      ((listHidden || listDisabled) && hasFocus(list)) ||
      (next.picking && hasFocus(templates)) ||
      (undoHidden && hasFocus(undo));
    if (losesFocus) (pick.disabled ? close : pick).focus();

    // Without comments there is nothing to list: the button stays, disabled, and says why.
    list.hidden = listHidden;
    list.disabled = listDisabled;
    list.title = listDisabled ? "Пока нет комментариев" : "";
    templates.hidden = next.picking;
    done.hidden = doneHidden;
    undo.hidden = undoHidden;
    undo.disabled = next.stale;
  }

  return { root, show };
}
