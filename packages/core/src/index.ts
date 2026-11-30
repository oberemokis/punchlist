// Pure logic of Punchlist: element description, unique selector, redaction, brush and marquee
// selection geometry, prompt rendering and the versioned stored-state schema. It works on DOM
// nodes handed to it and never touches extension APIs, storage, timers or global window/document.
export { type BackgroundRequest, parseBackgroundRequest } from "./background-request.ts";
export { isBlankText, trimText } from "./blank-text.ts";
export { type Box, parseBox, type Viewport } from "./box.ts";
export { findBreadcrumbs, type BreadcrumbOptions, type BreadcrumbResult } from "./breadcrumbs.ts";
export { cleanComponentChain } from "./component-chain.ts";
export {
  CONTENT_COMMAND_TYPES,
  type ContentCommand,
  type ContentCommandType,
  parseContentCommand,
} from "./content-command.ts";
export { type ElementRecord, parseElementRecord } from "./element-record.ts";
export { type ElementText, type ElementTextSource, elementText } from "./element-text.ts";
export { escapeIdentifier } from "./escape-identifier.ts";
export { escapeString } from "./escape-string.ts";
export { type GeneratedTokenQuery, isGeneratedToken, type TokenKind } from "./generated-token.ts";
export { type FingerprintParts, fingerprintOf } from "./fingerprint.ts";
export { type Item, type ItemInput, parseItem, parseItemInput } from "./item.ts";
export { applyItemChange, type ItemChange } from "./item-change.ts";
export { ALL_MASK_KINDS, type MaskKind, maskText } from "./mask-text.ts";
export { isSafeIdentifier } from "./safe-identifier.ts";
export {
  type Envelope,
  envelope,
  MESSAGE_VERSION,
  type OpenedMessage,
  openMessage,
} from "./message-envelope.ts";
export { type OperationReply, parseOperationReply } from "./operation-reply.ts";
export {
  type Draft,
  type EditingState,
  type IdleState,
  INITIAL_OVERLAY_STATE,
  type Notice,
  type OffState,
  type Original,
  type OverlayEffect,
  type OverlayEvent,
  type OverlayState,
  type PanelView,
  type PickingState,
  type Transition,
} from "./overlay-state.ts";
export { transition } from "./overlay-transition.ts";
export { pageKey, type PageKeyOptions, type PageKeyResult } from "./page-key.ts";
export { type ParseFailure, type ParseResult, type ParseSuccess } from "./parse-result.ts";
export {
  DRAG_THRESHOLD,
  isDrag,
  isInsideBox,
  isWithinPicked,
  marqueeBox,
  type MarqueeCandidate,
  marqueeTargets,
  outermost,
  type Point,
} from "./pick-geometry.ts";
export { PICK_LIMIT } from "./pick-limit.ts";
export { type Place, placeOf } from "./place.ts";
export { type PromptOptions, renderPrompt } from "./prompt.ts";
export { type PromptText, RUSSIAN_PROMPT_TEXT } from "./prompt-text.ts";
export {
  parsePromptTemplate,
  parseStoredTemplates,
  PROMPT_TEMPLATE_LIMIT,
  renderPromptTemplate,
  storedTemplates,
  TEMPLATE_NAME_LENGTH,
  TEMPLATE_TEXT_LENGTH,
  type PromptTemplate,
  type StoredTemplates,
} from "./prompt-template.ts";
export {
  applyTemplateChange,
  type TemplateChange,
  type TemplateChangeResult,
} from "./template-change.ts";
export {
  COMPONENT_NAME_MAX_LENGTH,
  COMPONENT_NAMES_LIMIT,
  parseReaderMessage,
  type ReaderMessage,
  REQUEST_ID_MAX_LENGTH,
} from "./reader-message.ts";
export {
  redactUrl,
  type UrlRedactionFailure,
  type UrlRedactionOptions,
  type UrlRedactionResult,
} from "./redact-url.ts";
export { isSecretParameter } from "./secret-parameter.ts";
export {
  buildSelector,
  type SelectorFailure,
  type SelectorOptions,
  type SelectorResult,
} from "./selector.ts";
export { compileSitePattern } from "./site-pattern.ts";
export { isStateClass } from "./state-class.ts";
export {
  backupKey,
  type BackedUpKey,
  ITEMS_KEY,
  shotKey,
  SITES_KEY,
  TABS_KEY,
  TEMPLATES_KEY,
  TEMPLATES_LOCK,
} from "./storage-keys.ts";
export {
  emptyItems,
  ITEMS_VERSION,
  parseStoredItems,
  type StoredItems,
  type StoredItemsResult,
} from "./stored-items.ts";
export { type StoredInvalid, type StoredNewer, type StoredResult } from "./stored-result.ts";
export {
  DEFAULT_SITE_SETTINGS,
  parseSiteSettings,
  parseStoredSites,
  type SiteSettings,
  type StoredSites,
  type StoredSitesResult,
  SITES_VERSION,
} from "./stored-sites.ts";
export {
  cleanText,
  OWN_NODE_ATTRIBUTE,
  TEXT_MAX_LENGTH,
  visibleText,
  type VisibleTextOptions,
} from "./visible-text.ts";
