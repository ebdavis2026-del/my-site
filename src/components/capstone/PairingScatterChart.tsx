import {
  draw,
  seededRandom,
  type CapstoneAnswer,
  type CapstoneProbe,
  type Row,
} from "@/lib/capstone-helpers";
import { CAPSTONE, STAFFING_COLORS } from "@/lib/capstone-colors";
import type { ReactNode } from "react";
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

type PairId = "shop-1-choice" | "shop-2-choice";

type PlotSeries = {
  id: string;
  label: string;
  color: string;
  values: number[];
};

/** Plain color name for legend “green = …” labels. */
function colorWord(hex: string): string {
  const h = hex.toLowerCase();
  if (h === CAPSTONE.shop1.toLowerCase() || h === "#00b050") return "Green";
  if (h === CAPSTONE.shop1Soft.toLowerCase() || h === "#66dd00") return "Light green";
  if (h === CAPSTONE.shop2.toLowerCase() || h === "#0066ff") return "Blue";
  if (h === CAPSTONE.shop2Soft.toLowerCase() || h === "#00b7ff") return "Light blue";
  if (h === CAPSTONE.average.toLowerCase()) return "Amber";
  return "Color";
}

function average(values: number[]): number {
  if (values.length === 0) return 0;
  return values.reduce((a, b) => a + b, 0) / values.length;
}

function linePath(
  values: number[],
  x: (i: number) => number,
  y: (v: number) => number
): string {
  return values
    .map((v, i) => `${i === 0 ? "M" : "L"} ${x(i).toFixed(1)} ${y(v).toFixed(1)}`)
    .join(" ");
}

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

function historyByStaffingGroup(probe: CapstoneProbe): Map<string, number[]> {
  const map = new Map<string, number[]>();
  for (const row of probe.history) {
    if (row.shop === undefined || row.patrick === undefined) continue;
    const shop = Number(row.shop);
    const withPatrick = Number(row.patrick) === 1;
    const id = `shop-${shop}-${withPatrick ? "with" : "without"}`;
    const list = map.get(id) ?? [];
    list.push(outcomeValue(row));
    map.set(id, list);
  }
  return map;
}

/** Past daily average for one staffing group. */
function pastAvgGroup(probe: CapstoneProbe, groupId: string): number {
  return average(historyByStaffingGroup(probe).get(groupId) ?? []);
}

function simulateExclusivePairs(probe: CapstoneProbe): {
  days: number;
  "shop-1-choice": number[];
  "shop-2-choice": number[];
  "shop-1-with": number[];
  "shop-2-without": number[];
  "shop-2-with": number[];
  "shop-1-without": number[];
} {
  const days = Number(probe.scenario.params.periodLength) || 60;
  const rand = seededRandom(`${probe.probeId}-exclusive-lines`);
  const avg1With = draw(probe, rand, "avg-shop-1-with");
  const avg1Without = draw(probe, rand, "avg-shop-1-without");
  const avg2With = draw(probe, rand, "avg-shop-2-with");
  const avg2Without = draw(probe, rand, "avg-shop-2-without");

  const shop1: number[] = [];
  const shop2: number[] = [];
  const shop1With: number[] = [];
  const shop2Without: number[] = [];
  const shop2With: number[] = [];
  const shop1Without: number[] = [];
  for (let d = 0; d < days; d++) {
    const a = draw(probe, rand, "cars-shop-1-with", avg1With);
    const b = draw(probe, rand, "cars-shop-2-without", avg2Without);
    const c = draw(probe, rand, "cars-shop-2-with", avg2With);
    const e = draw(probe, rand, "cars-shop-1-without", avg1Without);
    shop1With.push(a);
    shop2Without.push(b);
    shop2With.push(c);
    shop1Without.push(e);
    shop1.push(a + b);
    shop2.push(c + e);
  }
  return {
    days,
    "shop-1-choice": shop1,
    "shop-2-choice": shop2,
    "shop-1-with": shop1With,
    "shop-2-without": shop2Without,
    "shop-2-with": shop2With,
    "shop-1-without": shop1Without,
  };
}

