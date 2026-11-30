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
 * Real history: cars fixed each past day at a shop when Patrick was there.
 * Past cars fixed per day = mean of those same days.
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
        className="mt-4 rounded-lg capstone-chart p-4 shadow-md"
      >
        <ChartTitle>
          Shop {shop} actual cars fixed per day (with Patrick)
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
  const padT = 56;
  const padB = 64;
  const w = 720;
  const h = 400;
  const plotW = w - padL - padR;
  const plotH = h - padT - padB;
  const plotBottom = h - padB;

  const x = (i: number) =>
    padL + (days <= 1 ? plotW / 2 : (i / (days - 1)) * plotW);
  const y = (v: number) =>
    padT + plotH - ((v - minY) / (maxY - minY || 1)) * plotH;

  const yTicks = 9;
  const dayLabelEvery = days <= 15 ? 1 : 5;
  const fmt = (v: number) => Math.round(v).toLocaleString("en-US");
  const pastY = y(pastPerDay);
  const meanDaily = mean(daily);
  const chartResult =
    `Shop ${shop} actual history: ${days} past days with Patrick, ` +
    `averaging ${fmt(meanDaily)} ${unit}/day (amber dashed = past cars fixed per day)`;
  const trendColor = CAPSTONE.plotInk;

  return (
    <div
      id={anchorId}
      className="mt-4 rounded-lg capstone-chart p-4 shadow-md"
    >
      <ChartTitle>
        Shop {shop} actual cars fixed per day (with Patrick)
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
            label: `Amber dashed = past cars fixed per day (${fmt(pastPerDay)} ${unit})`,
            color: colors.avg,
            mark: "dashed",
          },
        ]}
      >
      <svg
        viewBox={`0 0 ${w} ${h}`}
        width="100%"
        role="img"
        aria-label={`Shop ${shop} actual cars fixed per day from history with Patrick (${days} days; past average ${fmt(pastPerDay)} ${unit})`}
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
                fontSize="15"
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
          fontSize="17"
          fontWeight="700"
          fill={PLOT_INK}
          transform={`rotate(-90 20 ${(padT + plotBottom) / 2})`}
        >
          Cars fixed per day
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
          const major =
            dayNum === 1 ||
            dayNum === days ||
            dayNum % dayLabelEvery === 0;
          return (
            <g key={`xd-${dayNum}`}>
              <line
                x1={xx}
                y1={padT}
                x2={xx}
                y2={plotBottom}
                stroke={PLOT_GRID}
                strokeWidth={major ? 1 : 0.5}
                opacity={major ? 0.55 : 0.22}
              />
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
          Past day (history)
        </text>
      </svg>
      </ChartWithLegend>
      <p className="mt-2 text-center text-base text-[#64748b]">
        Each {shop === 1 ? "green" : "blue"} point is cars fixed on one real
        past day at Shop {shop} when Patrick was there ({days} days in
        history). The amber dashed line is past cars fixed per day (mean of those days).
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
        label: "Shop 1 with him",
        color: STAFFING_COLORS["shop-1-with"],
        values: shop1With,
      },
      {
        id: "shop-2-without",
        label: "Shop 2 without him",
        color: STAFFING_COLORS["shop-2-without"],
        values: shop2Without,
      },
      {
        id: "shop-2-with",
        label: "Shop 2 with him",
        color: STAFFING_COLORS["shop-2-with"],
        values: shop2With,
      },
      {
        id: "shop-1-without",
        label: "Shop 1 without him",
        color: STAFFING_COLORS["shop-1-without"],
        values: shop1Without,
      },
    ],
  };
}

/**
 * Four lines: Shop 1/2 with and without Patrick, cars fixed per day over the quarter.
 */
