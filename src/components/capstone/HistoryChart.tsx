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
import { RecommendedIcon } from "@/components/capstone/RecommendedIcon";
import { RecommendedPanel } from "@/components/capstone/RecommendedPanel";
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
  answer,
}: {
  probe: CapstoneProbe;
  center: Center;
  answer?: CapstoneAnswer;
}) {
  const unit = String(probe.scenario.params.unit ?? "cars fixed");
  const periodLength = Number(probe.scenario.params.periodLength) || 60;
  const byGroup = historyByStaffingGroup(probe);
  const centerOf = (id: string) => {
    const vals = byGroup.get(id) ?? [];
    return center === "average" ? average(vals) : median(vals);
  };
  const n1With = (byGroup.get("shop-1-with") ?? []).length;
  const n2Without = (byGroup.get("shop-2-without") ?? []).length;
  const n2With = (byGroup.get("shop-2-with") ?? []).length;
  const n1Without = (byGroup.get("shop-1-without") ?? []).length;

  const a1With = centerOf("shop-1-with");
  const a2Without = centerOf("shop-2-without");
  const a2With = centerOf("shop-2-with");
  const a1Without = centerOf("shop-1-without");

  // Round each side first so legend parts add to the total (33 + 33 = 66).
  const partNum = (v: number) => Math.round(v);
  const fmtPart = (v: number) => partNum(v).toLocaleString("en-US");

  const groups = [
    {
      id: "shop-1-choice",
      label: `Shop 1 there (${fmtPart(a1With)})\n+ Shop 2 not there (${fmtPart(a2Without)})`,
      partA: a1With,
      partB: a2Without,
      nA: n1With,
      nB: n2Without,
      centerValue: partNum(a1With) + partNum(a2Without),
      color: CAPSTONE.shop1,
    },
    {
      id: "shop-2-choice",
      label: `Shop 2 there (${fmtPart(a2With)})\n+ Shop 1 not there (${fmtPart(a1Without)})`,
      partA: a2With,
      partB: a1Without,
      nA: n2With,
      nB: n1Without,
      centerValue: partNum(a2With) + partNum(a1Without),
      color: CAPSTONE.shop2,
    },
  ];

  const values = groups.map((g) => g.centerValue);
  const minY = Math.min(...values, 0) * 0.9;
  const maxY = Math.max(...values, 1) * 1.1;
  const w = 720;
  const h = 400;
  const padL = 64;
  const padR = 36;
  const padT = 34;
  const padB = 60;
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
  /** Median and average labels/bars = black (white halo so they stay readable). */
  const markColor = "#000000";
  const recommendShop1 = answer?.action !== "shop-2";

  return (
    <div
      id={
        center === "average"
          ? "history-vs-average-pairs"
          : "history-vs-median-pairs"
      }
      className="mt-3 overflow-x-auto rounded-lg capstone-chart p-4 shadow-md"
    >
      <ChartTitle>
        {center === "average"
          ? "Documentation: exclusive Scenarios vs average"
          : "Documentation: exclusive Scenarios vs median"}
      </ChartTitle>
      <div className="mb-3 rounded border border-black bg-white px-3 py-2 text-sm text-[#0f172a]">
        <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#475569]">
          How each choice is added
        </p>
        <div className="mt-2 grid gap-3 sm:grid-cols-2">
          <div>
            <p className="font-semibold text-[#00B050]">
              Shop 1 choice (Patrick at Shop 1)
            </p>
            <p className="mt-1 font-semibold tabular-nums leading-snug text-[#334155]">
              {fmt(groups[0].partA)} + {fmt(groups[0].partB)} ={" "}
              {fmt(groups[0].centerValue)} {unit}/day
            </p>
            <p className="mt-1 text-[12px] text-[#64748b]">
              Shop 1 with Patrick ({n1With} days) + Shop 2 without Patrick ({n2Without}{" "}
              days)
            </p>
          </div>
          <div>
            <p className="font-semibold text-[#0066FF]">
              Shop 2 choice (Patrick at Shop 2)
            </p>
            <p className="mt-1 font-semibold tabular-nums leading-snug text-[#334155]">
              {fmt(groups[1].partA)} + {fmt(groups[1].partB)} ={" "}
              {fmt(groups[1].centerValue)} {unit}/day
            </p>
            <p className="mt-1 text-[12px] text-[#64748b]">
              Shop 2 with Patrick ({n2With} days) + Shop 1 without Patrick ({n1Without}{" "}
              days)
            </p>
          </div>
        </div>
      </div>
      <ChartWithLegend
        items={[
          {
            label: `Green = Shop 1 choice (${fmt(groups[0].partA)}) + Shop 2 not there (${fmt(groups[0].partB)})`,
            color: groups[0].color,
            borderColor: "#000000",
            mark: "dot" as const,
          },
          {
            label: `Blue = Shop 2 choice (${fmt(groups[1].partA)}) + Shop 1 not there (${fmt(groups[1].partB)})`,
            color: groups[1].color,
            borderColor: "#000000",
            mark: "dot" as const,
          },
          {
            label:
              center === "average"
                ? "Black bar = average"
                : "Black bar = median",
            color: markColor,
            mark: "solid" as const,
          },
        ]}
      >
        <svg
          viewBox={`0 0 ${w} ${h}`}
          width="100%"
          role="img"
          aria-label={`Exclusive Scenarios compared by adding each side's ${markLabel}. Shop 1 choice and Shop 2 choice, with black ${markLabel} marks.`}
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
            {unit}/day
          </text>

          {groups.map((g, gi) => (
            <rect
              key={`bg-${g.id}`}
              x={padL + colW * gi + 8}
              y={padT}
              width={colW - 16}
              height={h - padT - padB}
              fill={g.color}
              opacity={0.08}
            />
          ))}

          {Array.from({ length: 5 }, (_, i) => {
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
            const yy = y(g.centerValue);
            return (
              <g key={g.id}>
                <circle
                  cx={cx0}
                  cy={yy}
                  r={10}
                  fill={g.color}
                  stroke="#000000"
                  strokeWidth={2}
                >
                  <title>
                    {fmt(g.partA)} + {fmt(g.partB)} = {fmt(g.centerValue)} {unit}
                    /day
                  </title>
                </circle>
                <line
                  x1={padL + colW * gi + 16}
                  y1={yy}
                  x2={padL + colW * (gi + 1) - 16}
                  y2={yy}
                  stroke={markColor}
                  strokeWidth={4}
                  strokeLinecap="round"
                />
                <text
                  x={cx0}
                  y={yy - 16}
                  textAnchor="middle"
                  fontSize="18"
                  fontWeight="800"
                  fill={markColor}
                  stroke="#ffffff"
                  strokeWidth={5}
                  paintOrder="stroke fill"
                >
                  {markLabel} {fmt(g.centerValue)}
                </text>
                <text
                  x={cx0}
                  y={yy + 28}
                  textAnchor="middle"
                  fontSize="14"
                  fontWeight="700"
                  fill={markColor}
                  stroke="#ffffff"
                  strokeWidth={4}
                  paintOrder="stroke fill"
                >
                  {fmt(g.partA)} + {fmt(g.partB)}
                </text>
                {lines.map((line, li) => (
                  <text
                    key={li}
                    x={cx0}
                    y={h - padB + 26 + li * 18}
                    textAnchor="middle"
                    fontSize="15"
                    fontWeight={li === 0 ? "700" : "600"}
                    fill={g.color}
                    stroke="#ffffff"
                    strokeWidth={4}
                    paintOrder="stroke fill"
                  >
                    {line}
                  </text>
                ))}
              </g>
            );
          })}
        </svg>
      </ChartWithLegend>
      <p className="mt-2 text-sm text-muted">
        This {markLabel} chart compares the two exclusive Scenarios directly.
        Each Scenario adds the two sides&apos; {markLabel}s; the bold black bar
        is that total.
      </p>
      <div className="mt-4 overflow-hidden rounded-md border-[3px] border-[#0a0a0a] text-left">
        <p className="bg-[#ffedd5] px-4 py-2 text-lg font-bold !text-[#0a0a0a]">
          Results:
        </p>
        <div className="grid gap-3 border-t-[3px] border-[#0a0a0a] p-3 sm:grid-cols-2">
          {recommendShop1 ? (
            <RecommendedPanel>
              <p className="capstone-recommended__label flex items-center gap-2 text-[11px] font-bold uppercase">
                <RecommendedIcon size="md" />
                <span>Recommended — Shop 1 choice</span>
              </p>
              <p className="mt-2 text-base font-semibold leading-snug text-[#0a0a0a]">
                Shop 1 there + Shop 2 not there ={" "}
                <span className="tabular-nums">
                  {fmt(groups[0].centerValue)}
                </span>{" "}
                cars {markLabel}/day
              </p>
              <p className="mt-2 text-base font-semibold leading-snug text-[#0a0a0a]">
                <span className="tabular-nums">
                  {fmt(groups[0].centerValue)} × {periodLength} ={" "}
                  {fmt(Math.round(groups[0].centerValue) * periodLength)}
                </span>{" "}
                {unit} over {periodLength} days
              </p>
            </RecommendedPanel>
          ) : (
            <div className="rounded-md border border-[#94a3b8] bg-[#f8fafc] px-4 py-3">
              <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#475569]">
                Other option — Shop 1 choice
              </p>
              <p className="mt-2 text-base font-semibold leading-snug text-[#0a0a0a]">
                Shop 1 there + Shop 2 not there ={" "}
                <span className="tabular-nums">
                  {fmt(groups[0].centerValue)}
                </span>{" "}
                cars {markLabel}/day
              </p>
              <p className="mt-2 text-base font-semibold leading-snug text-[#0a0a0a]">
                <span className="tabular-nums">
                  {fmt(groups[0].centerValue)} × {periodLength} ={" "}
                  {fmt(Math.round(groups[0].centerValue) * periodLength)}
                </span>{" "}
                {unit} over {periodLength} days
              </p>
            </div>
          )}
          {!recommendShop1 ? (
            <RecommendedPanel>
              <p className="capstone-recommended__label flex items-center gap-2 text-[11px] font-bold uppercase">
                <RecommendedIcon size="md" />
                <span>Recommended — Shop 2 choice</span>
              </p>
              <p className="mt-2 text-base font-semibold leading-snug text-[#0a0a0a]">
                Shop 2 there + Shop 1 not there ={" "}
                <span className="tabular-nums">
                  {fmt(groups[1].centerValue)}
                </span>{" "}
                cars {markLabel}/day
              </p>
              <p className="mt-2 text-base font-semibold leading-snug text-[#0a0a0a]">
                <span className="tabular-nums">
                  {fmt(groups[1].centerValue)} × {periodLength} ={" "}
                  {fmt(Math.round(groups[1].centerValue) * periodLength)}
                </span>{" "}
                {unit} over {periodLength} days
              </p>
            </RecommendedPanel>
          ) : (
            <div className="rounded-md border border-[#94a3b8] bg-[#f8fafc] px-4 py-3">
              <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#475569]">
                Other option — Shop 2 choice
              </p>
              <p className="mt-2 text-base font-semibold leading-snug text-[#0a0a0a]">
                Shop 2 there + Shop 1 not there ={" "}
                <span className="tabular-nums">
                  {fmt(groups[1].centerValue)}
                </span>{" "}
                cars {markLabel}/day
              </p>
              <p className="mt-2 text-base font-semibold leading-snug text-[#0a0a0a]">
                <span className="tabular-nums">
                  {fmt(groups[1].centerValue)} × {periodLength} ={" "}
                  {fmt(Math.round(groups[1].centerValue) * periodLength)}
                </span>{" "}
                {unit} over {periodLength} days
              </p>
            </div>
          )}
        </div>
      </div>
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
  const padT = 34;
  const padB = 60;
  const colW = (w - padL - padR) / Math.max(groups.length, 1);
  const y = (v: number) =>
    h - padB - ((v - minY) / (maxY - minY || 1)) * (h - padT - padB);

  const markLabel = center === "average" ? "average" : "median";
  /** Median and average labels/bars = black. */
  const markColor = "#000000";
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
        `${g.label.replace("\n", " ")} ${fmt(g.centerValue)} ${unit}/day`
    )
    .join("; ");

  const chartResult =
    groups.length === 0
      ? `no history rows to summarize`
      : center === "average"
        ? `per-day averages from ${rows.length} past days of history — ${groupSummary}`
        : `per-day medians from ${rows.length} past days of history — ${groupSummary}`;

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
        <span className="inline-block whitespace-nowrap">
          {center === "average"
            ? "Documentation: Average Cars Fixed By Day for Shop 1 & Shop 2"
            : "Documentation: Median for Past Cars Fixed By Day for Shop 1 & Shop 2"}
        </span>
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
                ? "Black bar = average"
                : "Black bar = median",
            color: markColor,
            mark: "solid" as const,
          },
        ]}
      >
        <svg
          viewBox={`0 0 ${w} ${h}`}
          width="100%"
          role="img"
          aria-label={`Cars fixed in the past. One dot per day cars were fixed (${rows.length} total). A horizontal mark shows each group's ${markLabel}.`}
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
          {Array.from({ length: 5 }, (_, i) => {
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
                  y={y(g.centerValue) - 12}
                  textAnchor="middle"
                  fontSize="18"
                  fontWeight="800"
                  fill={markColor}
                  stroke="#ffffff"
                  strokeWidth={5}
                  paintOrder="stroke fill"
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
      <ChartConclusion result={chartResult} embedded />
    </div>
  );
}

/**
 * History charts: exclusive pairings vs median, then staffing groups
 * (median + average). Exclusive pairings vs average removed.
 */
export function HistoryChart({
  probe,
  answer,
}: {
  probe: CapstoneProbe;
  answer?: CapstoneAnswer;
}) {
  return (
    <div id="history-charts">
      <HistoryDotsChart probe={probe} center="average" />
    </div>
  );
}
