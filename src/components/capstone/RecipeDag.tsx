import type { CapstoneAnswer, CapstoneProbe, DagNode } from "@/lib/capstone-helpers";
import {
  ChartResultBanner,
  ChartResultHeader,
  ChartWithLegend,
} from "@/components/capstone/ChartResultBanner";

type Pos = { x: number; y: number; w: number; h: number; cx: number; cy: number };

/**
 * Short names shown inside each box (SVG text does not wrap).
 * Edit these plain words — not ids, formulas, or numbers from the draw field.
 * Full plain sentences are listed under the drawing with matching numbers.
 */
const SHORT_NAME: Record<string, string> = {
  "avg-shop-1-with": "Shop 1's average, with Patrick",
  "avg-shop-2-without": "Shop 2's average, without him",
  "avg-shop-1-without": "Shop 1's average, without him",
  "avg-shop-2-with": "Shop 2's average, with Patrick",
  "cars-shop-1-with": "Shop 1's day, with Patrick",
  "cars-shop-2-without": "Shop 2's day, without him",
  "cars-shop-1-without": "Shop 1's day, without him",
  "cars-shop-2-with": "Shop 2's day, with Patrick",
  "total-shop-1": "Total if he works at Shop 1",
  "total-shop-2": "Total if he works at Shop 2",
};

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