function PairLineChart({
  title,
  days,
  series,
  refs,
  unit,
  recommendedId,
  result,
  compare,
  kind = "line",
}: {
  title: ReactNode;
  days: number;
  series: PlotSeries[];
  /** Past-average dashed lines — color matches the related series. */
  refs: { value: number; label: string; color: string; count?: number }[];
  unit: string;
  recommendedId?: string;
  /** Claim from this chart's own lines / reference. */
  result?: string;
  /** Only on combined charts that show both options. */
  compare?: { probe: CapstoneProbe; answer: CapstoneAnswer };
  /** "line" keeps connecting paths; "scatter" is dots only. */
  kind?: "line" | "scatter";
}) {
  const isScatter = kind === "scatter";
  const allVals = [
    ...series.flatMap((s) => s.values),
    ...refs.map((r) => r.value),
  ];
  const rawMin = Math.min(...allVals);
  const rawMax = Math.max(...allVals);
  const span = rawMax - rawMin || 1;
  // Extra vertical room so close average lines / labels stay readable.
  const minY = rawMin - span * 0.12;
  const maxY = rawMax + span * 0.12;

  const padL = 56;
  const padR = 130;
  const padT = 34;
  const padB = 58;
  const w = 780;
  const h = 440;
  const plotW = w - padL - padR;
  const plotH = h - padT - padB;
  const plotBottom = h - padB;

  const x = (i: number) =>
    padL + (days <= 1 ? plotW / 2 : (i / (days - 1)) * plotW);
  const y = (v: number) =>
    padT + plotH - ((v - minY) / (maxY - minY || 1)) * plotH;

  const yTicks = 5;
  // Sparse vertical grids so they don’t look like extra past-average lines.
  const dayLabelEvery = days <= 15 ? 5 : 10;
  const fmt = (v: number) => Math.round(v).toLocaleString("en-US");
  const titleText =
    typeof title === "string"
      ? title
      : "Exclusive Scenario chart";
  return (
    <div className="mt-4 rounded-lg capstone-chart p-0 shadow-md">
    <span className="relative z-10 m-1 w-fit border-2 border-[#15803d] bg-white px-2 py-0.5 text-xs font-extrabold text-[#0f172a]">Exhibit 3</span>
      <p className="px-3 pb-1 pt-1 text-center text-[15px] font-extrabold leading-tight text-[#0a0a0a]">Scatter Diagram -- Cars Fixed by Day in the Past Quarter</p>
      <ChartWithLegend
        items={[
          ...series.map((s) => ({
            label: `${colorWord(s.color)} = ${s.label}`,
            color: s.color,
            mark: (isScatter ? "dot" : "solid") as "dot" | "solid",
          })),
          ...refs.map((r) => ({
            label: `${colorWord(r.color)} dashed = average\n${r.label} = ${fmt(r.value)} (${r.count ?? 0} past days)`,
            color: r.color,
            mark: "dashed" as const,
          })),
        ]}
      >
      <svg
        viewBox={`0 0 ${w} ${h}`}
        width="100%"
        height="auto"
        preserveAspectRatio="xMidYMin meet"
        style={{ display: "block", height: "auto", maxWidth: "100%" }}
        role="img"
        aria-label={titleText}
      >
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
                {fmt(v)}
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

        {series.map((s) => {
          const thick =
            s.id === recommendedId ||
            (recommendedId === "shop-1-choice" &&
              (s.id === "shop-1-with" || s.id === "shop-2-without")) ||
            (recommendedId === "shop-2-choice" &&
              (s.id === "shop-2-with" || s.id === "shop-1-without"));
          return (
            <g key={s.id}>
              {!isScatter ? (
                <path
                  d={linePath(s.values, x, y)}
                  fill="none"
                  stroke={s.color}
                  strokeWidth={thick ? 3 : 2.4}
                  strokeLinejoin="round"
                  strokeLinecap="round"
                  opacity={0.95}
                >
                  <title>{s.label}</title>
                </path>
              ) : null}
              {s.values.map((v, i) => (
                <circle
                  key={i}
                  cx={x(i)}
                  cy={y(v)}
                  r={isScatter ? (thick ? 3.4 : 2.8) : thick ? 2.6 : 2.2}
                  fill={s.color}
                  opacity={0.9}
                >
                  <title>{`${s.label}, day ${i + 1}: ${fmt(v)} ${unit}`}</title>
                </circle>
              ))}
            </g>
          );
        })}

        {/* Averages on top; labels packed close to their lines (58px min gap, 4 lines incl. past-day count) with color boxes. */}
        {(() => {
          const sorted = [...refs].sort((a, b) => b.value - a.value);
          const labelYByKey = new Map<string, number>();
          let prev = Number.NEGATIVE_INFINITY;
          for (const r of sorted) {
            const ly = Math.max(y(r.value) - 28, prev + 58, padT + 4);
            labelYByKey.set(`${r.label}:${r.value}`, ly);
            prev = ly;
          }
          const lastY = labelYByKey.get(`${sorted[sorted.length - 1].label}:${sorted[sorted.length - 1].value}`) ?? 0;
          const overflow = lastY + 46 - (plotBottom - 2);
          if (overflow > 0) {
            for (const [k, v] of labelYByKey) labelYByKey.set(k, v - overflow);
          }
          return refs.map((r, ri) => {
            const refY = y(r.value);
            const avgLabel = `${r.label} = ${fmt(r.value)} average`;
            const labelX = w - padR + 8;
            const labelY = labelYByKey.get(`${r.label}:${r.value}`) ?? padT + 45;
            // Wrapped into 4 narrow lines so the plot can move right (padR 130):
            // "Shop 1 w/" / "Patrick" / "average 37" / "(25 past days)" (longest 12 chars).
            const words = r.label.split(" ");
            const head = words.slice(0, -1).join(" ") || r.label;
            const tail = words[words.length - 1] || "";
            const tx = labelX + 16;
            return (
              <g key={`ref-${ri}-${r.label}`}>
                <line
                  x1={padL}
                  y1={refY}
                  x2={w - padR}
                  y2={refY}
                  stroke={r.color}
                  strokeWidth={3.2}
                  strokeDasharray="10 5"
                >
                  <title>{`${avgLabel} ${unit} (based on ${r.count ?? 0} past days)`}</title>
                </line>
                <circle
                  cx={w - padR}
                  cy={refY}
                  r={5}
                  fill={r.color}
                  stroke="#ffffff"
                  strokeWidth={2}
                />
                <line
                  x1={w - padR + 5}
                  y1={refY}
                  x2={labelX - 2}
                  y2={labelY + 21}
                  stroke={r.color}
                  strokeWidth={1.5}
                  opacity={0.8}
                />
                <rect x={labelX} y={labelY + 2} width="12" height="12" fill={r.color} stroke="#0a0a0a" strokeWidth="1.5" />
                <text
                  x={tx}
                  y={labelY}
                  textAnchor="start"
                  fontSize="12"
                  fontWeight="800"
                  fill="#000000"
                  stroke="#ffffff"
                  strokeWidth={5}
                  paintOrder="stroke fill"
                >
                  <tspan x={tx} dy="0">{head}</tspan>
                  <tspan x={tx} dy="14">{tail}</tspan>
                  <tspan x={tx} dy="14">average {fmt(r.value)}</tspan>
                  <tspan x={tx} dy="14">({r.count ?? 0} past days)</tspan>
                </text>
              </g>
            );
          });
        })()}

        {Array.from({ length: days }, (_, i) => {
          const dayNum = i + 1;
          const xx = x(i);
          const major =
            dayNum === 1 ||
            dayNum === days ||
            dayNum % dayLabelEvery === 0;
          return (
            <g key={`xd-${dayNum}`}>
              {major ? (
                <line
                  x1={xx}
                  y1={padT}
                  x2={xx}
                  y2={plotBottom}
                  stroke={PLOT_GRID}
                  strokeWidth={1}
                  opacity={0.35}
                />
              ) : null}
              <line
                x1={xx}
                y1={plotBottom}
                x2={xx}
                y2={plotBottom + (major ? 8 : 4)}
                stroke={PLOT_AXIS}
              />
              {major ? (
                <text
                  x={xx}
                  y={plotBottom + 24}
                  textAnchor="middle"
                  fontSize="13"
                  fontWeight="600"
                  fill={PLOT_MUTED}
                >
                  {dayNum}
                </text>
              ) : null}
            </g>
          );
        })}
        <text
          x={padL + plotW / 2}
          y={plotBottom + 48}
          textAnchor="middle"
          fontSize="17"
          fontWeight="700"
          fill={PLOT_INK}
        >
          Quarter by day
        </text>
      </svg>
      </ChartWithLegend>
    </div>
  );
}

