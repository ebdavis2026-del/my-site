const EDGE = 8;
/** DAGs: a little left/right margin around the graph. */
const DAG_SIDE = 16;
/**
 * Shared white reading panel for every SVG chart in the capstone packet.
 * Title + plot stay white (no grey header band).
 */
export function CapstonePlotPanel({
  w,
  h,
  variant = "plot",
  headerH: _headerH = 40,
}: {
  w: number;
  h: number;
  /** `dag` = white with a little left/right margin around the graph. */
  variant?: "plot" | "dag";
  /** Kept for call-site compatibility; header is white like the plot. */
  headerH?: number;
}) {
  /** Plots: flush left so the y-axis label has white behind it. */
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
      fill="#ffffff"
      stroke="#0a0a0a"
      strokeWidth={1.5}
    />
  );
}

/** Axis / title ink on the white panel (avoids dark→light CSS remap). */
export const PLOT_INK = "#0a0a0a";
/** Use a slate that is NOT in the chart CSS remap list. */
export const PLOT_MUTED = "#3f3f46";
export const PLOT_GRID = "#cbd5e1";
export const PLOT_AXIS = "#0a0a0a";

