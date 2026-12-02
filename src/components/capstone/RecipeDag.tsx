import type { CapstoneAnswer, CapstoneProbe, DagNode } from "@/lib/capstone-helpers";
import { CAPSTONE } from "@/lib/capstone-colors";
import {
  ChartConclusion,
  ChartResultBanner,
  ChartWithLegend,
} from "@/components/capstone/ChartResultBanner";
import { CapstonePlotPanel } from "@/components/capstone/CapstonePlotPanel";

type Pos = { x: number; y: number; w: number; h: number; cx: number; cy: number };

/**
 * Short names shown inside each box (SVG text does not wrap).
 * Full plain sentences are listed under the drawing with matching numbers.
 * Average / past-day counts come from each node's draw.mean and basedOn.
 */
const SHORT_NAME: Record<string, string> = {
  "avg-shop-1-with": "Shop 1 average, with Patrick",
  "avg-shop-2-without": "Shop 2 average, without Patrick",
  "avg-shop-1-without": "Shop 1 average, without Patrick",
  "avg-shop-2-with": "Shop 2 average, with Patrick",
  "cars-shop-1-with": "Shop 1 day, with Patrick",
  "cars-shop-2-without": "Shop 2 day, without Patrick",
  "cars-shop-1-without": "Shop 1 day, without Patrick",
  "cars-shop-2-with": "Shop 2 day, with Patrick",
  "total-shop-1": "Total if he works at Shop 1",
  "total-shop-2": "Total if he works at Shop 2",
};

function fmtAvg(n: number): string {
  return Number.isInteger(n) ? String(n) : n.toFixed(1);
}

/** Resolve a node's history average cars/day (follows daily → once mean id). */
function avgCarsPerDay(n: DagNode, byId: Map<string, DagNode>): number | null {
  if (n.draw && typeof n.draw.mean === "number") return n.draw.mean;
  if (n.draw && typeof n.draw.mean === "string") {
    const parent = byId.get(n.draw.mean);
    if (parent?.draw && typeof parent.draw.mean === "number") {
      return parent.draw.mean;
    }
  }
  return null;
}

/**
 * Patrick layout (no crossing arrows):
 *   Top:    avg Shop1 with | avg Shop2 without | avg Shop1 without | avg Shop2 with
 *   Middle: day Shop1 with | day Shop2 without | day Shop1 without | day Shop2 with
 *   Bottom: total Shop 1 (under first two)      | total Shop 2 (under last two)
 *
 * Result arrows from the table:
 *   total-shop-1 ← cars-shop-1-with + cars-shop-2-without  (two feeders)
 *   total-shop-2 ← cars-shop-2-with + cars-shop-1-without  (two feeders)
 */
const PATRICK_TOP = [
  "avg-shop-1-with",
  "avg-shop-2-without",
  "avg-shop-1-without",
  "avg-shop-2-with",
] as const;

const PATRICK_MIDDLE = [
  "cars-shop-1-with",
  "cars-shop-2-without",
  "cars-shop-1-without",
  "cars-shop-2-with",
] as const;

const PATRICK_RESULTS = ["total-shop-1", "total-shop-2"] as const;

/** Few past days → thin evidence (Shop 2 with Patrick has only 2). */
const THIN_DAYS = 10;

function rowOf(n: DagNode): number {
  if (n.repeat === "once") return 0;
  if (n.repeat === "daily" || n.repeat === "weekly") return 1;
  return 2;
}

function shortName(n: DagNode): string {
  if (SHORT_NAME[n.id]) return SHORT_NAME[n.id];
  const words = n.id.replace(/-/g, " ");
  return words.length > 28 ? `${words.slice(0, 26)}…` : words;
}

/**
 * Box label + stats: name lines, then average / past-day / rough quarter.
 */
