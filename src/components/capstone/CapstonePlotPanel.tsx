const EDGE = 0;
/** DAGs: graph fills the white square edge-to-edge. */
const DAG_PAD = 0;
/** Plot frame: flush to the chart edge so the graph fits the white square. */
const TOP = 0;

/**
 * Shared reading panel for every SVG chart in the capstone packet.
 * Color matches `--capstone-chart-bg` (#e9e7e3).
 */
export function CapstonePlotPanel({
  w,
  h,
  variant = "plot",
}: {
  w: number;
  h: number;
  /** `dag` = light grey frame with margin so nodes stay inside. */
  variant?: "plot" | "dag";
}) {
  /** Plots: flush left so the y-axis label has the chart ground behind it. */
  const left = variant === "dag" ? DAG_PAD : EDGE;
  const right = variant === "dag" ? DAG_PAD : EDGE;
  const top = TOP;
  const bottom = variant === "dag" ? DAG_PAD : EDGE;
  const panelW = Math.max(0, w - left - right);
  const panelH = Math.max(0, h - top - bottom);

  return (
    <rect
      x={left}
      y={top}
      width={panelW}
      height={panelH}
      fill={variant === "dag" ? "transparent" : "var(--capstone-chart-bg)"}
    />
  );
}

/** Axis / title ink on the chart panel (avoids dark→light CSS remap). */
export const PLOT_INK = "#000000";
/** Use a slate that is NOT in the chart CSS remap list. */
export const PLOT_MUTED = "#3f3f46";
export const PLOT_GRID = "#94a3b8";
export const PLOT_AXIS = "#000000";

