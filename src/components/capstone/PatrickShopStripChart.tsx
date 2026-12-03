import {
  ChartConclusion,
  ChartTitle,
  ChartWithLegend,
} from "@/components/capstone/ChartResultBanner";
import {
  CapstonePlotPanel,
  PLOT_AXIS,
  PLOT_GRID,
  PLOT_INK,
  PLOT_MUTED,
} from "@/components/capstone/CapstonePlotPanel";
import { CAPSTONE, STAFFING_COLORS } from "@/lib/capstone-colors";
import type {
  CapstoneAnswer,
  CapstoneProbe,
  Row,
} from "@/lib/capstone-helpers";

function outcomeValue(row: Row): number {
  for (const key of ["cars", "sales", "units", "revenue", "y", "demand", "profit"]) {
    const n = Number(row[key]);
    if (Number.isFinite(n)) return n;
  }
  for (const v of Object.values(row)) {
    if (typeof v === "number" && Number.isFinite(v)) return v;
  }
  return 0;
}

function average(values: number[]): number {
  if (values.length === 0) return 0;
  return values.reduce((a, b) => a + b, 0) / values.length;
}
function median(values: number[]): number {
  if (values.length === 0) return 0;
  const s = [...values].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 === 1 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
}

/** Stable jitter in [-0.5, 0.5] from index (no Math.random — SSR-safe). */
function jitter(i: number, salt: number): number {
  const x = Math.sin((i + 1) * 12.9898 + salt * 78.233) * 43758.5453;
  return x - Math.floor(x) - 0.5;
}

function groupValues(
  probe: CapstoneProbe,
  shop: number,
  patrick: 0 | 1
): number[] {
  return probe.history
    .filter((r) => Number(r.shop) === shop && Number(r.patrick) === patrick)
    .map(outcomeValue);
}

type Piece = {
  id: keyof typeof STAFFING_COLORS;
  label: string;
  shortLabel: string;
  color: string;
  values: number[];
  median: number;
  avg: number;
};

function colorWord(id: Piece["id"]): string {
  if (id === "shop-1-with") return "Green";
  if (id === "shop-1-without") return "Light green";
  if (id === "shop-2-with") return "Blue";
  return "Light blue";
}

function buildPieces(probe: CapstoneProbe): Piece[] {
  const defs: {
    id: Piece["id"];
    label: string;
    shortLabel: string;
    shop: number;
    patrick: 0 | 1;
  }[] = [
    {
      id: "shop-1-with",
      label: "Shop 1 with Patrick",
      shortLabel: "Shop 1 with Patrick",
      shop: 1,
      patrick: 1,
    },
    {
      id: "shop-1-without",
      label: "Shop 1 without Patrick",
      shortLabel: "Shop 1 without Patrick",
      shop: 1,
      patrick: 0,
    },
    {
      id: "shop-2-with",
      label: "Shop 2 with Patrick",
      shortLabel: "Shop 2 with Patrick",
      shop: 2,
      patrick: 1,
    },
    {
      id: "shop-2-without",
      label: "Shop 2 without Patrick",
      shortLabel: "Shop 2 without Patrick",
      shop: 2,
      patrick: 0,
    },
  ];

  return defs.map((d) => {
    const values = groupValues(probe, d.shop, d.patrick);
    return {
      id: d.id,
      label: d.label,
      shortLabel: d.shortLabel,
      color: STAFFING_COLORS[d.id],
      values,
      median: median(values),
      avg: average(values),
    };
  });
}

/**
 * Strip plot of the four staffing groups from history (same style as before:
 * jittered dots + black average ticks), so with/without Patrick stay separate
 * for each shop on one chart.
 */