function boxLines(num: number, n: DagNode): string[] {
  const name = shortName(n);
  const head = `${num}. ${name}`;
  const lines: string[] = [];
  if (head.length <= 22) {
    lines.push(head);
  } else {
    const parts = name.split(", ");
    if (parts.length === 2) {
      lines.push(`${num}. ${parts[0]},`, parts[1]);
    } else {
      const words = head.split(" ");
      const mid = Math.ceil(words.length / 2);
      lines.push(words.slice(0, mid).join(" "), words.slice(mid).join(" "));
    }
  }
  if (typeof n.basedOn === "number") {
    const thin = n.basedOn < THIN_DAYS;
    lines.push(thin ? `${n.basedOn} days — thin` : `${n.basedOn} past days`);
  }
  return lines;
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
}: {
  probe: CapstoneProbe;
  answer: CapstoneAnswer;
}) {
  const nodes = probe.dag.nodes;
  const edges = probe.dag.edges;
  const rows = orderRows(probe);

  const boxW = 148;
  const boxH = 56;
  const gapX = 14;
  const gapY = 58;
  const padX = 24;
  const padTop = 20;
  const padBottom = 36;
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
    if (n.repeat === "result") return "#ffedd5";
    if (n.repeat === "once") {
      if (typeof n.basedOn === "number" && n.basedOn < THIN_DAYS) {
        return "#fef3c7";
      }
      return "#ecfeff";
    }
    return "#e0e7ff";
  };
  const strokeFor = (n: DagNode) => {
    if (n.repeat === "result") return "#c2410c";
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
      const n = nodes.find((x) => x.id === id)!;
      return { num, id, plain: n.plain, basedOn: n.basedOn, n };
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

  return (
    <div
      id="recipe-dag-result"
      data-capstone="dag"
      data-nodes={nodes.length}
      className="mt-3 scroll-mt-8 overflow-x-auto rounded-lg capstone-chart p-4 shadow-md"
    >
      <ChartResultHeader
        result={
          `both options stay readable; fluorescent green outline marks the full recommended path for ${choiceLabel}` +
          (resultNum != null
            ? ` — from averages down through days into box ${resultNum}`
            : "") +
          ` (${nodes.length} boxes, ${edges.length} arrows` +
          (resultArrowCounts.every((r) => r.arrows === 2)
            ? "; each total has two feeder arrows)"
            : ")")
        }
        embedded
      />
      <ChartWithLegend
        items={[
          {
            label: "Once (averages)",
            color: "#ecfeff",
            borderColor: "#0f766e",
            mark: "swatch",
          },
          {
            label: "Thin evidence",
            color: "#fef3c7",
            borderColor: "#b45309",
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
            borderColor: "#c2410c",
            mark: "swatch",
          },
          {
            label: "Recommended path outline",
            color: "#475569",
            borderColor: "#39ff14",
            mark: "solid",
          },
        ]}
      >
        <svg
          viewBox={`0 0 ${w} ${h}`}
          width="100%"
          role="img"
          aria-label="Recipe DAG: once averages on top, daily cars in the middle, quarter totals at the bottom. Arrows point down. Recommended path highlighted."
        >
          <defs>
            <marker
              id="recipe-arrow"
              viewBox="0 0 10 10"
              refX="10"
              refY="5"
              markerWidth="8"
              markerHeight="8"
              orient="auto"
            >
              <path d="M 0 0 L 10 5 L 0 10 z" fill="#475569" />
            </marker>
          </defs>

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
                    stroke="#39ff14"
                    strokeWidth={8}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                ) : null}
                <path
                  d={d}
                  fill="none"
                  stroke="#475569"
                  strokeWidth={2}
                  markerEnd="url(#recipe-arrow)"
                />
              </g>
            );
          })}

          {nodes.map((n) => {
            const p = pos.get(n.id);
            if (!p) return null;
            const num = numberOf.get(n.id) ?? 0;
            const lines = boxLines(num, n);
            const onPath = recommendedPath.has(n.id);
            const isRecResult = n.id === recommendedResult?.id;
            const thin =
              typeof n.basedOn === "number" && n.basedOn < THIN_DAYS;
            return (
              <g key={n.id}>
                <title>
                  {`${num}. ${n.plain}${
                    onPath ? " — on the recommended path" : ""
                  }`}
                </title>
                {/* Fluorescent green outline around recommended-path boxes. */}
                {onPath ? (
                  <rect
                    x={p.x - 5}
                    y={p.y - 5}
                    width={p.w + 10}
                    height={p.h + 10}
                    rx={11}
                    fill="none"
                    stroke="#39ff14"
                    strokeWidth={5}
                  />
                ) : null}
                <rect
                  x={p.x}
                  y={p.y}
                  width={p.w}
                  height={p.h}
                  rx={8}
                  fill={fillFor(n)}
                  stroke={strokeFor(n)}
                  strokeWidth={2}
                />
                {isRecResult ? (
                  <text
                    x={p.x + p.w - 6}
                    y={p.y + 12}
                    textAnchor="end"
                    fontSize="9"
                    fontWeight="800"
                    fill="#15803d"
                  >
                    REC
                  </text>
                ) : null}
                {lines.map((line, li) => (
                  <text
                    key={li}
                    x={p.cx}
                    y={p.cy + (li - (lines.length - 1) / 2) * 12}
                    textAnchor="middle"
                    dominantBaseline="middle"
                    fontSize={line.includes("days") ? "10" : "11"}
                    fontWeight={thin && line.includes("days") ? "700" : "600"}
                    fill={
                      thin && line.includes("days") ? "#b45309" : "#0f172a"
                    }
                  >
                    {line}
                  </text>
                ))}
              </g>
            );
          })}
        </svg>
      </ChartWithLegend>

      <ol className="mt-4 list-none space-y-2 text-sm text-[#0f172a]">
        {legend.map((item) => {
          const onPath = recommendedPath.has(item.id);
          const thin =
            typeof item.basedOn === "number" && item.basedOn < THIN_DAYS;
          return (
            <li
              key={item.num}
              className={
                onPath
                  ? "rounded px-2 py-1"
                  : undefined
              }
              style={
                onPath
                  ? {
                      boxShadow: "0 0 0 3px #39ff14",
                      background: "rgba(57, 255, 20, 0.08)",
                    }
                  : undefined
              }
            >
              <span className="font-semibold">{item.num}.</span> {item.plain}
              {thin ? (
                <span className="ml-1 font-semibold text-[#b45309]">
                  (thin evidence — only {item.basedOn} past days)
                </span>
              ) : null}
            </li>
          );
        })}
      </ol>

      {resultNum != null ? (
        <p className="mt-3 max-w-prose text-sm text-[#0f172a]">
          Trace the recommendation: start at box{" "}
          <strong>
            {resultNum} ({choiceLabel} total)
          </strong>
          , follow the fluorescent green outline all the way up through boxes{" "}
          {pathNums.join(", ")} (days → averages).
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

      <ChartResultBanner probe={probe} answer={answer} />
    </div>
  );
}