function boxLines(
  n: DagNode,
  num: number,
  byId: Map<string, DagNode>,
  edges: [string, string][],
  periodDays: number
): { nameLines: string[]; statLines: string[] } {
  const name = shortName(n);
  const nameLines: string[] = [];
  if (name.length <= 22) {
    nameLines.push(`${num}. ${name}`);
  } else {
    const parts = name.split(", ");
    if (parts.length === 2) {
      nameLines.push(`${num}. ${parts[0]},`, parts[1]);
    } else {
      const words = name.split(" ");
      const mid = Math.ceil(words.length / 2);
      nameLines.push(
        `${num}. ${words.slice(0, mid).join(" ")}`,
        words.slice(mid).join(" ")
      );
    }
  }

  const statLines: string[] = [];
  if (n.repeat === "once") {
    const avg = avgCarsPerDay(n, byId);
    if (avg != null) statLines.push(`${fmtAvg(avg)} cars/day avg`);
    if (typeof n.basedOn === "number") {
      statLines.push(`${n.basedOn} past days`);
    }
  } else if (n.repeat === "daily" || n.repeat === "weekly") {
    const avg = avgCarsPerDay(n, byId);
    if (avg != null) statLines.push(`around ${fmtAvg(avg)} cars/day`);
  } else if (n.repeat === "result") {
    const feeders = edges
      .filter(([, to]) => to === n.id)
      .map(([from]) => byId.get(from))
      .filter((x): x is DagNode => Boolean(x));
    const means = feeders.map((f) => avgCarsPerDay(f, byId));
    if (means.length > 0 && means.every((m) => m != null)) {
      const daySum = (means as number[]).reduce((s, m) => s + m, 0);
      const quarter = Math.round(daySum * periodDays);
      const dayLabel =
        Math.abs(daySum - Math.round(daySum)) < 0.05
          ? String(Math.round(daySum))
          : fmtAvg(daySum);
      // Match: 64.7 × 60 Qtr days = 3,882
      statLines.push(`${dayLabel} × ${periodDays} Qtr days`);
      statLines.push(`= ${quarter.toLocaleString("en-US")}`);
    }
  }

  return { nameLines, statLines };
}

/** All ancestor ids of a result (including the result itself). */
function pathIds(
  resultId: string,
  edges: [string, string][]
): Set<string> {
  const parents = new Map<string, string[]>();
  for (const [from, to] of edges) {
    const list = parents.get(to) ?? [];
    list.push(from);
    parents.set(to, list);
  }
  const seen = new Set<string>();
  const stack = [resultId];
  while (stack.length > 0) {
    const id = stack.pop()!;
    if (seen.has(id)) continue;
    seen.add(id);
    for (const p of parents.get(id) ?? []) stack.push(p);
  }
  return seen;
}

/**
 * Three rows from probe.dag: once → daily/weekly → result.
 * Patrick staffing uses a fixed left-to-right order so arrows never cross.
 */
function orderRows(probe: CapstoneProbe): DagNode[][] {
  const byId = new Map(probe.dag.nodes.map((n) => [n.id, n]));
  const parentsOf = (childId: string) =>
    probe.dag.edges.filter(([, to]) => to === childId).map(([from]) => from);

  const hasPatrick =
    PATRICK_MIDDLE.every((id) => byId.has(id)) &&
    PATRICK_TOP.every((id) => byId.has(id)) &&
    PATRICK_RESULTS.every((id) => byId.has(id));

  if (hasPatrick) {
    return [
      PATRICK_TOP.map((id) => byId.get(id)!),
      PATRICK_MIDDLE.map((id) => byId.get(id)!),
      PATRICK_RESULTS.map((id) => byId.get(id)!),
    ];
  }

  const results = probe.candidates
    .map((c) =>
      probe.dag.nodes.find((n) => n.repeat === "result" && n.option === c.id)
    )
    .filter((n): n is DagNode => Boolean(n));
  const resultNodes =
    results.length > 0
      ? results
      : probe.dag.nodes.filter((n) => n.repeat === "result");

  const middleIds: string[] = [];
  for (const r of resultNodes) {
    for (const p of parentsOf(r.id)) {
      const n = byId.get(p);
      if (n && rowOf(n) === 1 && !middleIds.includes(p)) middleIds.push(p);
    }
  }
  for (const n of probe.dag.nodes) {
    if (rowOf(n) === 1 && !middleIds.includes(n.id)) middleIds.push(n.id);
  }

  const topIds: string[] = [];
  for (const midId of middleIds) {
    for (const id of parentsOf(midId)) {
      if (byId.get(id)?.repeat === "once" && !topIds.includes(id)) {
        topIds.push(id);
      }
    }
  }
  for (const n of probe.dag.nodes) {
    if (n.repeat === "once" && !topIds.includes(n.id)) topIds.push(n.id);
  }

  return [
    topIds.map((id) => byId.get(id)!).filter(Boolean),
    middleIds.map((id) => byId.get(id)!).filter(Boolean),
    resultNodes,
  ];
}

