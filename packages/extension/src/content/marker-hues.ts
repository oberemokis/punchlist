// Every saved comment is drawn in a color of its own, so a badge, an outline and a list row can
// be matched by eye. The colors repeat after eight comments; each one is dark enough for the
// white number on its badge (contrast at least 4.5).
const MARKER_COLORS = [
  "#b8552e",
  "#2563eb",
  "#15803d",
  "#7c3aed",
  "#be185d",
  "#0f766e",
  "#a16207",
  "#475569",
] as const;

// The class that gives a marker the color of its comment number.
export function hueClassOf(number: number): string {
  const count = MARKER_COLORS.length;
  // A number that is not finite has no turn; it takes the first color.
  const turn = Number.isFinite(number) ? Math.trunc(number) - 1 : 0;
  return `hue-${((turn % count) + count) % count}`;
}

// The rules that paint every hue class: the dashed outline and its tint, the badge (also under the pointer, where the theme's button hover would otherwise win), and the dot
// of the comment's row in the list.
export function markerHueCss(): string {
  return MARKER_COLORS.map(
    (color, index) => `
.box.marker.hue-${index} { outline-color: ${color}bf; background: ${color}0f; }
.marker-badge.hue-${index},
button.marker-badge.hue-${index}:hover:enabled { background: ${color}; }
.items li.hue-${index} .item-title::before { background: ${color}; }`,
  ).join("");
}
