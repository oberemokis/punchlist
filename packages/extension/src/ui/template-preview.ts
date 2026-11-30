import {
  type ItemInput,
  renderPrompt,
  renderPromptTemplate,
  TEMPLATE_TEXT_LENGTH,
} from "@punchlist/core";

const SAMPLE_TASK = "Сделать кнопку заметнее";

// A made-up comment rendered by the standard prompt itself, so the editor shows what a template
// produces without reading any stored item and the sample never drifts from the real layout.
const SAMPLE_ITEM: ItemInput = {
  id: "sample",
  comment: SAMPLE_TASK,
  elements: [
    {
      url: "https://example.com/orders",
      pageTitle: "Заказы",
      breadcrumbs: [],
      tag: "button",
      text: "Оплатить",
      components: ["OrdersView", "OrdersTable", "UiButton"],
      selector: '[data-testid="pay"]',
      rect: { x: 840, y: 212, width: 120, height: 32 },
      viewport: { width: 1280, height: 900 },
      fingerprint: "",
    },
  ],
};

function count(body: string, marker: string): number {
  return body.split(marker).length - 1;
}

/**
 * Why a template body cannot be saved, in the words the editor shows, or null when it can.
 * Mirrors the body rules of parsePromptTemplate so each failure gets its own explanation.
 */
export function bodyProblemOf(body: string): string | null {
  if (body.trim() === "") return "Введите текст шаблона.";
  if (body.length > TEMPLATE_TEXT_LENGTH)
    return `Текст шаблона длиннее ${TEMPLATE_TEXT_LENGTH} символов.`;
  if (count(body, "{prompt}") === 0) return "Добавьте маркер {prompt}.";
  if (count(body, "{prompt}") > 1) return "Маркер {prompt} должен встречаться один раз.";
  if (count(body, "{task}") > 1) return "Маркер {task} может встречаться не больше одного раза.";
  return null;
}

/** The sample prompt a template body produces, filled the way the comment form fills it. */
export function previewOf(body: string): string {
  const problem = bodyProblemOf(body);
  if (problem !== null) return `${problem} Пример появится после исправления.`;

  const hasTask = body.includes("{task}");
  const prompt = renderPrompt([SAMPLE_ITEM], hasTask ? { format: "context" } : {});
  return renderPromptTemplate(
    { id: "preview", name: "preview", body },
    { prompt, task: SAMPLE_TASK },
  );
}

/**
 * Inserts a marker at the caret of the template body, replacing any selected text. Script edits
 * bypass maxlength, so an insertion that would overflow it is refused and reported as false.
 */
export function insertMarker(body: HTMLTextAreaElement, marker: string): boolean {
  const kept = body.value.length - (body.selectionEnd - body.selectionStart);
  if (body.maxLength >= 0 && kept + marker.length > body.maxLength) return false;

  body.focus();
  body.setRangeText(marker, body.selectionStart, body.selectionEnd, "end");
  return true;
}