/**
 * Recipe as a DAG in plain SVG: one box per probe.dag.nodes entry,
 * one arrow per probe.dag.edges pair, three rows, numbered list under.
 */
export function RecipeDag({
  probe,
  answer,
  idSuffix = "",
}: {
  probe: CapstoneProbe;
  answer: CapstoneAnswer;
  /** Use when the DAG is rendered twice on one page so DOM ids stay unique. */
  idSuffix?: string;
}) {
  const containerId = `recipe-dag-result${idSuffix}`;
  const arrowId = `recipe-arrow${idSuffix}`;
  const nodes = probe.dag.nodes;
  const edges = probe.dag.edges;
  const rows = orderRows(probe);
  const byId = new Map(nodes.map((n) => [n.id, n]));
  const periodDays = Number(probe.scenario.params.periodLength) || 60;
  const unit = String(probe.scenario.params.unit ?? "cars");

  const boxW = 188;
  const boxH = 84;
  const gapX = 10;
  const gapY = 24;
  const padX = 20;
  const padTop = 16;
  const padBottom = 20;
  const slotCount = Math.max(rows[0].length, rows[1].length, 1);
  const slotW = boxW + gapX;
  const rowSpan = slotCount * boxW + (slotCount - 1) * gapX;
  const w = padX * 2 + rowSpan;
  const h = padTop + padBottom + 3 * boxH + 2 * gapY;
  const originX = padX;

  const numberOf = new Map<string, number>();
  let nextNum = 1;
  for (const row of rows) {
    for (const n of row) numberOf.set(n.id, nextNum++);
  }

  const recommendedResult =
    nodes.find(
      (n) => n.repeat === "result" && n.option === answer.action
    ) ?? nodes.find((n) => n.repeat === "result");
  const recommendedPath = recommendedResult
    ? pathIds(recommendedResult.id, edges)
    : new Set<string>();

  const pos = new Map<string, Pos>();
  const isPatrickLayout =
    rows[1].length === 4 &&
    rows[1].every((n, i) => n.id === PATRICK_MIDDLE[i]);

  const placeInSlots = (row: DagNode[], ri: number) => {
    const y = padTop + ri * (boxH + gapY);
    row.forEach((n, ni) => {
      let slot = ni;
      if (ri === 0 && rows[1].length > 0) {
        const midIdx = rows[1].findIndex((m) =>
          edges.some(([from, to]) => from === n.id && to === m.id)
        );
        if (midIdx >= 0) slot = midIdx;
      }
      const x = originX + slot * slotW;
      pos.set(n.id, {
        x,
        y,
        w: boxW,
        h: boxH,
        cx: x + boxW / 2,
        cy: y + boxH / 2,
      });
    });
  };

  placeInSlots(rows[0], 0);
  placeInSlots(rows[1], 1);

  const yResult = padTop + 2 * (boxH + gapY);
  if (isPatrickLayout && rows[2].length === 2) {
    rows[2].forEach((r, ri) => {
      const leftSlot = ri * 2;
      const rightSlot = leftSlot + 1;
      const left = originX + leftSlot * slotW;
      const right = originX + rightSlot * slotW + boxW;
      const cx = (left + right) / 2;
      const x = cx - boxW / 2;
      pos.set(r.id, {
        x,
        y: yResult,
        w: boxW,
        h: boxH,
        cx,
        cy: yResult + boxH / 2,
      });
    });
  } else {
    for (const r of rows[2]) {
      const feeders = edges
        .filter(([, to]) => to === r.id)
        .map(([from]) => pos.get(from))
        .filter((p): p is Pos => Boolean(p));
      const cx =
        feeders.length > 0
          ? feeders.reduce((s, p) => s + p.cx, 0) / feeders.length
          : w / 2;
      pos.set(r.id, {
        x: cx - boxW / 2,
        y: yResult,
        w: boxW,
        h: boxH,
        cx,
        cy: yResult + boxH / 2,
      });
    }
  }

  const fillFor = (n: DagNode) => {
    if (n.repeat === "result") return "#fff7ed";
    if (n.repeat === "once") {
      if (typeof n.basedOn === "number" && n.basedOn < THIN_DAYS) {
        return "#fef9c3";
      }
      return "#ffffff";
    }
    return "#eef2ff";
  };
  const strokeFor = (n: DagNode) => {
    if (n.repeat === "result") return "#b91c1c";
    if (n.repeat === "once") {
      if (typeof n.basedOn === "number" && n.basedOn < THIN_DAYS) {
        return "#b45309";
      }
      return "#0f766e";
    }
    return "#3730a3";
  };

  const legend = [...numberOf.entries()]
    .sort((a, b) => a[1] - b[1])
    .map(([id, num]) => {
      const n = byId.get(id)!;
      const avg = avgCarsPerDay(n, byId);
      let stats = "";
      if (n.repeat === "once" && avg != null) {
        stats = `${fmtAvg(avg)} ${unit}/day avg`;
        if (typeof n.basedOn === "number") {
          stats += ` · ${n.basedOn} past days`;
        }
      } else if (
        (n.repeat === "daily" || n.repeat === "weekly") &&
        avg != null
      ) {
        stats = `around ${fmtAvg(avg)} ${unit}/day`;
      } else if (n.repeat === "result") {
        const feeders = edges
          .filter(([, to]) => to === n.id)
          .map(([from]) => byId.get(from))
          .filter((x): x is DagNode => Boolean(x));
        const means = feeders.map((f) => avgCarsPerDay(f, byId));
        if (means.length > 0 && means.every((m) => m != null)) {
          const daySum = (means as number[]).reduce((s, m) => s + m, 0);
          const quarter = Math.round(daySum * periodDays);
          const dayLabel =
            Math.abs(daySum - Math.round(daySum)) < 0.05
              ? String(Math.round(daySum))
              : fmtAvg(daySum);
          stats = `${dayLabel} × ${periodDays} Qtr days = ${quarter.toLocaleString("en-US")} ${unit}`;
        }
      }
      return { num, id, plain: n.plain, basedOn: n.basedOn, n, stats };
    });

  const thinOnPath = legend.filter(
    (item) =>
      recommendedPath.has(item.id) &&
      typeof item.basedOn === "number" &&
      item.basedOn < THIN_DAYS
  );

  const choiceLabel =
    probe.candidates.find((c) => c.id === answer.action)?.label ??
    answer.action;
  const resultNum = recommendedResult
    ? numberOf.get(recommendedResult.id)
    : undefined;
  const pathNums = [...recommendedPath]
    .map((id) => numberOf.get(id)!)
    .filter(Boolean)
    .sort((a, b) => a - b);

  // Sanity: each result must have exactly the edges named in the table.
  const resultArrowCounts = rows[2].map((r) => ({
    id: r.id,
    arrows: edges.filter(([, to]) => to === r.id).length,
  }));

  const chartResult =
    `both options stay readable; green outline marks the full recommended path for ${choiceLabel}` +
    (resultNum != null
      ? ` — from averages down through days into box ${resultNum}`
      : "") +
    ` (${nodes.length} boxes, ${edges.length} arrows` +
    (resultArrowCounts.every((r) => r.arrows === 2)
      ? "; each total has two feeder arrows)"
      : ")");

  return (
    <div
      id={containerId}
      data-capstone={idSuffix ? undefined : "dag"}
      data-nodes={nodes.length}
      className="capstone-dag mt-0 scroll-mt-8 overflow-x-auto rounded-lg border-[5px] border-[#0a0a0a] capstone-chart px-4 pb-4 pt-0 shadow-md"
    >
      <ChartWithLegend
        items={[
          {
            label: "Once (averages)",
            color: "#ecfeff",
            borderColor: "#0f766e",
            mark: "swatch",
          },
          {
            label: "Daily",
            color: "#e0e7ff",
            borderColor: "#3730a3",
            mark: "swatch",
          },
          {
            label: "Quarter total",
            color: "#ffedd5",
            borderColor: "#b91c1c",
            mark: "swatch",
          },
          {
            label: "Recommended path (green)",
            color: CAPSTONE.recommended,
            borderColor: CAPSTONE.recommended,
            mark: "solid",
          },
        ]}
      >
        <svg
          viewBox={`0 10 ${w} ${h - 10}`}
          width="100%"
          role="img"
          aria-label="Recipe DAG: once averages on top, daily cars in the middle, quarter totals at the bottom. Arrows point down. Recommended path highlighted."
        >
          <defs>
            <marker
              id={arrowId}
              viewBox="0 0 10 10"
              refX="10"
              refY="5"
              markerWidth="8"
              markerHeight="8"
              orient="auto"
            >
              <path d="M 0 0 L 10 5 L 0 10 z" fill="#1f2937" />
            </marker>
          </defs>
          <CapstonePlotPanel w={w} h={h} variant="dag" />

          {/* Every edge uses the same slate arrow; recommended path gets a fluorescent outline. */}
          {edges.map(([from, to], i) => {
            const a = pos.get(from);
            const b = pos.get(to);
            if (!a || !b) return null;
            const onPath =
              recommendedPath.has(from) && recommendedPath.has(to);
            const x1 = a.cx;
            const y1 = a.y + a.h;
            const x2 = b.cx;
            const y2 = b.y;
            const my = (y1 + y2) / 2;
            const d = `M ${x1} ${y1} C ${x1} ${my}, ${x2} ${my}, ${x2} ${y2}`;
            return (
              <g key={`${from}->${to}-${i}`}>
                {onPath ? (
                  <path
                    d={d}
                    fill="none"
                    stroke={CAPSTONE.recommended}
                    strokeWidth={8}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                ) : null}
                <path
                  d={d}
                  fill="none"
                  stroke="#1f2937"
                  strokeWidth={2.25}
                  markerEnd={`url(#${arrowId})`}
                />
              </g>
            );
          })}

          {nodes.map((n) => {
            const p = pos.get(n.id);
            if (!p) return null;
            const num = numberOf.get(n.id) ?? 0;
            const { nameLines, statLines } = boxLines(
              n,
              num,
              byId,
              edges,
              periodDays
            );
            const lines = [
              ...nameLines.map((t) => ({ t, isStat: false })),
              ...statLines.map((t) => ({ t, isStat: true })),
            ];
            const onPath = recommendedPath.has(n.id);
            return (
              <g key={n.id}>
                <title>
                  {`${num}. ${n.plain}${
                    onPath ? " — on the recommended path" : ""
                  }`}
                </title>
                {/* Green highlight around recommended-path boxes. */}
                {onPath ? (
                  <rect
                    x={p.x - 5}
                    y={p.y - 5}
                    width={p.w + 10}
                    height={p.h + 10}
                    rx={11}
                    fill="none"
                    stroke={CAPSTONE.recommended}
                    strokeWidth={10}
                  />
                ) : null}
                <rect
                  x={p.x}
                  y={p.y}
                  width={p.w}
                  height={p.h}
                  rx={8}
                  fill={onPath ? "#dcfce7" : fillFor(n)}
                  stroke={strokeFor(n)}
                  strokeWidth={2}
                />
                {lines.map((line, li) => (
                  <text
                    key={li}
                    x={p.cx}
                    y={p.cy + (li - (lines.length - 1) / 2) * 17}
                    textAnchor="middle"
                    dominantBaseline="middle"
                    fontSize={line.isStat ? "14" : "15"}
                    fontWeight={line.isStat ? "700" : "800"}
                    fill={line.isStat ? "#0f766e" : "#000000"}
                    stroke="#ffffff"
                    strokeWidth={3}
                    paintOrder="stroke fill"
                  >
                    {line.t}
                  </text>
                ))}
              </g>
            );
          })}
        </svg>
      </ChartWithLegend>

      <ol className="mt-4 list-none space-y-2 text-base text-[#0f172a]">
        {legend.map((item) => {
          const onPath = recommendedPath.has(item.id);
          return (
            <li
              key={item.num}
              className={
                onPath ? "capstone-dag-selected rounded px-2 py-1" : undefined
              }
            >
              <span className="font-semibold">{item.num}.</span> {item.plain}
            </li>
          );
        })}
      </ol>

      {resultNum != null ? (
        <p className="mt-3 max-w-prose text-base text-[#0f172a]">
          Trace the recommendation: start at box{" "}
          <strong>{resultNum}</strong>, follow the green outline all the way
          up through boxes {pathNums.join(", ")}.
          {thinOnPath.length > 0 ? (
            <>
              {" "}
              On that path,{" "}
              {thinOnPath
                .map(
                  (t) =>
                    `box ${t.num} rests on only ${t.basedOn} past days`
                )
                .join("; ")}
              .
            </>
          ) : (
            <>
              {" "}
              Every average on that path rests on at least {THIN_DAYS} past
              days — none is thin.
            </>
          )}
        </p>
      ) : null}

      <ChartConclusion result={chartResult} embedded />
      <ChartResultBanner probe={probe} answer={answer} />
    </div>
  );
}
