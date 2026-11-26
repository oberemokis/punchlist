/** A fresh document whose body holds the given markup; markup is test data, never page data. */
export function htmlPage(markup: string): Document {
  const doc = document.implementation.createHTMLDocument("page");
  doc.body.innerHTML = markup;
  return doc;
}

/** The single element matching `selector`; a missing element fails the test. */
export function pick(doc: Document, selector: string): Element {
  const element = doc.querySelector(selector);
  if (element === null) {
    throw new Error(`No element matches ${selector}`);
  }
  return element;
}
