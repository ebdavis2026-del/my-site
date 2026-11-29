import {
  draw,
  seededRandom,
  type CapstoneAnswer,
  type CapstoneProbe,
  type Row,
} from "@/lib/capstone-helpers";
import { CAPSTONE } from "@/lib/capstone-colors";
import {
  ChartResultHeader,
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

const COLORS: Record<PairId, string> = {
  "shop-1-choice": CAPSTONE.shop1,
  "shop-2-choice": CAPSTONE.shop2,
};

const LABELS: Record<PairId, string> = {
  "shop-1-choice": "Shop 1 there + Shop 2 not there",
  "shop-2-choice": "Shop 2 there + Shop 1 not there",
};

const PAST_PARTS: Record<PairId, [string, string]> = {
  "shop-1-choice": ["shop-1-with", "shop-2-without"],
  "shop-2-choice": ["shop-2-with", "shop-1-without"],
};

const REF_COLOR = CAPSTONE.average;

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

/** Past daily average for a pairing = avg(part A) + avg(part B). */
function pastAvgDaily(probe: CapstoneProbe, pair: PairId): number {
  const byGroup = historyByStaffingGroup(probe);
  const [a, b] = PAST_PARTS[pair];
  return average(byGroup.get(a) ?? []) + average(byGroup.get(b) ?? []);
}

function simulateExclusivePairs(probe: CapstoneProbe): {
  days: number;
  "shop-1-choice": number[];
  "shop-2-choice": number[];
} {
  const days = Number(probe.scenario.params.periodLength) || 60;
  const rand = seededRandom(`${probe.probeId}-exclusive-lines`);
  const avg1With = draw(probe, rand, "avg-shop-1-with");
  const avg1Without = draw(probe, rand, "avg-shop-1-without");
  const avg2With = draw(probe, rand, "avg-shop-2-with");
  const avg2Without = draw(probe, rand, "avg-shop-2-without");

  const shop1: number[] = [];
  const shop2: number[] = [];
  for (let d = 0; d < days; d++) {
    shop1.push(
      draw(probe, rand, "cars-shop-1-with", avg1With) +
        draw(probe, rand, "cars-shop-2-without", avg2Without)
    );
    shop2.push(
      draw(probe, rand, "cars-shop-2-with", avg2With) +
        draw(probe, rand, "cars-shop-1-without", avg1Without)
    );
  }
  return { days, "shop-1-choice": shop1, "shop-2-choice": shop2 };
}

function PairLineChart({
  title,
  subtitle,
  days,
  series,
  refValue,
  refLabel,
  unit,
  recommendedId,
  result,
  compare,
  kind = "line",
}: {
  title: string;
  subtitle: string;
  days: number;
  series: { id: PairId; values: number[] }[];
  refValue: number;
  refLabel: string;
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
  const allVals = [...series.flatMap((s) => s.values), refValue];
  const minY = Math.min(...allVals) * 0.95;
  const maxY = Math.max(...allVals) * 1.05;

  const padL = 56;
  const padR = 28;
  const padT = 44;
  const padB = 56;
  const w = 720;
  const h = 340;
  const plotW = w - padL - padR;
  const plotH = h - padT - padB;
  const plotBottom = h - padB;

  const x = (i: number) =>
    padL + (days <= 1 ? plotW / 2 : (i / (days - 1)) * plotW);
  const y = (v: number) =>
    padT + plotH - ((v - minY) / (maxY - minY || 1)) * plotH;

  const yTicks = 5;
  const fmt = (v: number) => Math.round(v).toLocaleString("en-US");
  const refY = y(refValue);
  const seriesColor =
    series.length === 1 ? COLORS[series[0].id] : PLOT_INK;

  return (
    <div className="mt-4 rounded-lg capstone-chart p-4 shadow-md">
      {result ? (
        <ChartResultHeader result={result} embedded compare={compare} />
      ) : null}
      <ChartWithLegend
        items={[
          ...series.map((s) => ({
            label:
              s.id === "shop-1-choice"
                ? "Shop 1 pairing"
                : "Shop 2 pairing",
            color: COLORS[s.id],
            mark: (isScatter ? "dot" : "solid") as "dot" | "solid",
            recommended: s.id === recommendedId,
          })),
          {
            label: `Ref ${fmt(refValue)}`,
            color: REF_COLOR,
            mark: "dashed" as const,
          },
        ]}
      >
      <svg
        viewBox={`0 0 ${w} ${h}`}
        width="100%"
        role="img"
        aria-label={title}
      >
        <rect x={0} y={0} width={w} height={h} fill="var(--capstone-chart-bg)" />
        <CapstonePlotPanel w={w} h={h} headerH={padT - 4} />
        <text
          x={w / 2}
          y={18}
          textAnchor="middle"
          fontSize="13"
          fontWeight="700"
          fill={seriesColor}
        >
          {title}
        </text>
        <text
          x={w / 2}
          y={34}
          textAnchor="middle"
          fontSize="11"
          fill={PLOT_MUTED}
        >
          {subtitle}
        </text>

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
                fontSize="11"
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
          x={22}
          y={(padT + plotBottom) / 2}
          textAnchor="middle"
          fontSize="12"
          fill={PLOT_MUTED}
          transform={`rotate(-90 22 ${(padT + plotBottom) / 2})`}
        >
          cars fixed per day
        </text>

        <line
          x1={padL}
          y1={refY}
          x2={w - padR}
          y2={refY}
          stroke={REF_COLOR}
          strokeWidth={2.4}
          strokeDasharray="8 5"
        >
          <title>{`${refLabel}: ${fmt(refValue)} ${unit}`}</title>
        </line>
        <text
          x={w - padR}
          y={refY - 6}
          textAnchor="end"
          fontSize="11"
          fontWeight="700"
          fill={REF_COLOR}
        >
          {refLabel} {fmt(refValue)}
        </text>

        {series.map((s) => {
          const thick = s.id === recommendedId;
          return (
            <g key={s.id}>
              {!isScatter ? (
                <path
                  d={linePath(s.values, x, y)}
                  fill="none"
                  stroke={COLORS[s.id]}
                  strokeWidth={thick ? 3 : 2.4}
                  strokeLinejoin="round"
                  strokeLinecap="round"
                  opacity={0.95}
                >
                  <title>{LABELS[s.id]}</title>
                </path>
              ) : null}
              {s.values.map((v, i) => (
                <circle
                  key={i}
                  cx={x(i)}
                  cy={y(v)}
                  r={isScatter ? (thick ? 3.4 : 2.8) : thick ? 2.6 : 2.2}
                  fill={COLORS[s.id]}
                  opacity={0.9}
                >
                  <title>{`${LABELS[s.id]}, day ${i + 1}: ${fmt(v)} ${unit}`}</title>
                </circle>
              ))}
            </g>
          );
        })}

        <text x={padL} y={plotBottom + 22} fontSize="11" fill={PLOT_MUTED}>
          Day 1
        </text>
        <text
          x={w - padR}
          y={plotBottom + 22}
          textAnchor="end"
          fontSize="11"
          fill={PLOT_MUTED}
        >
          Day {days}
        </text>
        {series.length === 1 ? (
          <text
            x={padL + plotW / 2}
            y={plotBottom + 40}
            textAnchor="middle"
            fontSize="12"
            fontWeight="700"
            fill={seriesColor}
          >
            {LABELS[series[0].id]}
          </text>
        ) : (
          <text
            x={padL + plotW / 2}
            y={plotBottom + 40}
            textAnchor="middle"
            fontSize="12"
            fontWeight="700"
          >
            <tspan fill={COLORS["shop-1-choice"]}>Shop 1 pairing</tspan>
            <tspan fill={PLOT_MUTED}> · </tspan>
            <tspan fill={COLORS["shop-2-choice"]}>Shop 2 pairing</tspan>
          </text>
        )}
      </svg>
      </ChartWithLegend>
    </div>
  );
}

type RefMode = "past" | "average";

function lineVsRef(
  label: string,
  values: number[],
  refValue: number,
  refName: string,
  unit: string
): string {
  const m = average(values);
  const fmt = (v: number) => Math.round(v).toLocaleString("en-US");
  const delta = m - refValue;
  const pct = refValue ? Math.round((Math.abs(delta) / refValue) * 100) : 0;
  return (
    `${label} averages about ${fmt(m)} ${unit}/day vs ${refName} ` +
    `${fmt(refValue)} ${unit}/day` +
    (refValue ? ` — about ${pct}% ${delta >= 0 ? "above" : "below"}` : "")
  );
}

function ExclusiveTrio({
  mode,
  unit,
  pairs,
  recommendedId,
  ref1,
  ref2,
  answer,
  probe,
}: {
  mode: RefMode;
  unit: string;
  pairs: ReturnType<typeof simulateExclusivePairs>;
  recommendedId: PairId;
  ref1: number;
  ref2: number;
  probe: CapstoneProbe;
  answer?: CapstoneAnswer;
}) {
  const isPast = mode === "past";
  // Past comparison = scatter; average comparison = line charts.
  const isScatter = mode === "past";
  const refName = isPast ? "past cars fixed per day" : "average per day";
  const heading = isPast ? "vs past" : "vs average per day";
  const markWord = isScatter ? "scatter" : "line";
  const fmt = (v: number) => Math.round(v).toLocaleString("en-US");
  const mean1 = average(pairs["shop-1-choice"]);
  const mean2 = average(pairs["shop-2-choice"]);
  const result1 = lineVsRef(
    "Shop 1 pairing",
    pairs["shop-1-choice"],
    ref1,
    refName,
    unit
  );
  const result2 = lineVsRef(
    "Shop 2 pairing",
    pairs["shop-2-choice"],
    ref2,
    refName,
    unit
  );
  // Chart 3 collects both series — result from this plot; compare boxes
  // carry the graded collective claim when present.
  const result3 =
    mean1 === mean2
      ? `both pairings average about ${fmt(mean1)} ${unit}/day on this plot`
      : mean1 > mean2
        ? `Shop 1 pairing leads on this plot (${fmt(mean1)} vs ${fmt(mean2)} ${unit}/day)`
        : `Shop 2 pairing leads on this plot (${fmt(mean2)} vs ${fmt(mean1)} ${unit}/day)`;

  return (
    <div className={isPast ? undefined : "mt-12 border-t-2 border-[#0b2545] pt-2"}>
      <h2 className="mt-8 border-b-2 border-[#1f2937] pb-2 text-3xl font-extrabold uppercase tracking-[0.04em] text-[#0b2545]">
        {isPast ? "Exclusive Pairings vs. Past" : "Exclusive Pairings vs. Average"}
      </h2>
      <p className="mt-2 max-w-prose text-muted">
        Three {isScatter ? "scatter" : "line"} charts: (1) Shop 1 there + Shop
        2 not there, (2) Shop 2 there + Shop 1 not there, (3) both combined.
        Amber dashed = {refName}.
      </p>

      <h3 className="mt-8 text-xl font-bold">
        Chart 1: Shop 1 there + Shop 2 not there {heading}
      </h3>
      <p className="mt-2 max-w-prose text-muted">
        Green {markWord} = cars fixed per day if Patrick is at Shop 1 (Shop 2
        without him). Amber dashed = {refName}.
      </p>
      <PairLineChart
        title={`Scenario 1 — Shop 1 there + Shop 2 not there (${heading})`}
        subtitle={
          isScatter
            ? `Dots = simulated exclusive pairing · dashed = ${refName}`
            : `Line = simulated exclusive pairing · dashed = ${refName}`
        }
        days={pairs.days}
        series={[{ id: "shop-1-choice", values: pairs["shop-1-choice"] }]}
        refValue={ref1}
        refLabel={refName}
        unit={unit}
        recommendedId={recommendedId}
        result={result1}
        kind={isScatter ? "scatter" : "line"}
      />

      <h3 className="mt-8 text-xl font-bold">
        Chart 2: Shop 2 there + Shop 1 not there {heading}
      </h3>
      <p className="mt-2 max-w-prose text-muted">
        Blue {markWord} = cars fixed per day if Patrick is at Shop 2 (Shop 1
        without him). Amber dashed = {refName}.
      </p>
      <PairLineChart
        title={`Scenario 2 — Shop 2 there + Shop 1 not there (${heading})`}
        subtitle={
          isScatter
            ? `Dots = simulated exclusive pairing · dashed = ${refName}`
            : `Line = simulated exclusive pairing · dashed = ${refName}`
        }
        days={pairs.days}
        series={[{ id: "shop-2-choice", values: pairs["shop-2-choice"] }]}
        refValue={ref2}
        refLabel={refName}
        unit={unit}
        recommendedId={recommendedId}
        result={result2}
        kind={isScatter ? "scatter" : "line"}
      />

      <h3 className="mt-8 text-xl font-bold">
        Chart 3: both scenarios combined ({heading})
      </h3>
      <p className="mt-2 max-w-prose text-muted">
        Green and blue {isScatter ? "dots" : "lines"} together. Dashed line
        shows {refName} for the Shop 1 pairing; Shop 2&apos;s value is noted
        below.
      </p>
      <PairLineChart
        title={`Both exclusive pairings (${heading})`}
        subtitle={`Green = Shop 1 pairing · Blue = Shop 2 pairing · dashed = ${refName} (Shop 1)`}
        days={pairs.days}
        series={[
          { id: "shop-1-choice", values: pairs["shop-1-choice"] },
          { id: "shop-2-choice", values: pairs["shop-2-choice"] },
        ]}
        refValue={ref1}
        refLabel={`${isPast ? "past" : "average"} (Shop 1 pairing)`}
        unit={unit}
        recommendedId={recommendedId}
        result={result3}
        compare={answer ? { probe, answer } : undefined}
        kind={isScatter ? "scatter" : "line"}
      />
      <p className="mt-2 text-center text-sm text-[#64748b]">
        Chart 1 (Shop 1 pairing) {isPast ? "past" : "average"} ≈ {fmt(ref1)}{" "}
        {unit}/day · Chart 2 (Shop 2 pairing) {isPast ? "past" : "average"} ≈{" "}
        {fmt(ref2)} {unit}/day
      </p>
    </div>
  );
}

/**
 * Two trios of exclusive-pairing charts:
 *   first scatter charts vs past cars fixed per day,
 *   then line charts vs average per day.
 */
export function ExclusivePairScatter({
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

  const past1 = pastAvgDaily(probe, "shop-1-choice");
  const past2 = pastAvgDaily(probe, "shop-2-choice");
  const avg1 = average(pairs["shop-1-choice"]);
  const avg2 = average(pairs["shop-2-choice"]);

  return (
    <div id="exclusive-pair-lines">
      <ExclusiveTrio
        mode="past"
        unit={unit}
        pairs={pairs}
        recommendedId={recommendedId}
        ref1={past1}
        ref2={past2}
        probe={probe}
        answer={answer}
      />
      <ExclusiveTrio
        mode="average"
        unit={unit}
        pairs={pairs}
        recommendedId={recommendedId}
        ref1={avg1}
        ref2={avg2}
        probe={probe}
        answer={answer}
      />
    </div>
  );
}
