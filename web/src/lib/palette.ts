// Data colors. Validated with the dataviz palette checker against the chart surface
// (#0d1117, dark mode): lightness band, chroma floor, adjacent CVD ΔE ≥ 10.1, contrast ≥ 3:1.
//
// Rules: GPU identity follows the GPU's position inside its node (fixed order, never cycled,
// never repainted by filters). Text never wears these colors — only marks (lines, swatches, bars).

export const GPU_SERIES = [
  "#338ced", // blue
  "#e76624", // orange
  "#00a888", // aqua
  "#d28e05", // yellow
  "#e24d8b", // magenta
  "#0aac23", // green
  "#9887ef", // violet
  "#eb6263", // red
] as const;

/** Slot 9+ folds into a neutral; identity is then carried by the legend label + tooltip. */
export const OVERFLOW_SERIES = "#7b8597";

export function gpuColor(position: number): string {
  return position >= 0 && position < GPU_SERIES.length ? GPU_SERIES[position] : OVERFLOW_SERIES;
}

/** Measures (not identities): utilization & VRAM meters, host CPU & memory lines. */
export const MEASURE = {
  util: "#338ced",
  vram: "#9887ef",
  cpu: "#338ced",
  mem: "#e76624",
} as const;

/** Chart chrome. */
export const CHART = {
  surface: "#0d1117",
  grid: "rgba(148,163,184,0.08)",
  baseline: "rgba(148,163,184,0.22)",
  crosshair: "rgba(203,213,225,0.45)",
  warn: "#fbbf24",
  crit: "#fb7185",
} as const;
