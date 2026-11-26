// Pure logic of Punchlist: element description, unique selector, redaction, brush and marquee
// selection geometry, prompt rendering and the versioned stored-state schema. It works on DOM
// nodes handed to it and never touches extension APIs, storage, timers or global window/document.
export { escapeIdentifier } from "./escape-identifier.ts";
export { escapeString } from "./escape-string.ts";
export { type GeneratedTokenQuery, isGeneratedToken, type TokenKind } from "./generated-token.ts";
export { ALL_MASK_KINDS, type MaskKind, maskText } from "./mask-text.ts";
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
export { isStateClass } from "./state-class.ts";
