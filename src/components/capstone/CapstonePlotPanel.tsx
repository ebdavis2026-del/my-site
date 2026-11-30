const EDGE = 8;
/** DAGs: keep nodes fully inside the white panel. */
const DAG_SIDE = 8;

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
  /** `dag` = light grey with a little left/right margin around the graph. */
  variant?: "plot" | "dag";
}) {
  /** Plots: flush left so the y-axis label has the chart ground behind it. */
  const left = variant === "dag" ? DAG_SIDE : 0;
  const right = variant === "dag" ? DAG_SIDE : EDGE;
  const bottom = EDGE;
  const panelW = Math.max(0, w - left - right);
  const panelH = Math.max(0, h - bottom);

  return (
    <rect
      x={left}
      y={0}
      width={panelW}
      height={panelH}
      fill="var(--capstone-chart-bg)"
      stroke="#000000"
      strokeWidth={2.5}
    />
  );
}

/** Axis / title ink on the chart panel (avoids dark→light CSS remap). */
export const PLOT_INK = "#000000";
/** Use a slate that is NOT in the chart CSS remap list. */
export const PLOT_MUTED = "#3f3f46";
export const PLOT_GRID = "#94a3b8";
export const PLOT_AXIS = "#000000";

