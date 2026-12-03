import {
  ChartConclusion,
  ChartTitle,
  ChartWithLegend,
  OptionCompareBoxes,
} from "@/components/capstone/ChartResultBanner";
import {
  CapstonePlotPanel,
  PLOT_AXIS,
  PLOT_GRID,
  PLOT_INK,
  PLOT_MUTED,
} from "@/components/capstone/CapstonePlotPanel";
import { PatrickShopStripChart } from "@/components/capstone/PatrickShopStripChart";
import { CAPSTONE, STAFFING_COLORS } from "@/lib/capstone-colors";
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

/** Simple linear trend through daily values (x = day index). */
function linearTrend(values: number[]): { y0: number; y1: number } | null {
  const n = values.length;
  if (n < 2) return null;
  let sumX = 0;
  let sumY = 0;
  let sumXX = 0;
  let sumXY = 0;
  for (let i = 0; i < n; i++) {
    sumX += i;
    sumY += values[i];
    sumXX += i * i;
    sumXY += i * values[i];
  }
  const denom = n * sumXX - sumX * sumX;
  if (denom === 0) return null;
  const slope = (n * sumXY - sumX * sumY) / denom;
  const intercept = (sumY - slope * sumX) / n;
  return { y0: intercept, y1: intercept + slope * (n - 1) };
}

/** Past cars fixed by day at a shop when Patrick was there (history mean). */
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
 * Real history: cars fixed each past day at a shop when Patrick was there.
 * Past cars fixed by day = mean of those same days.
 */
