import type { Build } from "./build.ts";
import { commentCount } from "./comment-count.ts";
import { PICK_LIMIT } from "@punchlist/core";

// The bar at the bottom of the page (P-ACT-5): the name, the comment count of this page, the hint
// for picking and the buttons to pick, open the list and turn Punchlist off.
export interface BarActions {
  pickCommand(): void;
  pickMultiple(): void;
  finishPicking(): void;
  openList(): void;
  turnOff(): void;
}

export interface BarModel {
  readonly picking: boolean;
  readonly multiple: boolean;
  readonly pickedCount: number;
  readonly atLimit: boolean;
  readonly count: number;
  // The extension was reloaded under this page; nothing can be saved until the page reloads.
  readonly stale: boolean;
}

export interface BarView {
  readonly root: HTMLElement;
  show(model: BarModel): void;
}

const IDLE_HINT = "Alt+P — выбрать элемент";
const PICKING_HINT = "Кликните элемент · Shift+клик — добавить · Esc — отмена";
const STALE_HINT = "Расширение обновилось — перезагрузите страницу.";

function hintOf(model: BarModel): string {
  if (model.stale) return STALE_HINT;
  if (model.multiple) {
    return model.atLimit
      ? `Достигнут лимит: ${PICK_LIMIT} элементов`
      : `Выбрано: ${model.pickedCount} из ${PICK_LIMIT} · повторный клик снимает выбор · Enter — готово`;
  }

  return model.picking ? PICKING_HINT : IDLE_HINT;
}

export function createBarView(build: Build, actions: BarActions): BarView {
  const count = build("span", { className: "count" });
  const hint = build("span", { className: "hint" });
  const pick = build("button", { attributes: { type: "button" }, onClick: actions.pickCommand });
  const multiple = build("button", {
    text: "Выбрать несколько",
    attributes: { type: "button" },
    onClick: actions.pickMultiple,
  });
  const done = build("button", {
    text: "Готово",
    className: "primary",
    attributes: { type: "button", "aria-keyshortcuts": "Enter" },
    onClick: actions.finishPicking,
  });
  const list = build("button", {
    text: "Список",
    attributes: { type: "button" },
    onClick: actions.openList,
  });
  const close = build("button", {
    text: "×",
    className: "close",
    attributes: { type: "button", "aria-label": "Выключить Punchlist" },
    onClick: actions.turnOff,
  });
  const root = build("div", {
    className: "bar",
    attributes: { role: "toolbar", "aria-label": "Punchlist" },
    children: [
      build("div", {
        className: "bar-header",
        children: [
          build("div", {
            className: "bar-identity",
            children: [build("strong", { className: "brand", text: "Punchlist" }), count],
          }),
          close,
        ],
      }),
      build("div", { className: "bar-actions", children: [pick, multiple, done, list] }),
      hint,
    ],
  });

  function show(model: BarModel): void {
    root.classList.toggle("picking", model.picking);
    count.textContent = commentCount(model.count);
    hint.textContent = hintOf(model);
    pick.textContent = model.picking ? "Отмена" : "Выбрать";
    pick.classList.toggle("primary", !model.picking);
    pick.disabled = model.stale && !model.picking;
    multiple.hidden = model.picking;
    multiple.disabled = model.stale;
    done.hidden = !model.multiple;
    done.disabled = model.stale || model.pickedCount === 0;
    list.hidden = model.picking;
  }

  return { root, show };
}
