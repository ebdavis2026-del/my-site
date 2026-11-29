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
import { CAPSTONE } from "@/lib/capstone-colors";
import {
  draw,
  seededRandom,
  type CapstoneAnswer,
  type CapstoneProbe,
  type Row,
} from "@/lib/capstone-helpers";

type ShopNum = 1 | 2;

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

/** Past cars fixed per day at a shop when Patrick was there (history mean). */
function pastCarsPerDayWithPatrick(probe: CapstoneProbe, shop: ShopNum): number {
  const vals = probe.history
    .filter(
      (row) =>
        Number(row.shop) === shop && Number(row.patrick) === 1
    )
    .map(outcomeValue);
  if (vals.length === 0) return 0;
  return vals.reduce((a, b) => a + b, 0) / vals.length;
}

/**
 * One quarter of daily cars at a shop (Patrick there), compared to
 * past cars fixed per day from history at that shop with him.
 */
function simulateShopDaily(
  probe: CapstoneProbe,
  shop: ShopNum
): {
  days: number;
  daily: number[];
  pastPerDay: number;
} {
  const days = Number(probe.scenario.params.periodLength) || 60;
  const avgId = shop === 1 ? "avg-shop-1-with" : "avg-shop-2-with";
  const carsId = shop === 1 ? "cars-shop-1-with" : "cars-shop-2-with";
  const rand = seededRandom(`${probe.probeId}-shop${shop}-vs-past`);
  const recipeAvg = draw(probe, rand, avgId);
  const daily: number[] = [];
  for (let d = 0; d < days; d++) {
    daily.push(draw(probe, rand, carsId, recipeAvg));
  }
  return {
    days,
    daily,
    pastPerDay: pastCarsPerDayWithPatrick(probe, shop),
  };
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

const SHOP_COLORS: Record<ShopNum, { daily: string; avg: string }> = {
  1: { daily: CAPSTONE.shop1, avg: CAPSTONE.average },
  2: { daily: CAPSTONE.shop2, avg: CAPSTONE.average },
};

function ShopVsPastChart({
  probe,
  shop,
  anchorId,
  answer,
}: {
  probe: CapstoneProbe;
  shop: ShopNum;
  anchorId?: string;
  answer?: CapstoneAnswer;
}) {
  const unit = String(probe.scenario.params.unit ?? "cars fixed");
  const { days, daily, pastPerDay } = simulateShopDaily(probe, shop);
  const colors = SHOP_COLORS[shop];

  const minY = Math.min(...daily, pastPerDay) * 0.95;
  const maxY = Math.max(...daily, pastPerDay) * 1.05;

  const padL = 56;
  const padR = 28;
  const padT = 40;
  const padB = 56;
  const w = 720;
  const h = 360;
  const plotW = w - padL - padR;
  const plotH = h - padT - padB;
  const plotBottom = h - padB;

  const x = (i: number) =>
    padL + (days <= 1 ? plotW / 2 : (i / (days - 1)) * plotW);
  const y = (v: number) =>
    padT + plotH - ((v - minY) / (maxY - minY || 1)) * plotH;

  const yTicks = 5;
  const fmt = (v: number) => Math.round(v).toLocaleString("en-US");
  const pastY = y(pastPerDay);
  const dayColorLabel = shop === 1 ? "Green" : "Blue";
  const meanDaily = mean(daily);
  const delta = meanDaily - pastPerDay;
  const pct = pastPerDay
    ? Math.round((Math.abs(delta) / pastPerDay) * 100)
    : 0;
  const chartResult =
    `this quarter's Shop ${shop} scatter averages about ${fmt(meanDaily)} ${unit}/day ` +
    `vs past ${fmt(pastPerDay)} ${unit}/day with Patrick` +
    (pastPerDay
      ? ` — about ${pct}% ${delta >= 0 ? "above" : "below"} past`
      : "");

  return (
    <div
      id={anchorId}
      className="mt-4 rounded-lg capstone-chart p-4 shadow-md"
    >
      <ChartResultHeader result={chartResult} embedded />
      <ChartWithLegend
        items={[
          {
            label: `Shop ${shop} / day`,
            color: colors.daily,
            mark: "dot",
          },
          {
            label: `Past (${fmt(pastPerDay)} ${unit})`,
            color: colors.avg,
            mark: "dashed",
          },
        ]}
      >
      <svg
        viewBox={`0 0 ${w} ${h}`}
        width="100%"
        role="img"
        aria-label={`Shop ${shop} cars fixed per day compared with past cars fixed per day with Patrick (${fmt(pastPerDay)} ${unit}) over ${days} days`}
      >
        <rect x={0} y={0} width={w} height={h} fill="var(--capstone-chart-bg)" />
        <CapstonePlotPanel w={w} h={h} headerH={padT - 4} />
        <text
          x={w / 2}
          y={18}
          textAnchor="middle"
          fontSize="13"
          fontWeight="700"
          fill={colors.daily}
        >
          Shop {shop} cars fixed vs past cars fixed per day
        </text>
        <text
          x={w / 2}
          y={34}
          textAnchor="middle"
          fontSize="11"
          fill={PLOT_MUTED}
        >
          {dayColorLabel} dots = cars fixed per day with Patrick · Amber dashed
          = past cars fixed per day ({fmt(pastPerDay)} {unit})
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
          y1={pastY}
          x2={w - padR}
          y2={pastY}
          stroke={colors.avg}
          strokeWidth={2.4}
          strokeDasharray="8 5"
        >
          <title>{`Shop ${shop} past cars fixed per day with Patrick: ${fmt(pastPerDay)} ${unit}`}</title>
        </line>

        {daily.map((v, i) => (
          <circle
            key={`d-${i}`}
            cx={x(i)}
            cy={y(v)}
            r={3}
            fill={colors.daily}
            opacity={0.9}
          >
            <title>{`Day ${i + 1}: ${fmt(v)} ${unit} (past ${fmt(pastPerDay)})`}</title>
          </circle>
        ))}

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
        <text
          x={padL + plotW / 2}
          y={plotBottom + 40}
          textAnchor="middle"
          fontSize="12"
          fontWeight="700"
          fill={colors.daily}
        >
          Shop {shop} pairing
        </text>
      </svg>
      </ChartWithLegend>
      <p className="mt-2 text-center text-sm text-[#64748b]">
        The amber line is past cars fixed per day at Shop {shop} when Patrick
        was there (from history). Each {shop === 1 ? "green" : "blue"} dot is
        cars fixed on one day in a simulated quarter.
      </p>
    </div>
  );
}

/**
 * Exclusive pairings for one quarter — the real staffing choice each day.
 */
function simulateExclusivePairs(probe: CapstoneProbe): {
  days: number;
  shop1Choice: number[];
  shop2Choice: number[];
} {
  const days = Number(probe.scenario.params.periodLength) || 60;
  const rand = seededRandom(`${probe.probeId}-compare-recommend`);
  const avg1With = draw(probe, rand, "avg-shop-1-with");
  const avg1Without = draw(probe, rand, "avg-shop-1-without");
  const avg2With = draw(probe, rand, "avg-shop-2-with");
  const avg2Without = draw(probe, rand, "avg-shop-2-without");

  const shop1Choice: number[] = [];
  const shop2Choice: number[] = [];
  for (let d = 0; d < days; d++) {
    shop1Choice.push(
      draw(probe, rand, "cars-shop-1-with", avg1With) +
        draw(probe, rand, "cars-shop-2-without", avg2Without)
    );
    shop2Choice.push(
      draw(probe, rand, "cars-shop-2-with", avg2With) +
        draw(probe, rand, "cars-shop-1-without", avg1Without)
    );
  }
  return { days, shop1Choice, shop2Choice };
}

function mean(values: number[]): number {
  if (values.length === 0) return 0;
  return values.reduce((a, b) => a + b, 0) / values.length;
}

/**
 * Compare both exclusive choices on one chart and state the recommendation.
 */
function CompareAndRecommendChart({
  probe,
  answer,
}: {
  probe: CapstoneProbe;
  answer?: CapstoneAnswer;
}) {
  const unit = String(probe.scenario.params.unit ?? "cars fixed");
  const { days, shop1Choice, shop2Choice } = simulateExclusivePairs(probe);
  const recommended = answer?.action ?? "shop-1";
  const choice =
    probe.candidates.find((c) => c.id === recommended) ?? probe.candidates[0];
  const chosenOut = answer?.outcomes[recommended];

  const allVals = [...shop1Choice, ...shop2Choice];
  const minY = Math.min(...allVals) * 0.95;
  const maxY = Math.max(...allVals) * 1.05;

  const padL = 56;
  const padR = 28;
  const padT = 44;
  const padB = 56;
  const w = 720;
  const h = 360;
  const plotW = w - padL - padR;
  const plotH = h - padT - padB;
  const plotBottom = h - padB;

  const x = (i: number) =>
    padL + (days <= 1 ? plotW / 2 : (i / (days - 1)) * plotW);
  const y = (v: number) =>
    padT + plotH - ((v - minY) / (maxY - minY || 1)) * plotH;

  const yTicks = 5;
  const fmt = (v: number) => Math.round(v).toLocaleString("en-US");
  const mean1 = mean(shop1Choice);
  const mean2 = mean(shop2Choice);
  const color1 = SHOP_COLORS[1].daily;
  const color2 = SHOP_COLORS[2].daily;
  // Combined chart shows both pairings — result from this plot's means;
  // compare boxes carry the graded collective claim when present.
  const chartResult =
    mean1 === mean2
      ? `both pairings average about ${fmt(mean1)} ${unit}/day on this plot`
      : mean1 > mean2
        ? `Shop 1 pairing leads on this plot (${fmt(mean1)} vs ${fmt(mean2)} ${unit}/day)`
        : `Shop 2 pairing leads on this plot (${fmt(mean2)} vs ${fmt(mean1)} ${unit}/day)`;

  return (
    <div
      id="shop-compare-recommend"
      className="mt-4 rounded-lg capstone-chart p-4 shadow-md"
    >
      <ChartResultHeader
        result={chartResult}
        embedded
        compare={answer ? { probe, answer } : undefined}
      />

      <ChartWithLegend
        items={[
          {
            label: `Shop 1 pairing · ${fmt(mean1)}`,
            color: color1,
            mark: "solid",
            recommended: recommended === "shop-1",
          },
          {
            label: `Shop 2 pairing · ${fmt(mean2)}`,
            color: color2,
            mark: "solid",
            recommended: recommended === "shop-2",
          },
          {
            label: "Shop 1 mean",
            color: color1,
            mark: "dashed",
          },
          {
            label: "Shop 2 mean",
            color: color2,
            mark: "dashed",
          },
        ]}
      >
      <svg
        viewBox={`0 0 ${w} ${h}`}
        width="100%"
        role="img"
        aria-label={`Compare Shop 1 and Shop 2 exclusive pairings over ${days} days. Recommendation: ${choice.label}.`}
      >
        <rect x={0} y={0} width={w} height={h} fill="var(--capstone-chart-bg)" />
        <CapstonePlotPanel w={w} h={h} headerH={padT - 4} />
        <text
          x={w / 2}
          y={18}
          textAnchor="middle"
          fontSize="13"
          fontWeight="700"
        >
          <tspan fill={CAPSTONE.shop1}>Shop 1</tspan>
          <tspan fill={PLOT_MUTED}> vs </tspan>
          <tspan fill={CAPSTONE.shop2}>Shop 2</tspan>
          <tspan fill={PLOT_MUTED}> — cars fixed per day</tspan>
        </text>
        <text
          x={w / 2}
          y={34}
          textAnchor="middle"
          fontSize="11"
          fill={PLOT_MUTED}
        >
          Green = Shop 1 there + Shop 2 away · Blue = Shop 2 there + Shop 1 away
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

        <path
          d={linePath(shop1Choice, x, y)}
          fill="none"
          stroke={color1}
          strokeWidth={recommended === "shop-1" ? 3 : 2.2}
          strokeLinejoin="round"
          strokeLinecap="round"
          opacity={0.95}
        />
        <path
          d={linePath(shop2Choice, x, y)}
          fill="none"
          stroke={color2}
          strokeWidth={recommended === "shop-2" ? 3 : 2.2}
          strokeLinejoin="round"
          strokeLinecap="round"
          opacity={0.95}
        />

        {/* Mean guides for this quarter */}
        <line
          x1={padL}
          y1={y(mean1)}
          x2={w - padR}
          y2={y(mean1)}
          stroke={color1}
          strokeWidth={1.5}
          strokeDasharray="6 4"
          opacity={0.7}
        />
        <line
          x1={padL}
          y1={y(mean2)}
          x2={w - padR}
          y2={y(mean2)}
          stroke={color2}
          strokeWidth={1.5}
          strokeDasharray="6 4"
          opacity={0.7}
        />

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
        <text
          x={padL + plotW / 2}
          y={plotBottom + 40}
          textAnchor="middle"
          fontSize="12"
          fontWeight="700"
        >
          <tspan fill={CAPSTONE.shop1}>Shop 1 pairing</tspan>
          <tspan fill={PLOT_MUTED}> · </tspan>
          <tspan fill={CAPSTONE.shop2}>Shop 2 pairing</tspan>
        </text>
      </svg>
      </ChartWithLegend>
      <p className="mt-2 text-center text-sm text-[#64748b]">
        This chart compares the exclusive pairings Patrick actually faces.
        The recommendation favors the option that stays inside the shortfall
        limit
        {chosenOut
          ? ` (typical near ${fmt(chosenOut.typical)} ${unit} over a full quarter)`
          : ""}
        .
      </p>
    </div>
  );
}

/**
 * Shop 1 and Shop 2 vs past cars fixed per day, then a compare + recommend chart.
 */
export function RecommendationQuarterChart({
  probe,
  answer,
}: {
  probe: CapstoneProbe;
  answer?: CapstoneAnswer;
  series?: Record<string, number[]>;
}) {
  return (
    <div id="recommendation-quarters">
      <ShopVsPastChart
        probe={probe}
        shop={1}
        anchorId="shop1-vs-past"
        answer={answer}
      />
      <ShopVsPastChart
        probe={probe}
        shop={2}
        anchorId="shop2-vs-past"
        answer={answer}
      />
      <CompareAndRecommendChart probe={probe} answer={answer} />
    </div>
  );
}