function actualShopDaily(
  probe: CapstoneProbe,
  shop: ShopNum
): {
  days: number;
  daily: number[];
  pastPerDay: number;
} {
  const daily = probe.history
    .filter(
      (row) => Number(row.shop) === shop && Number(row.patrick) === 1
    )
    .map(outcomeValue);
  const pastPerDay = pastCarsPerDayWithPatrick(probe, shop);
  return {
    days: daily.length,
    daily,
    pastPerDay,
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
  const { days, daily, pastPerDay } = actualShopDaily(probe, shop);
  const colors = SHOP_COLORS[shop];
  const trend = linearTrend(daily);

  if (days === 0) {
    return (
      <div
        id={anchorId}
        className="mt-4 rounded-lg capstone-chart p-0 shadow-md"
      >
        <ChartTitle>
          Shop {shop} actual cars fixed by day (with Patrick)
        </ChartTitle>
        <p className="mt-2 text-sm text-[#64748b]">
          No history days at Shop {shop} with Patrick.
        </p>
      </div>
    );
  }

  const minY =
    Math.min(...daily, pastPerDay, ...(trend ? [trend.y0, trend.y1] : [])) *
    0.95;
  const maxY =
    Math.max(...daily, pastPerDay, ...(trend ? [trend.y0, trend.y1] : [])) *
    1.05;

  const padL = 56;
  const padR = 28;
  const padT = 34;
  const padB = 58;
  const w = 800;
  const h = 460;
  const plotW = w - padL - padR;
  const plotH = h - padT - padB;
  const plotBottom = h - padB;

  const x = (i: number) =>
    padL + (days <= 1 ? plotW / 2 : (i / (days - 1)) * plotW);
  const y = (v: number) =>
    padT + plotH - ((v - minY) / (maxY - minY || 1)) * plotH;

  const yTicks = 5;
  const dayLabelEvery = days <= 15 ? 1 : 5;
  const dayGridStrongEvery = days <= 15 ? 1 : 2;
  const fmt = (v: number) => Math.round(v).toLocaleString("en-US");
  const pastY = y(pastPerDay);
  const meanDaily = mean(daily);
  const chartResult =
    `Shop ${shop} actual history: ${days} past days with Patrick, ` +
    `averaging ${fmt(meanDaily)} ${unit}/day (amber dashed = past cars fixed by day)`;
  const trendColor = CAPSTONE.plotInk;

  return (
    <div
      id={anchorId}
      className="mt-4 rounded-lg capstone-chart p-0 shadow-md"
    >
      <ChartTitle>
        Shop {shop} actual cars fixed by day (with Patrick)
      </ChartTitle>
      <ChartWithLegend
        items={[
          {
            label: shop === 1 ? "Green = Actual" : "Blue = Actual",
            color: colors.daily,
            mark: "solid",
          },
          {
            label: "Black = Trend",
            color: trendColor,
            mark: "solid",
          },
          {
            label: `Amber dashed = average\n${fmt(pastPerDay)} ${unit}`,
            color: colors.avg,
            mark: "dashed",
          },
        ]}
      >
      <svg
        viewBox={`0 0 ${w} ${h}`}
        width="100%"
        role="img"
        aria-label={`Shop ${shop} actual cars fixed by day from history with Patrick (${days} days; past average ${fmt(pastPerDay)} ${unit})`}
       preserveAspectRatio="none">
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
                fontSize="24"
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

        <line
          x1={padL}
          y1={pastY}
          x2={w - padR}
          y2={pastY}
          stroke={colors.avg}
          strokeWidth={2.4}
          strokeDasharray="8 5"
        >
          <title>{`Shop ${shop} past cars fixed by day with Patrick: ${fmt(pastPerDay)} ${unit}`}</title>
        </line>

        <polyline
          fill="none"
          stroke={colors.daily}
          strokeWidth={2}
          strokeLinejoin="round"
          strokeLinecap="round"
          points={daily.map((v, i) => `${x(i)},${y(v)}`).join(" ")}
        >
          <title>{`Actual cars fixed each past day at Shop ${shop} with Patrick`}</title>
        </polyline>

        {trend ? (
          <line
            x1={x(0)}
            y1={y(trend.y0)}
            x2={x(Math.max(days - 1, 0))}
            y2={y(trend.y1)}
            stroke={trendColor}
            strokeWidth={2.2}
          >
            <title>{`Trend through Actual: first day ≈ ${fmt(trend.y0)}, last ≈ ${fmt(trend.y1)} ${unit}`}</title>
          </line>
        ) : null}

        {daily.map((v, i) => (
          <circle
            key={`d-${i}`}
            cx={x(i)}
            cy={y(v)}
            r={3.5}
            fill={colors.daily}
            opacity={0.95}
          >
            <title>{`Past day ${i + 1}: ${fmt(v)} ${unit} (past average ${fmt(pastPerDay)})`}</title>
          </circle>
        ))}

        {Array.from({ length: days }, (_, i) => {
          const dayNum = i + 1;
          const xx = x(i);
          const labeled =
            dayNum === 1 ||
            dayNum === days ||
            dayNum % dayLabelEvery === 0;
          const strong =
            labeled || dayNum % dayGridStrongEvery === 0;
          return (
            <g key={`xd-${dayNum}`}>
              <line
                x1={xx}
                y1={padT}
                x2={xx}
                y2={plotBottom}
                stroke={PLOT_GRID}
                strokeWidth={labeled ? 1.25 : strong ? 1 : 0.6}
                opacity={labeled ? 0.6 : strong ? 0.42 : 0.28}
              />
              <line
                x1={xx}
                y1={plotBottom}
                x2={xx}
                y2={plotBottom + (labeled ? 8 : 4)}
                stroke={PLOT_AXIS}
              />
              {labeled ? (
                <text
                  x={xx}
                  y={plotBottom + 24}
                  textAnchor="middle"
                  fontSize="21"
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
          fontSize="27"
          fontWeight="700"
          fill={PLOT_INK}
        >
          Past day (history)
        </text>
      </svg>
      </ChartWithLegend>
      <p className="mt-2 text-center text-base text-[#64748b]">
        Each {shop === 1 ? "green" : "blue"} point is one day cars were fixed
        in the past at Shop {shop} when Patrick was there ({days} days in
        history). The amber dashed line is past cars fixed by day (mean of those days).
        The black line is the trend through the Actual days.
      </p>
      <ChartConclusion result={chartResult} embedded />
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

/** Four staffing series separately over one simulated quarter. */
function simulateFourStaffingDays(probe: CapstoneProbe): {
  days: number;
  series: {
    id: keyof typeof STAFFING_COLORS;
    label: string;
    color: string;
    values: number[];
  }[];
} {
  const days = Number(probe.scenario.params.periodLength) || 60;
  const rand = seededRandom(`${probe.probeId}-four-staffing-lines`);
  const avg1With = draw(probe, rand, "avg-shop-1-with");
  const avg1Without = draw(probe, rand, "avg-shop-1-without");
  const avg2With = draw(probe, rand, "avg-shop-2-with");
  const avg2Without = draw(probe, rand, "avg-shop-2-without");

  const shop1With: number[] = [];
  const shop1Without: number[] = [];
  const shop2With: number[] = [];
  const shop2Without: number[] = [];
  for (let d = 0; d < days; d++) {
    shop1With.push(draw(probe, rand, "cars-shop-1-with", avg1With));
    shop1Without.push(draw(probe, rand, "cars-shop-1-without", avg1Without));
    shop2With.push(draw(probe, rand, "cars-shop-2-with", avg2With));
    shop2Without.push(draw(probe, rand, "cars-shop-2-without", avg2Without));
  }

  return {
    days,
    series: [
      {
        id: "shop-1-with",
        label: "Shop 1 with Patrick",
        color: STAFFING_COLORS["shop-1-with"],
        values: shop1With,
      },
      {
        id: "shop-2-without",
        label: "Shop 2 without Patrick",
        color: STAFFING_COLORS["shop-2-without"],
        values: shop2Without,
      },
      {
        id: "shop-2-with",
        label: "Shop 2 with Patrick",
        color: STAFFING_COLORS["shop-2-with"],
        values: shop2With,
      },
      {
        id: "shop-1-without",
        label: "Shop 1 without Patrick",
        color: STAFFING_COLORS["shop-1-without"],
        values: shop1Without,
      },
    ],
  };
}

/**
 * Four lines: Shop 1/2 with and without Patrick, cars fixed by day over the quarter.
 */
export function FourStaffingLinesChart({ probe }: { probe: CapstoneProbe }) {
  const unit = String(probe.scenario.params.unit ?? "cars fixed");
  const { days, series } = simulateFourStaffingDays(probe);
  const allVals = series.flatMap((s) => s.values);
  const rawMin = Math.min(...allVals);
  const rawMax = Math.max(...allVals);
  const minY = Math.floor((rawMin * 0.95) / 5) * 5;
  const maxY = Math.ceil((rawMax * 1.05) / 5) * 5;

  const padL = 56;
  const padR = 140;
  const padT = 34;
  const padB = 58;
  const w = 800;
  const h = 460;
  const plotW = w - padL - padR;
  const plotH = h - padT - padB;
  const plotBottom = h - padB;

  const x = (i: number) =>
    padL + (days <= 1 ? plotW / 2 : (i / (days - 1)) * plotW);
  const y = (v: number) =>
    padT + plotH - ((v - minY) / (maxY - minY || 1)) * plotH;

  const yTickValues: number[] = [];
  for (let v = minY; v <= maxY + 1e-9; v += 5) yTickValues.push(v);
  const dayLabelEvery = days <= 15 ? 1 : 5;
  const dayGridStrongEvery = 1;
  // Same history averages as the strip chart and choice-breakdown charts
  // (not one simulated quarter's sample means, which drifted to 36/30/31/35).
  const fmt = (v: number) =>
    v.toLocaleString("en-US", { maximumFractionDigits: 1 });
  const means = series.map((s) => ({
    ...s,
    mean: historyMeanForSeries(probe, s.id, s.values),
    count: historyCountForSeries(probe, s.id),
  }));
  const byId = Object.fromEntries(means.map((s) => [s.id, s.mean]));
  const s1With = byId["shop-1-with"] ?? 0;
  const s2Without = byId["shop-2-without"] ?? 0;
  const s2With = byId["shop-2-with"] ?? 0;
  const s1Without = byId["shop-1-without"] ?? 0;
  const shop1Choice = s1With + s2Without;
  const shop2Choice = s2With + s1Without;
  const chartResult =
    `Shop 1 Choice is Shop 1 with Patrick (${fmt(s1With)} average cars by day) + ` +
    `Shop 2 without Patrick (${fmt(s2Without)} average cars by day) = ` +
    `${fmt(s1With)} + ${fmt(s2Without)} = ${fmt(shop1Choice)} car fixes per day for both shops combined. ` +
    `Also Shop 2 Choice is Shop 2 with Patrick (${fmt(s2With)} average cars by day) + ` +
    `Shop 1 without Patrick (${fmt(s1Without)} average by day) = ` +
    `${fmt(s2With)} + ${fmt(s1Without)} = ${fmt(shop2Choice)} car fixes per day for both shops combined. ` +
    `Recommendation favors the option that stays inside the shortfall limit (typical near 3,882 cars fixed over a full quarter).`;

  return (
    <div
      id="four-staffing-lines"
      className="mt-0 rounded-lg capstone-chart p-0 shadow-md"
    >
      <span className="relative z-10 m-1 w-fit border-2 border-[#15803d] bg-white px-2 py-0.5 text-xs font-extrabold text-[#0f172a]">Exhibit 2</span>
      <p className="px-3 pb-1 pt-1 text-[15px] font-extrabold leading-tight text-[#0a0a0a]" style={{ textAlign: "center" }}>Cars Fixed Per Day Per Quarter in the Past</p>
      <ChartWithLegend
        items={means.map((s) => {
          const swatch =
            s.id === "shop-1-with"
              ? "Green"
              : s.id === "shop-1-without"
                ? "Light green"
                : s.id === "shop-2-with"
                  ? "Blue"
                  : s.id === "shop-2-without"
                    ? "Light blue"
                    : "Color";
          return {
            label: `${swatch} = ${s.label} · average ${fmt(s.mean)} · ${s.count} past days`,
            color: s.color,
            mark: "solid" as const,
          };
        })}
      >
        <svg
          viewBox={`0 0 ${w} ${h}`}
          width="100%"
          role="img"
          aria-label={`Four staffing lines over ${days} days. ${chartResult}`}
         preserveAspectRatio="none">
          <rect
            x={0}
            y={0}
            width={w}
            height={h}
            fill="var(--capstone-chart-bg)"
          />
          <CapstonePlotPanel w={w} h={h} />

          {yTickValues.map((v) => {
            const yy = y(v);
            return (
              <g key={`yt-${v}`}>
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
                  fontSize="24"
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

          {series.map((s) => (
            <path
              key={s.id}
              d={linePath(s.values, x, y)}
              fill="none"
              stroke={s.color}
              strokeWidth={2.2}
              strokeLinejoin="round"
              strokeLinecap="round"
              opacity={0.85}
            >
              <title>{s.label}</title>
            </path>
          ))}

          {(() => {
            // Pack labels as close to their lines as readable: sorted top-to-bottom,
            // each label's top at its line's y-28, pushed down only to keep 58px min gap
            // (4 lines incl. past-day count). A small color box traces which line it belongs to.
            const sorted = [...means].sort((a, b) => b.mean - a.mean);
            const labelYById = new Map<string, number>();
            let prev = Number.NEGATIVE_INFINITY;
            for (const s of sorted) {
              const desired = y(s.mean) - 28;
              const ly = Math.max(desired, prev + 58, padT + 4);
              labelYById.set(s.id, ly);
              prev = ly;
            }
            // Shift whole stack up if the bottom block would run past the axis.
            const lastY = labelYById.get(sorted[sorted.length - 1].id) ?? 0;
            const overflow = lastY + 46 - (plotBottom - 2);
            if (overflow > 0) {
              for (const [k, v] of labelYById) labelYById.set(k, v - overflow);
            }
            return means.map((s) => {
              const ly = labelYById.get(s.id) ?? y(s.mean) - 28;
              const words = s.label.split(" ");
              const head = words.slice(0, -1).join(" ") || s.label;
              const tail = words[words.length - 1] || "";
              const tx = w - padR + 24;
              return (
                <g key={`mean-${s.id}`}>
                  <line
                    x1={padL}
                    y1={y(s.mean)}
                    x2={w - padR}
                    y2={y(s.mean)}
                    stroke={s.color}
                    strokeWidth={3.5}
                    opacity={1}
                  >
                    <title>{`${s.label} average: ${fmt(s.mean)} ${unit}/day (based on ${s.count} past days)`}</title>
                  </line>
                  <circle
                    cx={w - padR}
                    cy={y(s.mean)}
                    r={5}
                    fill={s.color}
                    stroke="#ffffff"
                    strokeWidth={2}
                  />
                  <line
                    x1={w - padR + 5}
                    y1={y(s.mean)}
                    x2={w - padR + 9}
                    y2={ly + 21}
                    stroke={s.color}
                    strokeWidth={1.5}
                    opacity={0.8}
                  />
                  <rect x={w - padR + 10} y={ly + 2} width="12" height="12" fill={s.color} stroke="#0a0a0a" strokeWidth="1.5" />
                  <text
                    x={tx}
                    y={ly}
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
                    <tspan x={tx} dy="14">average {fmt(s.mean)}</tspan>
                    <tspan x={tx} dy="14">({s.count} past days)</tspan>
                  </text>
                </g>
              );
            });
          })()}

          {Array.from({ length: days }, (_, i) => {
            const dayNum = i + 1;
            const xx = x(i);
            const labeled =
              dayNum === 1 ||
              dayNum === days ||
              dayNum % dayLabelEvery === 0;
            const strong =
              labeled || dayNum % dayGridStrongEvery === 0;
            return (
              <g key={`xd-${dayNum}`}>
                <line
                  x1={xx}
                  y1={padT}
                  x2={xx}
                  y2={plotBottom}
                  stroke={PLOT_GRID}
                  strokeWidth={labeled ? 1.25 : strong ? 1 : 0.6}
                  opacity={labeled ? 0.6 : strong ? 0.42 : 0.28}
                />
                <line
                  x1={xx}
                  y1={plotBottom}
                  x2={xx}
                  y2={plotBottom + (labeled ? 8 : 4)}
                  stroke={PLOT_AXIS}
                />
                {labeled ? (
                  <text
                    x={xx}
                    y={plotBottom + 24}
                    textAnchor="middle"
                    fontSize="21"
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
            fontSize="27"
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

type StaffingSeries = ReturnType<typeof simulateFourStaffingDays>["series"][number];

const AVG_NODE_BY_SERIES: Record<string, string> = {
  "shop-1-with": "avg-shop-1-with",
  "shop-1-without": "avg-shop-1-without",
  "shop-2-with": "avg-shop-2-with",
  "shop-2-without": "avg-shop-2-without",
};

/** History average for a staffing series from the recipe DAG (not one simulated quarter). */
function historyMeanForSeries(
  probe: CapstoneProbe,
  seriesId: string,
  fallbackValues: number[],
): number {
  const nodeId = AVG_NODE_BY_SERIES[seriesId];
  const node = nodeId
    ? probe.dag.nodes.find((n) => n.id === nodeId)
    : undefined;
  const fromDag =
    node?.draw && typeof node.draw.mean === "number" ? node.draw.mean : null;
  return fromDag ?? mean(fallbackValues);
}

/** How many history (past) days back each staffing average. Shop/Patrick from the series id. */
function historyCountForSeries(
  probe: CapstoneProbe,
  seriesId: string,
): number {
  const shop = seriesId.includes("shop-2") ? 2 : 1;
  const patrick = seriesId.endsWith("-with") ? 1 : 0;
  return probe.history.filter(
    (row) => Number(row.shop) === shop && Number(row.patrick) === patrick,
  ).length;
}

/** One exclusive-pairing graph: two component lines + bold solid means. */
function ExclusivePairingLinesChart({
  title,
  anchorId,
  days,
  unit,
  series,
  minY,
  maxY,
  note,
  probe,
}: {
  title: string;
  anchorId: string;
  days: number;
  unit: string;
  series: StaffingSeries[];
  minY: number;
  maxY: number;
  note: string;
  probe: CapstoneProbe;
}) {
  const padL = 56;
  const padR = 140;
  const padT = 34;
  const padB = 58;
  const w = 800;
  const h = 460;
  const plotW = w - padL - padR;
  const plotH = h - padT - padB;
  const plotBottom = h - padB;

  const x = (i: number) =>
    padL + (days <= 1 ? plotW / 2 : (i / (days - 1)) * plotW);
  const y = (v: number) =>
    padT + plotH - ((v - minY) / (maxY - minY || 1)) * plotH;

  const yTicks = 5;
  const dayLabelEvery = days <= 15 ? 1 : 5;
  const dayGridStrongEvery = days <= 15 ? 1 : 2;
  const fmt = (v: number) =>
    v.toLocaleString("en-US", { maximumFractionDigits: 1 });
  // History averages (same as strip chart / recommendation), not means of one
  // simulated quarter — those rounded separately and looked like 31+35≈67.
  const means = series.map((s) => ({
    ...s,
    mean: historyMeanForSeries(probe, s.id, s.values),
    count: historyCountForSeries(probe, s.id),
  }));
  const pairMean = means.reduce((a, s) => a + s.mean, 0);
  const pairQuarter = Math.round(pairMean * days);
  const sumExpr = means.map((s) => fmt(s.mean)).join("+");
  const chartResult =
    `${title}: ${sumExpr} = ${fmt(pairMean)}, i.e. ` +
    means.map((s) => s.label).join(" + ") +
    ` = ${fmt(pairMean)} car fixes per day for both shops combined. ` +
    `Calculation: ${fmt(pairMean)} × ${days} days = ${pairQuarter.toLocaleString("en-US")} cars fixed for the quarter`;

  return (
    <div
      id={anchorId}
      className="mt-4 rounded-lg capstone-chart p-0 shadow-md"
    >
      <ChartTitle>{title}</ChartTitle>
      <ChartWithLegend
        items={means.map((s) => {
          const swatch =
            s.id === "shop-1-with"
              ? "Green"
              : s.id === "shop-1-without"
                ? "Light green"
                : s.id === "shop-2-with"
                  ? "Blue"
                  : s.id === "shop-2-without"
                    ? "Light blue"
                    : "Color";
          return {
            label: `${swatch} = ${s.label} · average ${fmt(s.mean)} · ${s.count} past days`,
            color: s.color,
            mark: "solid" as const,
          };
        })}
      >
        <svg
          viewBox={`0 0 ${w} ${h}`}
          width="100%"
          role="img"
          aria-label={`${title}. ${chartResult}`}
         preserveAspectRatio="none">
          <rect
            x={0}
            y={0}
            width={w}
            height={h}
            fill="var(--capstone-chart-bg)"
          />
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
                  fontSize="24"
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

          {series.map((s) => (
            <path
              key={s.id}
              d={linePath(s.values, x, y)}
              fill="none"
              stroke={s.color}
              strokeWidth={2}
              strokeLinejoin="round"
              strokeLinecap="round"
              opacity={0.85}
            >
              <title>{s.label}</title>
            </path>
          ))}

          {(() => {
            const sorted = [...means].sort((a, b) => b.mean - a.mean);
            const labelYById = new Map<string, number>();
            let prev = Number.NEGATIVE_INFINITY;
            for (const s of sorted) {
              const ly = Math.max(y(s.mean) - 28, prev + 58, padT + 4);
              labelYById.set(s.id, ly);
              prev = ly;
            }
            const lastY = labelYById.get(sorted[sorted.length - 1].id) ?? 0;
            const overflow = lastY + 46 - (plotBottom - 2);
            if (overflow > 0) {
              for (const [k, v] of labelYById) labelYById.set(k, v - overflow);
            }
            return means.map((s) => {
              const ly = labelYById.get(s.id) ?? y(s.mean) - 28;
              const words = s.label.split(" ");
              const head = words.slice(0, -1).join(" ") || s.label;
              const tail = words[words.length - 1] || "";
              const tx = w - padR + 24;
              return (
                <g key={`mean-${s.id}`}>
                  <line
                    x1={padL}
                    y1={y(s.mean)}
                    x2={w - padR}
                    y2={y(s.mean)}
                    stroke={s.color}
                    strokeWidth={3.5}
                    opacity={1}
                  >
                    <title>{`${s.label} average: ${fmt(s.mean)} ${unit}/day (based on ${s.count} past days)`}</title>
                  </line>
                  <line
                    x1={w - padR + 5}
                    y1={y(s.mean)}
                    x2={w - padR + 9}
                    y2={ly + 21}
                    stroke={s.color}
                    strokeWidth={1.5}
                    opacity={0.8}
                  />
                  <rect x={w - padR + 10} y={ly + 2} width="12" height="12" fill={s.color} stroke="#0a0a0a" strokeWidth="1.5" />
                  <text
                    x={tx}
                    y={ly}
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
                    <tspan x={tx} dy="14">average {fmt(s.mean)}</tspan>
                    <tspan x={tx} dy="14">({s.count} past days)</tspan>
                  </text>
                </g>
              );
            });
          })()}

          {Array.from({ length: days }, (_, i) => {
            const dayNum = i + 1;
            const xx = x(i);
            const labeled =
              dayNum === 1 ||
              dayNum === days ||
              dayNum % dayLabelEvery === 0;
            const strong =
              labeled || dayNum % dayGridStrongEvery === 0;
            return (
              <g key={`xd-${dayNum}`}>
                <line
                  x1={xx}
                  y1={padT}
                  x2={xx}
                  y2={plotBottom}
                  stroke={PLOT_GRID}
                  strokeWidth={labeled ? 1.25 : strong ? 1 : 0.6}
                  opacity={labeled ? 0.6 : strong ? 0.42 : 0.28}
                />
                <line
                  x1={xx}
                  y1={plotBottom}
                  x2={xx}
                  y2={plotBottom + (labeled ? 8 : 4)}
                  stroke={PLOT_AXIS}
                />
                {labeled ? (
                  <text
                    x={xx}
                    y={plotBottom + 24}
                    textAnchor="middle"
                    fontSize="21"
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
            fontSize="27"
            fontWeight="700"
            fill={PLOT_INK}
          >
            Quarter by day
          </text>
        </svg>
      </ChartWithLegend>
      {note ? (
        <p className="mt-2 text-center text-base text-[#64748b]">{note}</p>
      ) : null}
      <ChartConclusion result={chartResult} embedded label="Results:" />
    </div>
  );
}

/**
 * Two graphs: Shop 1 choice components, then Shop 2 choice components.
 */
export function CompareAndRecommendChart({
  probe,
  answer,
}: {
  probe: CapstoneProbe;
  answer?: CapstoneAnswer;
}) {
  const unit = String(probe.scenario.params.unit ?? "cars fixed");
  const { days, series } = simulateFourStaffingDays(probe);
  const chosenOut = answer?.outcomes[answer.action];

  const byId = Object.fromEntries(series.map((s) => [s.id, s]));
  const fmtDay = (v: number) =>
    v.toLocaleString("en-US", { maximumFractionDigits: 1 });
  const fmtWhole = (v: number) => Math.round(v).toLocaleString("en-US");
  // Use history/DAG averages (same as strip chart + table), not one simulated
  // quarter's sample means — those drifted and showed as 64 vs 63.
  const s1With = historyMeanForSeries(probe, "shop-1-with", byId["shop-1-with"]?.values ?? []);
  const s2Without = historyMeanForSeries(probe, "shop-2-without", byId["shop-2-without"]?.values ?? []);
  const s2With = historyMeanForSeries(probe, "shop-2-with", byId["shop-2-with"]?.values ?? []);
  const s1Without = historyMeanForSeries(probe, "shop-1-without", byId["shop-1-without"]?.values ?? []);
  const mean1 = s1With + s2Without;
  const mean2 = s2With + s1Without;
  const quarter1 = Math.round(mean1 * days);
  const quarter2 = Math.round(mean2 * days);
  const chartResult =
    mean1 === mean2
      ? `both exclusive choices average about ${fmtDay(mean1)} ${unit}/day`
      : mean1 > mean2
        ? `Scenario 1 (or Shop 1 choice) leads ≈ ${fmtDay(mean1)} vs ${fmtDay(mean2)} car fixes per day`
        : `Scenario 2 (or Shop 2 choice) leads ≈ ${fmtDay(mean2)} vs ${fmtDay(mean1)} car fixes per day`;

  return (
    <div id="shop-compare-recommend">
      <div className="mt-4 rounded-lg capstone-chart p-0 shadow-md">
        {answer ? <OptionCompareBoxes probe={probe} answer={answer} /> : null}
      </div>
    </div>
  );
}

/**
 * Shop 1 and Shop 2 vs past cars fixed by day, then a compare + recommend chart.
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
    <div
      id="recommendation-quarters"
      className="mt-0 w-full max-w-full rounded-none border-0 bg-white p-0"
    >
      <div className="grid grid-cols-2 gap-6">
        <PatrickShopStripChart probe={probe} answer={answer} />
        <FourStaffingLinesChart probe={probe} />
      </div>
    </div>
  );
}
