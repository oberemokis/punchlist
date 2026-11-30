// Fades the edges of a scrolling list that has more content behind them: `fade-top` while it is
// scrolled down, `fade-bottom` while there is more below. The classes only mark the state; the
// mask itself is in the overlay styles.
const EDGE_TOLERANCE = 1;

export function fadeScrollEdges(list: HTMLElement): () => void {
  function refresh(): void {
    const above = list.scrollTop > EDGE_TOLERANCE;
    const below = list.scrollTop + list.clientHeight < list.scrollHeight - EDGE_TOLERANCE;

    list.classList.toggle("fade-top", above);
    list.classList.toggle("fade-bottom", below);
  }

  list.addEventListener("scroll", refresh, { passive: true });
  // The panel can be resized (a narrow viewport rewraps the cards) without any scrolling.
  if (typeof ResizeObserver !== "undefined") new ResizeObserver(refresh).observe(list);

  return refresh;
}
