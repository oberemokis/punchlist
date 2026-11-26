// Fills `{name}` placeholders in a template string. Values are inserted in one pass, so a value
// that itself contains `{name}` is never filled again, and page text cannot reach a placeholder.

const PLACEHOLDER = /\{(\w+)\}/gu;

/** Replaces every `{name}` with its value; a placeholder without a value stays as written. */
export function fillTemplate(template: string, values: Readonly<Record<string, string>>): string {
  return template.replace(PLACEHOLDER, (placeholder: string, name: string) =>
    Object.hasOwn(values, name) ? (values[name] ?? placeholder) : placeholder,
  );
}
