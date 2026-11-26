// Puts a fixed-position box of the overlay exactly over an element of the page.
export function placeOver(box: HTMLElement, element: Element): void {
  const bounds = element.getBoundingClientRect();
  box.style.left = `${bounds.left}px`;
  box.style.top = `${bounds.top}px`;
  box.style.width = `${bounds.width}px`;
  box.style.height = `${bounds.height}px`;
}
