/**
 * Shared capstone data colors — one meaning per hue across every chart.
 *
 * Shop 1 = green, Shop 2 = blue, average/ref = amber,
 * shortfall/need = red, recommended chrome = green,
 * legend frame = magenta, selected list words = green.
 */
export const CAPSTONE = {
  shop1: "#00B050",
  shop1Soft: "#66DD00",
  shop2: "#0066FF",
  shop2Soft: "#00B7FF",
  average: "#c2410c",
  median: "#c2185b",
  shortfall: "#FF6B6B",
  shortfallEdge: "#FF0000",
  need: "#b91c1c",
  accentPink: "#f9a8d4",
  /** Green for recommended-path rings on the DAG graph. */
  pathPink: "#15803d",
  /** Recommended chrome / path outline. */
  recommended: "#15803d",
  accentRed: "#dc2626",
  frameMagenta: "#c2185b",
  pathGreen: "#4ade80",
  pathGreenText: "#86efac",
  /** Black ink on the shared plot panel (not remapped by CSS). */
  plotInk: "#0a0a0a",
} as const;

/** Color for a candidate / pairing id (shop-1… → green, shop-2… → blue). */
export function colorForOption(id: string, index = 0): string {
  if (id.includes("shop-1") || id.endsWith("-1")) return CAPSTONE.shop1;
  if (id.includes("shop-2") || id.endsWith("-2")) return CAPSTONE.shop2;
  return [CAPSTONE.shop1, CAPSTONE.shop2, CAPSTONE.average, CAPSTONE.shortfallEdge][
    index % 4
  ];
}

export const STAFFING_COLORS: Record<string, string> = {
  "shop-1-with": CAPSTONE.shop1,
  "shop-1-without": CAPSTONE.shop1Soft,
  "shop-2-with": CAPSTONE.shop2,
  "shop-2-without": CAPSTONE.shop2Soft,
};