type RefMode = "past" | "average";

function ExclusiveTrio({
  mode,
  unit,
  pairs,
  recommendedId,
  probe,
}: {
  mode: RefMode;
  unit: string;
  pairs: ReturnType<typeof simulateExclusivePairs>;
  recommendedId: PairId;
  probe: CapstoneProbe;
}) {
  const isPast = mode === "past";
  // Past comparison = scatter; average comparison = line charts.
  const isScatter = mode === "past";
  const refName = isPast ? "past cars fixed by day" : "average by day";
  const fmt = (v: number) => Math.round(v).toLocaleString("en-US");
  const past1With = Math.round(pastAvgGroup(probe, "shop-1-with"));
  const past2Without = Math.round(pastAvgGroup(probe, "shop-2-without"));
  const past2With = Math.round(pastAvgGroup(probe, "shop-2-with"));
  const past1Without = Math.round(pastAvgGroup(probe, "shop-1-without"));
  // Pairing totals = sum of the same rounded parts shown in the legend.
  const pair1 = past1With + past2Without;
  const pair2 = past2With + past1Without;
  const periodLength = Number(probe.scenario.params.periodLength) || 60;
  const avg1 = pair1;
  const avg2 = pair2;
  const quarter1 = avg1 * periodLength;
  const quarter2 = avg2 * periodLength;
  const result1 =
    `Shop 1 w/ Patrick ${fmt(past1With)} + Shop 2 w/o Patrick ${fmt(past2Without)} ` +
    `= ${fmt(pair1)} ${unit}/day. ` +
    `${fmt(pair1)} × ${periodLength} = ${fmt(quarter1)} ${unit}`;
  const result2 =
    `Shop 2 w/ Patrick ${fmt(past2With)} + Shop 1 w/o Patrick ${fmt(past1Without)} ` +
    `= ${fmt(pair2)} ${unit}/day. ` +
    `${fmt(pair2)} × ${periodLength} = ${fmt(quarter2)} ${unit}`;
  return (
    <div className={isPast ? undefined : "mt-12 border-t-2 border-[#0b2545] pt-2"}>

      <PairLineChart
        title={
          <span className="block whitespace-normal">
            Cars Fixed in the Past on Average By Day
          </span>
        }
        days={pairs.days}
        series={[
          {
            id: "shop-1-with",
            label: "Shop 1 with Patrick",
            color: STAFFING_COLORS["shop-1-with"],
            values: pairs["shop-1-with"],
          },
          {
            id: "shop-2-without",
            label: "Shop 2 without Patrick",
            color: STAFFING_COLORS["shop-2-without"],
            values: pairs["shop-2-without"],
          },
          {
            id: "shop-2-with",
            label: "Shop 2 with Patrick",
            color: STAFFING_COLORS["shop-2-with"],
            values: pairs["shop-2-with"],
          },
          {
            id: "shop-1-without",
            label: "Shop 1 without Patrick",
            color: STAFFING_COLORS["shop-1-without"],
            values: pairs["shop-1-without"],
          },
        ]}
        refs={[
          {
            value: past1With,
            label: "Shop 1 w/ Patrick",
            color: STAFFING_COLORS["shop-1-with"],
            count: historyByStaffingGroup(probe).get("shop-1-with")?.length ?? 0,
          },
          {
            value: past2Without,
            label: "Shop 2 w/o Patrick",
            color: STAFFING_COLORS["shop-2-without"],
            count: historyByStaffingGroup(probe).get("shop-2-without")?.length ?? 0,
          },
          {
            value: past2With,
            label: "Shop 2 w/ Patrick",
            color: STAFFING_COLORS["shop-2-with"],
            count: historyByStaffingGroup(probe).get("shop-2-with")?.length ?? 0,
          },
          {
            value: past1Without,
            label: "Shop 1 w/o Patrick",
            color: STAFFING_COLORS["shop-1-without"],
            count: historyByStaffingGroup(probe).get("shop-1-without")?.length ?? 0,
          },
        ]}
        unit={unit}
        recommendedId={recommendedId}
        result={`${result1} ${result2}`}
        kind={isScatter ? "scatter" : "line"}
      />
    </div>
  );
}

/**
 * Two trios of exclusive-pairing charts:
 *   first scatter charts vs past cars fixed by day,
 *   then line charts vs average by day.
 */
export function PairingScatterChart({
  probe,
  answer,
}: {
  probe: CapstoneProbe;
  answer?: CapstoneAnswer;
  /** ignored — kept so older call sites still type-check */
  center?: "median" | "average";
}) {
  const unit = String(probe.scenario.params.unit ?? "cars fixed");
  const pairs = simulateExclusivePairs(probe);
  const recommended = answer?.action ?? "shop-1";
  const recommendedId: PairId =
    recommended === "shop-2" ? "shop-2-choice" : "shop-1-choice";

  return (
    <div id="pairing-scatter">
      <ExclusiveTrio
        mode="past"
        unit={unit}
        pairs={pairs}
        recommendedId={recommendedId}
        probe={probe}
      />
    </div>
  );
}
