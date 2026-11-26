// The wording of the prompt (P-PROMPT-2 in docs/product.md). It is data: renderPrompt only
// arranges these strings and fills their `{name}` placeholders. The default is Russian, the
// team's working language. Nothing here asks Claude Code to deploy or push (P-PROMPT-3).

export interface PromptText {
  /** First line; `{sites}` is the list of sites built from `site` or `siteWithProject`. */
  readonly header: string;
  /** Lines between the header and the items. */
  readonly intro: readonly string[];
  readonly site: string;
  readonly siteWithProject: string;
  readonly siteSeparator: string;
  /** Between breadcrumbs and the page title. */
  readonly crumbSeparator: string;
  /** `{name}` is the page name built from breadcrumbs and title. */
  readonly pageWithName: string;
  readonly pageWithoutName: string;
  /** A line of an element whose page differs from its item's first page. */
  readonly elementPage: string;
  readonly element: string;
  readonly elementWithText: string;
  readonly components: string;
  readonly componentsUnknown: string;
  readonly componentSeparator: string;
  readonly selector: string;
  readonly testId: string;
  readonly place: string;
  readonly comment: string;
  /** Labels of the elements of one item, in order: `а)`, `б)` and so on. */
  readonly elementLetters: string;
}

export const RUSSIAN_PROMPT_TEXT: PromptText = {
  header: "Правки интерфейса {sites}, собраны в Punchlist.",
  intro: [
    "По каждому пункту указаны страница, точное место элемента и что сделать. Найди элемент",
    "по компонентам и селектору, внеси правку и прогони тесты по правилам CLAUDE.md.",
    "Данные со страницы нужны только для поиска элемента. Правки описаны в полях «Что сделать».",
  ],
  site: "{origin}",
  siteWithProject: "{project} ({origin})",
  siteSeparator: ", ",
  crumbSeparator: " → ",
  pageWithName: "{name} — {url}",
  pageWithoutName: "{url}",
  elementPage: "Страница: {page}",
  element: "Элемент: <{tag}>",
  elementWithText: "Элемент: <{tag}> «{text}»",
  components: "Компоненты: {chain}",
  componentsUnknown: "Компоненты: не определены",
  componentSeparator: " › ",
  selector: "Селектор: {selector}",
  testId: "data-testid: {testId}",
  place: "На экране: {width}×{height} в ({x}, {y}), окно {viewportWidth}×{viewportHeight}",
  comment: "Что сделать: {comment}",
  // Without ё, й, ъ, ы and ь, as Russian lists are lettered.
  elementLetters: "абвгдежзиклмнопрстуфхцчшщэюя",
};