function FourStaffingLinesChart({ probe }: { probe: CapstoneProbe }) {
  const unit = String(probe.scenario.params.unit ?? "cars fixed");
  const { days, series } = simulateFourStaffingDays(probe);
  const allVals = series.flatMap((s) => s.values);
  const minY = Math.min(...allVals) * 0.95;
  const maxY = Math.max(...allVals) * 1.05;

  const padL = 56;
  const padR = 28;
  const padT = 56;
  const padB = 64;
  const w = 720;
  const h = 400;
  const plotW = w - padL - padR;
  const plotH = h - padT - padB;
  const plotBottom = h - padB;

  const x = (i: number) =>
    padL + (days <= 1 ? plotW / 2 : (i / (days - 1)) * plotW);
  const y = (v: number) =>
    padT + plotH - ((v - minY) / (maxY - minY || 1)) * plotH;

  const yTicks = 9;
  const dayLabelEvery = days <= 15 ? 1 : 5;
  const fmt = (v: number) => Math.round(v).toLocaleString("en-US");
  const means = series.map((s) => ({ ...s, mean: mean(s.values) }));
  const chartResult = means
    .map((s) => `${s.label} avg ${fmt(s.mean)} ${unit}/day`)
    .join(" · ");

  return (
    <div
      id="four-staffing-lines"
      className="mt-4 rounded-lg capstone-chart p-4 shadow-md"
    >
      <ChartTitle>
        Cars fixed per day over the quarter — four staffing lines
      </ChartTitle>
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
            label: `${swatch} = ${s.label} · ${fmt(s.mean)}`,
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
        >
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
                  fontSize="15"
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
            fontSize="17"
            fontWeight="700"
            fill={PLOT_INK}
            transform={`rotate(-90 20 ${(padT + plotBottom) / 2})`}
          >
            Cars fixed per day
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

          {means.map((s) => (
            <line
              key={`mean-${s.id}`}
              x1={padL}
              y1={y(s.mean)}
              x2={w - padR}
              y2={y(s.mean)}
              stroke={s.color}
              strokeWidth={3.5}
              opacity={1}
            >
              <title>{`${s.label} mean: ${fmt(s.mean)} ${unit}/day`}</title>
            </line>
          ))}

          {Array.from({ length: days }, (_, i) => {
            const dayNum = i + 1;
            const xx = x(i);
            const major =
              dayNum === 1 ||
              dayNum === days ||
              dayNum % dayLabelEvery === 0;
            return (
              <g key={`xd-${dayNum}`}>
                <line
                  x1={xx}
                  y1={padT}
                  x2={xx}
                  y2={plotBottom}
                  stroke={PLOT_GRID}
                  strokeWidth={major ? 1 : 0.5}
                  opacity={major ? 0.45 : 0.18}
                />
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
            Day in quarter
          </text>
        </svg>
      </ChartWithLegend>
      <p className="mt-2 text-center text-base text-[#64748b]">
        Four separate lines for one simulated quarter, ordered by exclusive
        pairing: Shop 1 with him, Shop 2 without him, Shop 2 with him, Shop 1
        without him. Bold straight lines are each series&apos; mean. Legend is
        on the right of the graph body.
      </p>
      <ChartConclusion result={chartResult} embedded />
    </div>
  );
}

type StaffingSeries = ReturnType<typeof simulateFourStaffingDays>["series"][number];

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
}: {
  title: string;
  anchorId: string;
  days: number;
  unit: string;
  series: StaffingSeries[];
  minY: number;
  maxY: number;
  note: string;
}) {
  const padL = 56;
  const padR = 28;
  const padT = 56;
  const padB = 64;
  const w = 720;
  const h = 400;
  const plotW = w - padL - padR;
  const plotH = h - padT - padB;
  const plotBottom = h - padB;

  const x = (i: number) =>
    padL + (days <= 1 ? plotW / 2 : (i / (days - 1)) * plotW);
  const y = (v: number) =>
    padT + plotH - ((v - minY) / (maxY - minY || 1)) * plotH;

  const yTicks = 9;
  const dayLabelEvery = days <= 15 ? 1 : 5;
  const fmt = (v: number) => Math.round(v).toLocaleString("en-US");
  const means = series.map((s) => ({ ...s, mean: mean(s.values) }));
  const pairMean = means.reduce((a, s) => a + s.mean, 0);
  const chartResult =
    `${title}: ` +
    means.map((s) => `${s.label} mean ${fmt(s.mean)}`).join(" + ") +
    ` ≈ ${fmt(pairMean)} ${unit}/day together`;

  return (
    <div
      id={anchorId}
      className="mt-4 rounded-lg capstone-chart p-4 shadow-md"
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
            label: `${swatch} = ${s.label} · mean ${fmt(s.mean)}`,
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
        >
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
                  fontSize="15"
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
            fontSize="17"
            fontWeight="700"
            fill={PLOT_INK}
            transform={`rotate(-90 20 ${(padT + plotBottom) / 2})`}
          >
            Cars fixed per day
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

          {means.map((s) => (
            <line
              key={`mean-${s.id}`}
              x1={padL}
              y1={y(s.mean)}
              x2={w - padR}
              y2={y(s.mean)}
              stroke={s.color}
              strokeWidth={3.5}
              opacity={1}
            >
              <title>{`${s.label} mean: ${fmt(s.mean)} ${unit}/day`}</title>
            </line>
          ))}

          {Array.from({ length: days }, (_, i) => {
            const dayNum = i + 1;
            const xx = x(i);
            const major =
              dayNum === 1 ||
              dayNum === days ||
              dayNum % dayLabelEvery === 0;
            return (
              <g key={`xd-${dayNum}`}>
                <line
                  x1={xx}
                  y1={padT}
                  x2={xx}
                  y2={plotBottom}
                  stroke={PLOT_GRID}
                  strokeWidth={major ? 1 : 0.5}
                  opacity={major ? 0.55 : 0.22}
                />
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
            Day in quarter
          </text>
        </svg>
      </ChartWithLegend>
      <p className="mt-2 text-center text-base text-[#64748b]">{note}</p>
      <ChartConclusion result={chartResult} embedded />
    </div>
  );
}

/**
 * Two graphs: Shop 1 choice components, then Shop 2 choice components.
 */
function CompareAndRecommendChart({
  probe,
  answer,
}: {
  probe: CapstoneProbe;
  answer?: CapstoneAnswer;
}) {
  const unit = String(probe.scenario.params.unit ?? "cars fixed");
  const { days, series } = simulateFourStaffingDays(probe);
  const { shop1Choice, shop2Choice } = simulateExclusivePairs(probe);
  const chosenOut = answer?.outcomes[answer.action];

  const byId = Object.fromEntries(series.map((s) => [s.id, s]));
  const shop1PairSeries = [
    byId["shop-1-with"],
    byId["shop-2-without"],
  ].filter(Boolean);
  const shop2PairSeries = [
    byId["shop-2-with"],
    byId["shop-1-without"],
  ].filter(Boolean);

  const allVals = series.flatMap((s) => s.values);
  const minY = Math.min(...allVals) * 0.95;
  const maxY = Math.max(...allVals) * 1.05;
  const fmt = (v: number) => Math.round(v).toLocaleString("en-US");
  const mean1 = mean(shop1Choice);
  const mean2 = mean(shop2Choice);
  const chartResult =
    mean1 === mean2
      ? `both exclusive pairings average about ${fmt(mean1)} ${unit}/day`
      : mean1 > mean2
        ? `Shop 1 choice leads ≈ ${fmt(mean1)} vs ${fmt(mean2)} ${unit}/day`
        : `Shop 2 choice leads ≈ ${fmt(mean2)} vs ${fmt(mean1)} ${unit}/day`;

  return (
    <div id="shop-compare-recommend">
      <ExclusivePairingLinesChart
        title="Shop 1 choice — Shop 1 with him + Shop 2 without him"
        anchorId="shop1-pairing-lines"
        days={days}
        unit={unit}
        series={shop1PairSeries}
        minY={minY}
        maxY={maxY}
        note={`Cars fixed per day over the quarter for the Shop 1 exclusive pairing. Bold straight lines are each series' mean (same y-scale as the Shop 2 chart).`}
      />
      <ExclusivePairingLinesChart
        title="Shop 2 choice — Shop 2 with him + Shop 1 without him"
        anchorId="shop2-pairing-lines"
        days={days}
        unit={unit}
        series={shop2PairSeries}
        minY={minY}
        maxY={maxY}
        note={`Cars fixed per day over the quarter for the Shop 2 exclusive pairing. Bold straight lines are each series' mean (same y-scale as the Shop 1 chart).`}
      />
      <div className="mt-4 rounded-lg capstone-chart p-4 shadow-md">
        <p className="text-center text-base text-[#64748b]">
          Recommendation favors the option that stays inside the shortfall
          limit
          {chosenOut
            ? ` (typical near ${fmt(chosenOut.typical)} ${unit} over a full quarter)`
            : ""}
          .
        </p>
        <ChartConclusion
          result={chartResult}
          embedded
          compare={answer ? { probe, answer } : undefined}
        />
      </div>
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
      <PatrickShopStripChart probe={probe} />
      <FourStaffingLinesChart probe={probe} />
      <CompareAndRecommendChart probe={probe} answer={answer} />
    </div>
  );
}