export function PatrickShopStripChart({
  probe,
  answer,
}: {
  probe: CapstoneProbe;
  answer?: CapstoneAnswer;
}) {
  const unit = String(probe.scenario.params.unit ?? "cars fixed");
  const pieces = buildPieces(probe);
  const fmt = (v: number) => {
    const r = Math.round(v * 10) / 10;
    return Number.isInteger(r)
      ? r.toLocaleString("en-US")
      : r.toLocaleString("en-US", {
          minimumFractionDigits: 1,
          maximumFractionDigits: 1,
        });
  };
  if (pieces.every((p) => p.values.length === 0)) {
    return (
      <div className="mt-0 rounded-lg capstone-chart p-0 shadow-md">
        <ChartTitle>Staffing groups from history</ChartTitle>
        <p className="mt-2 text-sm text-[#64748b]">No history rows to plot.</p>
      </div>
    );
  }

  const allVals = pieces.flatMap((p) => p.values);
  const minY = 0;
  const maxY = Math.max(...allVals, 1) * 1.1;

  const padL = 56;
  const padR = 28;
  const padT = 30;
  const padB = 42;
  const w = 720;
  const h = 420;
  const plotW = w - padL - padR;
  const plotH = h - padT - padB;
  const plotBottom = h - padB;
  const colW = plotW / pieces.length;
  const jitterSpan = colW * 0.28;

  const y = (v: number) =>
    padT + plotH - ((v - minY) / (maxY - minY || 1)) * plotH;
  const yTicks = 5;

  const s1With = pieces[0];
  const s1Without = pieces[1];
  const s2With = pieces[2];
  const s2Without = pieces[3];
  const groupSummary = pieces
    .map(
      (p) =>
        `${p.label}: median ${fmt(p.median)} average ${fmt(p.avg)} ${unit}/day ` +
        `(${p.values.length} past days)`
    )
    .join(" · ");

  // Pairing totals noted for exclusivity — not plotted as lumped columns.
  const choice1 = s1With.median + s2Without.median;
  const choice2 = s2With.median + s1Without.median;
  const periodDays = Number(probe.scenario.params.periodLength) || 60;
  const quarter1 = Math.round(choice1 * periodDays);
  const quarter2 = Math.round(choice2 * periodDays);
  const fmtWhole = (v: number) => Math.round(v).toLocaleString("en-US");
  const quota = probe.limit.atLeast;
  const s1Meets = quarter1 >= quota;
  const s2Meets = quarter2 >= quota;
  const recommended =
    answer?.action === "shop-2"
      ? "Shop 2"
      : answer?.action === "shop-1"
        ? "Shop 1"
        : null;
  const chartResult =
    `Shop 1 rough quarter (medians) ≈ ${fmtWhole(quarter1)} ${unit} = ` +
    `${fmt(choice1)}/day × ${periodDays}; ` +
    `Shop 2 rough quarter (medians) ≈ ${fmtWhole(quarter2)} ${unit} = ` +
    `${fmt(choice2)}/day × ${periodDays}. ` +
    (s1Meets && s2Meets
      ? `Both clear the plan of ${fmtWhole(quota)}. ` +
        (recommended ? `However, the shortfall rule favors ${recommended}.` : "")
      : s1Meets
        ? `Shop 1 meets the quarter plan of ${fmtWhole(quota)}; Shop 2 falls short.`
        : s2Meets
          ? `Shop 2 meets the quarter plan of ${fmtWhole(quota)}; Shop 1 falls short.`
          : `Neither clears the quarter plan of ${fmtWhole(quota)}.`);
  return (
    <div id="patrick-shop-strip" data-capstone="all-data-chart" data-points={probe.history.length} className="mt-0 rounded-lg capstone-chart p-0 shadow-md">
      <span className="relative z-10 m-1 w-fit border-2 border-[#15803d] bg-white px-2 py-0.5 text-xs font-extrabold text-[#0f172a]">Exhibit 1</span>
      <p className="px-3 pb-1 pt-1 text-[15px] font-extrabold leading-tight text-[#0a0a0a]" style={{ textAlign: "center" }}>Cars Fixed by Day — Median and Average</p>
      <ChartWithLegend
        items={[
          ...(["shop-1-with", "shop-2-without", "shop-2-with", "shop-1-without"] as const)
            .map((id) => pieces.find((p) => p.id === id)!)
            .filter(Boolean)
            .map((p) => ({
              label: `${colorWord(p.id)} = ${
                p.id === "shop-2-without" || p.id === "shop-1-without"
                  ? p.label.replace("without", "with").replace(
                      "Patrick",
                      "Patrick away",
                    )
                  : p.label
              } · median ${fmt(p.median)} · average ${fmt(p.avg)}`,
              color: p.color,
              mark: "dot" as const,
            })),
          {
            label: `Black line = median ${unit} by day`,
            color: CAPSTONE.plotInk,
            mark: "solid" as const,
          },
          {
            label: `Orange dashed = average ${unit} by day`,
            color: "#c2410c",
            mark: "dashed" as const,
          },
        ]}
      >
        <svg
          viewBox={`0 0 ${w} ${h}`}
          width="100%"
          height="auto"
          preserveAspectRatio="none"
          style={{ display: "block", height: "auto", maxWidth: "100%" }}
          role="img"
          aria-label={`Four staffing groups strip plot. ${groupSummary}.`}
        >
          <rect x={0} y={0} width={w} height={h} fill="var(--capstone-chart-bg)" />
          <CapstonePlotPanel w={w} h={h} />

          {Array.from({ length: yTicks }, (_, i) => {
            const v = minY + ((maxY - minY) * i) / (yTicks - 1);
            const yy = y(v);
            return (
              <g key={`yt-${i}`}>
                <line
                  x1={padL}
                  y1={yy}
                  x2={w - padR}
                  y2={yy}
                  stroke={PLOT_GRID}
                  strokeWidth={1}
                />
                <text
                  x={padL - 10}
                  y={yy + 4}
                  textAnchor="end"
                  fontSize="19"
                  fill={PLOT_MUTED}
                >
                  {Math.round(v)}
                </text>
              </g>
            );
          })}

          <line
            x1={padL}
            y1={plotBottom}
            x2={w - padR}
            y2={plotBottom}
            stroke={PLOT_AXIS}
          />
          <line
            x1={padL}
            y1={padT}
            x2={padL}
            y2={plotBottom}
            stroke={PLOT_AXIS}
          />
          <text
            x={20}
            y={(padT + plotBottom) / 2}
            textAnchor="middle"
            fontSize="30"
            fontWeight="800"
            fill={PLOT_INK}
            transform={`rotate(-90 20 ${(padT + plotBottom) / 2})`}
          >
            Cars Fixed That Day
          </text>

          {pieces.map((piece, ci) => {
            const cx = padL + colW * ci + colW / 2;
            const step =
              piece.values.length > 400
                ? Math.ceil(piece.values.length / 400)
                : 1;
            const shown = piece.values.filter((_, i) => i % step === 0);

            return (
              <g key={piece.id}>
                {shown.map((v, i) => (
                  <circle
                    key={`${piece.id}-${i}`}
                    cx={cx + jitter(i, ci * 17 + 1) * jitterSpan}
                    cy={y(v)}
                    r={3.2}
                    fill={piece.color}
                    opacity={0.85}
                  >
                    <title>
                      {`${piece.label}: ${fmt(v)} ${unit} (past day ${i * step + 1})`}
                    </title>
                  </circle>
                ))}

                {piece.values.length > 0 ? (
                  <g>
                    <line
                      x1={cx - colW * 0.22}
                      y1={y(piece.avg)}
                      x2={cx + colW * 0.22}
                      y2={y(piece.avg)}
                      stroke="#c2410c"
                      strokeWidth={3}
                      strokeDasharray="7 4"
                    >
                      <title>{`${piece.label} average: ${fmt(piece.avg)} ${unit}/day`}</title>
                    </line>
                    <line
                      x1={cx - colW * 0.22}
                      y1={y(piece.median)}
                      x2={cx + colW * 0.22}
                      y2={y(piece.median)}
                      stroke={PLOT_INK}
                      strokeWidth={3}
                    >
                      <title>{`${piece.label} median: ${fmt(piece.median)} ${unit}/day`}</title>
                    </line>
                    <text
                      x={cx}
                      y={y(Math.max(piece.median, piece.avg)) - (ci % 2 === 0 ? 28 : 48)}
                      textAnchor="middle"
                      fontSize="17"
                      fontWeight="800"
                      fill={PLOT_INK}
                      stroke="#ffffff"
                      strokeWidth={4}
                      paintOrder="stroke fill"
                    >
                      <tspan x={cx} dy="-0.4em">{fmt(piece.median)} median</tspan>
                      <tspan x={cx} dy="1em">{fmt(piece.avg)} average</tspan>
                    </text>
                  </g>
                ) : null}

                <text
                  x={cx}
                  y={plotBottom + 20}
                  textAnchor="middle"
                  fontSize="19"
                  fontWeight="700"
                  fill={PLOT_INK}
                >
                  {piece.id.startsWith("shop-1") ? "Shop 1" : "Shop 2"}
                </text>
                <text
                  x={cx}
                  y={plotBottom + 36}
                  textAnchor="middle"
                  fontSize="18"
                  fontWeight="700"
                  fill={PLOT_INK}
                >
                  {piece.id.endsWith("-with")
                    ? "with Patrick"
                    : "without Patrick"}
                </text>
                <text
                  x={cx}
                  y={plotBottom + 52}
                  textAnchor="middle"
                  fontSize="18"
                  fill={PLOT_MUTED}
                >
                  {piece.values.length} past days
                </text>
              </g>
            );
          })}
        </svg>
      </ChartWithLegend>

      
    </div>
  );
}
