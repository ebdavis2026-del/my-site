import {
  ChartConclusion,
  ChartTitle,
  ChartWithLegend,
} from "@/components/capstone/ChartResultBanner";
import {
  CapstonePlotPanel,
  PLOT_GRID,
  PLOT_INK,
} from "@/components/capstone/CapstonePlotPanel";
import {
  CAPSTONE,
  STAFFING_COLORS,
  colorForOption,
} from "@/lib/capstone-colors";
import type {
  CapstoneAnswer,
  CapstoneProbe,
  Row,
} from "@/lib/capstone-helpers";

const STAFFING_ORDER = [
  "shop-1-with",
  "shop-1-without",
  "shop-2-with",
  "shop-2-without",
] as const;

/** Cars fixed (or other numeric outcome) on a history row. */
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

function median(values: number[]): number {
  if (values.length === 0) return 0;
  const s = [...values].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 === 1 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
}

function average(values: number[]): number {
  if (values.length === 0) return 0;
  return values.reduce((a, b) => a + b, 0) / values.length;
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

function pairHistory(a: number[], b: number[]): number[] {
  const out: number[] = [];
  for (const av of a) {
    for (const bv of b) out.push(av + bv);
  }
  return out;
}

function groupFor(probe: CapstoneProbe, row: Row): { id: string; label: string } {
  if (row.shop !== undefined && row.patrick !== undefined) {
    const shop = Number(row.shop);
    const withPatrick = Number(row.patrick) === 1;
    return {
      id: `shop-${shop}-${withPatrick ? "with" : "without"}`,
      label: withPatrick
        ? `Shop ${shop}\nPatrick there`
        : `Shop ${shop}\nPatrick away`,
    };
  }
  if (row.price !== undefined) {
    return { id: `price-${row.price}`, label: `Price ${row.price}` };
  }
  if (row.channel !== undefined) {
    const spend =
      row.spend !== undefined
        ? `, spend ${row.spend}`
        : row.cost !== undefined
          ? `, cost ${row.cost}`
          : "";
    return { id: `channel-${row.channel}${spend}`, label: `Channel ${row.channel}${spend}` };
  }
  if (row.bakery !== undefined || probe.domain === "inventory") {
    return { id: "bakery", label: "Bakery history" };
  }
  return { id: "all", label: "All past days" };
}

type Center = "median" | "average";

function PairingCenterChart({
  probe,
  center,
}: {
  probe: CapstoneProbe;
  center: Center;
}) {
  const unit = String(probe.scenario.params.unit ?? "cars fixed");
  const byGroup = historyByStaffingGroup(probe);
  const n1With = (byGroup.get("shop-1-with") ?? []).length;
  const n2Without = (byGroup.get("shop-2-without") ?? []).length;
  const n2With = (byGroup.get("shop-2-with") ?? []).length;
  const n1Without = (byGroup.get("shop-1-without") ?? []).length;
  const shop1Pair = pairHistory(
    byGroup.get("shop-1-with") ?? [],
    byGroup.get("shop-2-without") ?? []
  );
  const shop2Pair = pairHistory(
    byGroup.get("shop-2-with") ?? [],
    byGroup.get("shop-1-without") ?? []
  );

  const groups = [
    {
      id: "shop-1-choice",
      label: "Shop 1 there\n+ Shop 2 not there",
      points: shop1Pair.map((value, i) => ({ i, value })),
      centerValue: center === "average" ? average(shop1Pair) : median(shop1Pair),
      color: CAPSTONE.shop1,
    },
    {
      id: "shop-2-choice",
      label: "Shop 2 there\n+ Shop 1 not there",
      points: shop2Pair.map((value, i) => ({ i, value })),
      centerValue: center === "average" ? average(shop2Pair) : median(shop2Pair),
      color: CAPSTONE.shop2,
    },
  ];

  const values = groups.flatMap((g) => g.points.map((p) => p.value));
  const minY = Math.min(...values, 0);
  const maxY = Math.max(...values, 1);
  const w = 720;
  const h = 400;
  const padL = 64;
  const padR = 36;
  const padT = 68;
  const padB = 120;
  const colW = (w - padL - padR) / groups.length;
  const y = (v: number) =>
    h - padB - ((v - minY) / (maxY - minY || 1)) * (h - padT - padB);
  const fmt = (v: number) => {
    if (center === "average") {
      const one = Math.round(v * 10) / 10;
      return Number.isInteger(one)
        ? one.toLocaleString("en-US")
        : one.toLocaleString("en-US", {
            minimumFractionDigits: 1,
            maximumFractionDigits: 1,
          });
    }
    return Math.round(v).toLocaleString("en-US");
  };
  const markLabel = center === "average" ? "average" : "median";
  /** Median/average bar: high-contrast so it reads over the dots. */
  const markColor = center === "average" ? "#0b2545" : CAPSTONE.median;
  const chartResult =
    `exclusive-pairing history ${markLabel}s — Shop 1 there + Shop 2 not there ` +
    `${fmt(groups[0].centerValue)} ${unit}; Shop 2 there + Shop 1 not there ` +
    `${fmt(groups[1].centerValue)} ${unit}`;

  return (
    <div
      id={center === "average" ? "history-vs-average" : "history-vs-median-pairs"}
      className="mt-3 overflow-x-auto rounded-lg capstone-chart p-4 shadow-md"
    >
      <ChartTitle>
        {center === "average"
          ? "History: exclusive pairings vs average"
          : "History: exclusive pairings vs median"}
      </ChartTitle>
      <div className="mb-3 rounded border border-black bg-white px-3 py-2 text-sm text-[#0f172a]">
        <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#475569]">
          How the pairing dots are counted
        </p>
        <div className="mt-2 grid gap-3 sm:grid-cols-2">
          <div>
            <p className="font-semibold text-[#00B050]">
              Shop 1 choice (Patrick at Shop 1)
            </p>
            <p className="mt-1 leading-snug text-[#334155]">
              {n1With} days Shop 1 with him × {n2Without} days Shop 2 without
              him
            </p>
            <p className="mt-1 font-semibold tabular-nums">
              {n1With} × {n2Without} = {shop1Pair.length} possible day-sums
            </p>
          </div>
          <div>
            <p className="font-semibold text-[#0066FF]">
              Shop 2 choice (Patrick at Shop 2)
            </p>
            <p className="mt-1 leading-snug text-[#334155]">
              {n2With} days Shop 2 with him × {n1Without} days Shop 1 without
              him
            </p>
            <p className="mt-1 font-semibold tabular-nums">
              {n2With} × {n1Without} = {shop2Pair.length} possible day-sums
            </p>
          </div>
        </div>
        <p className="mt-2 text-[12px] leading-snug text-[#64748b]">
          Each dot is one what-if total (one history day from each side added),
          not a day that both happened together.
        </p>
      </div>
      <ChartWithLegend
        items={[
          {
            label: "Green = Shop 1 there + Shop 2 not there",
            color: groups[0].color,
            borderColor: "#000000",
            mark: "dot" as const,
          },
          {
            label: "Blue = Shop 2 there + Shop 1 not there",
            color: groups[1].color,
            borderColor: "#000000",
            mark: "dot" as const,
          },
          {
            label:
              center === "average"
                ? "Dark blue bar = average"
                : "Magenta bar = median",
            color: markColor,
            mark: "solid" as const,
          },
        ]}
      >
        <svg
          viewBox={`0 0 ${w} ${h}`}
          width="100%"
          role="img"
          aria-label={`Combined past pairings: Shop 1 there plus Shop 2 not there, compared with Shop 2 there plus Shop 1 not there. One dot per historical pairing sum, with ${markLabel}s marked.`}
        >
          <rect x={0} y={0} width={w} height={h} fill="var(--capstone-chart-bg)" />
          <CapstonePlotPanel w={w} h={h} />

          <line x1={padL} y1={padT} x2={padL} y2={h - padB} stroke={PLOT_INK} />
          <line x1={padL} y1={h - padB} x2={w - padR} y2={h - padB} stroke={PLOT_INK} />
          <text
            x={22}
            y={(padT + h - padB) / 2}
            fontSize="18"
            fill={PLOT_INK}
            transform={`rotate(-90 22 ${(padT + h - padB) / 2})`}
            textAnchor="middle"
          >
            {unit}
          </text>

          {groups.map((g, gi) => (
            <rect
              key={`bg-${g.id}`}
              x={padL + colW * gi + 8}
              y={padT}
              width={colW - 16}
              height={h - padT - padB}
              fill={g.color}
              opacity={0.06}
            />
          ))}

          {/* Horizontal grid on top of column washes so lines stay visible */}
          {Array.from({ length: 11 }, (_, i) => {
            const t = i / 10;
            const v = minY + t * (maxY - minY);
            const yy = y(v);
            return (
              <g key={t}>
                <line
                  x1={padL}
                  y1={yy}
                  x2={w - padR}
                  y2={yy}
                  stroke={PLOT_GRID}
                  strokeWidth={1.25}
                  opacity={0.95}
                />
                <line x1={padL - 4} y1={yy} x2={padL} y2={yy} stroke={PLOT_INK} />
                <text x={padL - 8} y={yy + 4} textAnchor="end" fontSize="15" fill={PLOT_INK}>
                  {Math.round(v)}
                </text>
              </g>
            );
          })}

          {groups.map((g, gi) => {
            const cx0 = padL + colW * (gi + 0.5);
            const lines = g.label.split("\n");
            return (
              <g key={g.id}>
                {g.points.map((p, j) => {
                  // Spread points wider so the pairing scatter reads as many dots,
                  // not one dense mark.
                  const jitter = ((j % 15) - 7) * 6;
                  return (
                    <circle
                      key={p.i}
                      cx={cx0 + jitter}
                      cy={y(p.value)}
                      r={3.6}
                      fill={g.color}
                      fillOpacity={0.6}
                      stroke="#000000"
                      strokeWidth={1.2}
                    >
                      <title>
                        {lines.join(" ")}: {p.value} {unit}
                      </title>
                    </circle>
                  );
                })}
                <line
                  x1={padL + colW * gi + 8}
                  y1={y(g.centerValue)}
                  x2={padL + colW * (gi + 1) - 8}
                  y2={y(g.centerValue)}
                  stroke={markColor}
                  strokeWidth={4}
                  strokeLinecap="round"
                />
                <text
                  x={cx0}
                  y={y(g.centerValue) - 10}
                  textAnchor="middle"
                  fontSize="18"
                  fontWeight="800"
                  fill={markColor}
                >
                  {markLabel} {fmt(g.centerValue)}
                </text>
                {lines.map((line, li) => (
                  <text
                    key={li}
                    x={cx0}
                    y={h - padB + 26 + li * 20}
                    textAnchor="middle"
                    fontSize="19"
                    fontWeight={li === 0 ? "700" : "600"}
                    fill={g.color}
                  >
                    {line}
                  </text>
                ))}
                <text
                  x={cx0}
                  y={h - 16}
                  textAnchor="middle"
                  fontSize="18"
                  fontWeight="700"
                  fill={g.color}
                >
                  {g.points.length} pairings
                </text>
              </g>
            );
          })}
        </svg>
      </ChartWithLegend>
      <p className="mt-2 text-sm text-muted">
        This {markLabel} chart compares the two exclusive pairings directly.
        Each dot is one historical pairing sum, and the{" "}
        bold {center === "average" ? "dark blue" : "magenta"} bar is that
        pairing&apos;s {markLabel}.
      </p>
      <ChartConclusion result={chartResult} embedded />
    </div>
  );
}

/**
 * History dots for one center mark (median or average).
 * Only the median chart carries the graded data-capstone attrs.
 */
function HistoryDotsChart({
  probe,
  center,
  graded = false,
}: {
  probe: CapstoneProbe;
  center: Center;
  graded?: boolean;
}) {
  const rows = probe.history;
  const unit = String(probe.scenario.params.unit ?? "cars fixed");
  const points = rows.map((row, i) => ({
    i,
    value: outcomeValue(row),
    ...groupFor(probe, row),
  }));

  const byId = new Map<
    string,
    { id: string; label: string; points: typeof points }
  >();
  for (const p of points) {
    const g = byId.get(p.id) ?? { id: p.id, label: p.label, points: [] };
    g.points.push(p);
    byId.set(p.id, g);
  }

  const orderedIds = [
    ...STAFFING_ORDER.filter((id) => byId.has(id)),
    ...[...byId.keys()].filter(
      (id) => !(STAFFING_ORDER as readonly string[]).includes(id)
    ),
  ];

  const groups = orderedIds.map((id, gi) => {
    const g = byId.get(id)!;
    const vals = g.points.map((p) => p.value);
    const centerValue = center === "average" ? average(vals) : median(vals);
    return {
      ...g,
      centerValue,
      color: STAFFING_COLORS[id] ?? colorForOption(id, gi),
    };
  });

  const values = points.map((p) => p.value);
  const minY = Math.min(...values, 0);
  const maxY = Math.max(...values, 1);
  const w = Math.max(720, groups.length * 170);
  const h = 400;
  const padL = 64;
  const padR = 36;
  const padT = 68;
  const padB = 120;
  const colW = (w - padL - padR) / Math.max(groups.length, 1);
  const y = (v: number) =>
    h - padB - ((v - minY) / (maxY - minY || 1)) * (h - padT - padB);

  const markLabel = center === "average" ? "average" : "median";
  /** Median/average bar: high-contrast so it reads over the dots. */
  const markColor = center === "average" ? "#0b2545" : CAPSTONE.median;
  /** Averages: one decimal to match DAG draw.mean; medians: whole cars. */
  const fmt = (v: number) => {
    if (center === "average") {
      const one = Math.round(v * 10) / 10;
      return Number.isInteger(one)
        ? one.toLocaleString("en-US")
        : one.toLocaleString("en-US", {
            minimumFractionDigits: 1,
            maximumFractionDigits: 1,
          });
    }
    return Math.round(v).toLocaleString("en-US");
  };
  const groupSummary = groups
    .map(
      (g) =>
        `${g.label.replace("\n", " ")} ${fmt(g.centerValue)} ${unit}`
    )
    .join("; ");

  const chartResult =
    groups.length === 0
      ? `no history rows to summarize`
      : center === "average"
        ? `averages from ${rows.length} past days — ${groupSummary}`
        : `medians from ${rows.length} past days — ${groupSummary}`;

  return (
    <div
      {...(graded
        ? {
            "data-capstone": "all-data-chart",
            "data-points": rows.length,
          }
        : { id: "history-vs-average" })}
      className="mt-3 overflow-x-auto rounded-lg capstone-chart p-4 shadow-md"
    >
      <ChartTitle>
        {center === "average"
          ? "History: staffing groups vs average"
          : "History: staffing groups vs median"}
      </ChartTitle>
      <ChartWithLegend
        items={[
          ...groups.map((g) => {
            const plain = g.label.replace("\n", " · ");
            const swatch =
              g.id === "shop-1-with"
                ? "Green"
                : g.id === "shop-1-without"
                  ? "Light green"
                  : g.id === "shop-2-with"
                    ? "Blue"
                    : g.id === "shop-2-without"
                      ? "Light blue"
                      : "Color";
            return {
              label: `${swatch} = ${plain}`,
              color: g.color,
              borderColor: "#000000",
              mark: "dot" as const,
            };
          }),
          {
            label:
              center === "average"
                ? "Dark blue bar = average"
                : "Magenta bar = median",
            color: markColor,
            mark: "solid" as const,
          },
        ]}
      >
        <svg
          viewBox={`0 0 ${w} ${h}`}
          width="100%"
          role="img"
          aria-label={`Cars fixed each past day. One dot per history row (${rows.length} total). A horizontal mark shows each group's ${markLabel}.`}
        >
          <rect
            x={0}
            y={0}
            width={w}
            height={h}
            fill="var(--capstone-chart-bg)"
          />
          <CapstonePlotPanel w={w} h={h} />

          <line x1={padL} y1={padT} x2={padL} y2={h - padB} stroke={PLOT_INK} />
          <line
            x1={padL}
            y1={h - padB}
            x2={w - padR}
            y2={h - padB}
            stroke={PLOT_INK}
          />
          <text
            x={22}
            y={(padT + h - padB) / 2}
            fontSize="18"
            fill={PLOT_INK}
            transform={`rotate(-90 22 ${(padT + h - padB) / 2})`}
            textAnchor="middle"
          >
            {unit}
          </text>
          {groups.map((g, gi) => (
            <rect
              key={`bg-${g.id}`}
              x={padL + colW * gi + 8}
              y={padT}
              width={colW - 16}
              height={h - padT - padB}
              fill={g.color}
              opacity={0.06}
            />
          ))}

          {/* Horizontal grid on top of column washes so lines stay visible */}
          {Array.from({ length: 11 }, (_, i) => {
            const t = i / 10;
            const v = minY + t * (maxY - minY);
            const yy = y(v);
            return (
              <g key={t}>
                <line
                  x1={padL}
                  y1={yy}
                  x2={w - padR}
                  y2={yy}
                  stroke={PLOT_GRID}
                  strokeWidth={1.25}
                  opacity={0.95}
                />
                <line
                  x1={padL - 4}
                  y1={yy}
                  x2={padL}
                  y2={yy}
                  stroke={PLOT_INK}
                />
                <text
                  x={padL - 8}
                  y={yy + 4}
                  textAnchor="end"
                  fontSize="15"
                  fill={PLOT_INK}
                >
                  {Math.round(v)}
                </text>
              </g>
            );
          })}

          {groups.map((g, gi) => {
            const cx0 = padL + colW * (gi + 0.5);
            const lines = g.label.split("\n");
            return (
              <g key={g.id}>
                {g.points.map((p, j) => {
                  const jitter = ((j % 9) - 4) * 3.5;
                  return (
                    <circle
                      key={p.i}
                      cx={cx0 + jitter}
                      cy={y(p.value)}
                      r={4.5}
                      fill={g.color}
                      opacity={0.9}
                    >
                      <title>
                        {lines.join(", ")}: {p.value} {unit}
                      </title>
                    </circle>
                  );
                })}
                <line
                  x1={cx0 - colW * 0.32}
                  y1={y(g.centerValue)}
                  x2={cx0 + colW * 0.32}
                  y2={y(g.centerValue)}
                  stroke={markColor}
                  strokeWidth={4}
                  strokeLinecap="round"
                />
                <text
                  x={cx0}
                  y={y(g.centerValue) - 12}
                  textAnchor="middle"
                  fontSize="18"
                  fontWeight="800"
                  fill={markColor}
                >
                  {markLabel} {fmt(g.centerValue)}
                </text>
                {lines.map((line, li) => (
                  <text
                    key={li}
                    x={cx0}
                    y={h - padB + 26 + li * 20}
                    textAnchor="middle"
                    fontSize="19"
                    fontWeight={li === 0 ? "700" : "600"}
                    fill={g.color}
                  >
                    {line}
                  </text>
                ))}
                <text
                  x={cx0}
                  y={h - 16}
                  textAnchor="middle"
                  fontSize="18"
                  fontWeight="700"
                  fill={g.color}
                >
                  {g.points.length} days
                </text>
              </g>
            );
          })}
        </svg>
      </ChartWithLegend>
      <p className="mt-2 text-sm text-muted">
        {center === "average"
          ? `Same ${rows.length} history dots as the median chart, with each group's average marked.`
          : `Each dot is one history row (${rows.length} total).`}{" "}
        Counts:{" "}
        {groups
          .map((g) => `${g.label.replace("\n", " ")} = ${g.points.length}`)
          .join("; ")}
        . The bold {center === "average" ? "dark blue" : "magenta"} bar is each
        group&apos;s {markLabel}.
      </p>
      <ChartConclusion result={chartResult} embedded />
    </div>
  );
}

/**
 * Two history charts: first vs median (graded), then the same data vs average.
 */
export function HistoryChart({
  probe,
  answer: _answer,
}: {
  probe: CapstoneProbe;
  answer?: CapstoneAnswer;
}) {
  return (
    <div id="history-charts">
      <h3 className="mt-6 text-xl font-extrabold tracking-[0.02em] text-[#0b2545]">
        History: data vs median
      </h3>
      <p className="mt-2 max-w-prose text-muted">
        First, compare the two exclusive pairings directly with medians marked
        in magenta. Then the original four-group median chart stays below so you
        can still see where those pairing medians came from.
      </p>
      <PairingCenterChart probe={probe} center="median" />
      <h3 className="mt-10 text-xl font-extrabold tracking-[0.02em] text-[#0b2545]">
        History: staffing groups vs median
      </h3>
      <p className="mt-2 max-w-prose text-muted">
        One dot per past day. The magenta bar in each column is that
        group&apos;s median (middle) cars-fixed value.
      </p>
      <HistoryDotsChart probe={probe} center="median" graded />

      <h3 className="mt-10 text-xl font-extrabold tracking-[0.02em] text-[#0b2545]">
        History: data vs average
      </h3>
      <p className="mt-2 max-w-prose text-muted">
        This chart compares the two exclusive pairings directly: Shop 1 there +
        Shop 2 not there versus Shop 2 there + Shop 1 not there, with each
        pairing&apos;s average marked in black.
      </p>
      <PairingCenterChart probe={probe} center="average" />

      <h3 className="mt-10 text-xl font-extrabold tracking-[0.02em] text-[#0b2545]">
        History: staffing groups vs average
      </h3>
      <p className="mt-2 max-w-prose text-muted">
        This is the original four-group average chart, so you can still see
        where the pairing numbers came from.
      </p>
      <HistoryDotsChart probe={probe} center="average" />
    </div>
  );
}
