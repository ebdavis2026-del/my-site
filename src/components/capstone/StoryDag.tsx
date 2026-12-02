import {
  ChartConclusion,
  ChartTitle,
  ChartWithLegend,
} from "@/components/capstone/ChartResultBanner";
import { CapstonePlotPanel } from "@/components/capstone/CapstonePlotPanel";
import type { CapstoneAnswer, CapstoneProbe } from "@/lib/capstone-helpers";

/** Bright green = full recommended path; grey = the other branch. */
const PATH_REC = "#00B050";
const PATH_GREY = "#4b5563";
const DAG_FONT = "Helvetica Neue, Helvetica, Arial, sans-serif";

/**
 * Causal story for Patrick's staffing choice.
 * Short names in nodes; full plain sentences listed under.
 * Green outline marks the recommended path; grey shows the other side.
 */
export function StoryDag({
  probe,
  answer,
}: {
  probe: CapstoneProbe;
  answer: CapstoneAnswer;
}) {
  type Kind = "decision" | "chance" | "outcome";
  type Node = {
    id: string;
    num: number;
    short: string;
    plain: string;
    x: number;
    y: number;
    kind: Kind;
    hw: number;
    hh: number;
  };

  // Left → right. Circles sized so labels fit without crowding neighbors.
  const R = 74;
  const quota = probe.limit.atLeast;
  const fmtN = (n: number) => Math.round(n).toLocaleString("en-US");
  const shopOutcome = (shopId: string) => {
    const o = answer.outcomes[shopId];
    const typical = Math.round(o.typical);
    const above = Math.round(o.typical - quota);
    const shortIn100 = Math.round(o.chanceShort * 100);
    const shortByFromLow = Math.round(quota - o.low);
    return { typical, above, shortIn100, shortByFromLow };
  };
  const s1 = shopOutcome("shop-1");
  const s2 = shopOutcome("shop-2");
  const recommendShop1 = answer.action !== "shop-2";
  const chosenOut = recommendShop1 ? s1 : s2;
  const periodDays = Number(probe.scenario.params.periodLength) || 60;
  const avgMean = (id: string) => {
    const n = probe.dag.nodes.find((x) => x.id === id);
    return n?.draw && typeof n.draw.mean === "number" ? n.draw.mean : null;
  };
  const a1With = avgMean("avg-shop-1-with");
  const a2Without = avgMean("avg-shop-2-without");
  const a2With = avgMean("avg-shop-2-with");
  const a1Without = avgMean("avg-shop-1-without");
  const day1 =
    a1With != null && a2Without != null ? a1With + a2Without : null;
  const day2 =
    a2With != null && a1Without != null ? a2With + a1Without : null;
  const q1Rough = day1 != null ? Math.round(day1 * periodDays) : null;
  const q2Rough = day2 != null ? Math.round(day2 * periodDays) : null;
  const fmtAvg = (n: number) =>
    Number.isInteger(n) ? String(n) : n.toFixed(1);
  const nodes: Node[] = [
    {
      id: "choice",
      num: 1,
      short: "Patrick makes an appearance",
      plain: "Patrick works at only one shop each day (exclusive choice).",
      x: 160,
      y: 390,
      kind: "decision",
      hw: 108,
      hh: 40,
    },
    {
      id: "opt1",
      num: 2,
      short: "Patrick at Shop 1",
      plain: "Choosing Shop 1 means Patrick works at Shop 1 that day.",
      x: 370,
      y: 220,
      kind: "chance",
      hw: R,
      hh: R,
    },
    {
      id: "opt2",
      num: 3,
      short: "Patrick at Shop 2",
      plain: "Choosing Shop 2 means Patrick works at Shop 2 that day.",
      x: 370,
      y: 560,
      kind: "chance",
      hw: R,
      hh: R,
    },
    {
      id: "s1with",
      num: 4,
      short: "Shop 1 with Patrick",
      plain: "Shop 1 fixes cars that day with Patrick there.",
      x: 590,
      y: 140,
      kind: "chance",
      hw: R,
      hh: R,
    },
    {
      id: "s2without",
      num: 5,
      short: "Shop 2 without Patrick",
      plain: "Shop 2 still fixes cars that day without Patrick.",
      x: 590,
      y: 320,
      kind: "chance",
      hw: R,
      hh: R,
    },
    {
      id: "s2with",
      num: 6,
      short: "Shop 2 with Patrick",
      plain: "Shop 2 fixes cars that day with Patrick there.",
      x: 590,
      y: 500,
      kind: "chance",
      hw: R,
      hh: R,
    },
    {
      id: "s1without",
      num: 7,
      short: "Shop 1 without Patrick",
      plain: "Shop 1 still fixes cars that day without Patrick.",
      x: 590,
      y: 680,
      kind: "chance",
      hw: R,
      hh: R,
    },
    {
      id: "cars1",
      num: 8,
      short: "Cars fixed: Patrick at Shop 1",
      plain:
        "Shop 1 with Appearance and Shop 2 without Appearance both feed this circle: the day total if Patrick works at Shop 1 (he can only be one place at a time).",
      x: 790,
      y: 230,
      kind: "outcome",
      hw: 74,
      hh: 74,
    },
    {
      id: "cars2",
      num: 9,
      short: "Cars fixed: Patrick at Shop 2",
      plain:
        "Shop 2 with Appearance and Shop 1 without Appearance both feed this circle: the day total if Patrick works at Shop 2 (he can only be one place at a time).",
      x: 790,
      y: 590,
      kind: "outcome",
      hw: 74,
      hh: 74,
    },
    {
      id: "quota1",
      num: 10,
      short: "Quota: Shop 1",
      plain:
        "Quarter quota if Shop 1 has appearance (Patrick works at Shop 1; cars fixed if he works at Shop 1, over the quarter).",
      x: 940,
      y: 230,
      kind: "outcome",
      hw: 74,
      hh: 74,
    },
    {
      id: "quota2",
      num: 11,
      short: "Quota: Shop 2",
      plain:
        "Quarter quota if Shop 2 has appearance (Patrick works at Shop 2; cars fixed if he works at Shop 2, over the quarter).",
      x: 940,
      y: 590,
      kind: "outcome",
      hw: 74,
      hh: 74,
    },
    {
      id: "met",
      num: 12,
      short: "Quota met",
      plain:
        `The quarter quota is the same either way (${fmtN(quota)} ${String(probe.scenario.params.unit ?? "cars fixed")}). ` +
        `On the recommended path, a typical quarter is about ${fmtN(chosenOut.typical)}` +
        (chosenOut.above >= 0
          ? `, about ${fmtN(chosenOut.above)} above quota`
          : "") +
        ` (about ${100 - chosenOut.shortIn100} in 100 runs meet it).`,
      x: 1140,
      y: 220,
      kind: "chance",
      hw: R,
      hh: R,
    },
    {
      id: "notMet",
      num: 13,
      short: "Quota not met",
      plain:
        `The same ${fmtN(quota)} quota applies to both shop choices. ` +
        `When a quarter falls short` +
        (chosenOut.shortByFromLow > 0
          ? `, it can be about ${fmtN(chosenOut.shortByFromLow)} below`
          : "") +
        ` (about ${chosenOut.shortIn100} in 100 runs on the recommended path).`,
      x: 1140,
      y: 600,
      kind: "chance",
      hw: R,
      hh: R,
    },
  ];

  const edges: [string, string][] = [
    ["choice", "opt1"],
    ["choice", "opt2"],
    ["opt1", "s1with"],
    ["opt1", "s2without"],
    ["opt2", "s2with"],
    ["opt2", "s1without"],
    // Exclusive pairing: 4 → 5 and 6 → 7.
    ["s1with", "s2without"],
    ["s2with", "s1without"],
    // Both shops on a path feed the same cars-fixed circle.
    ["s1with", "cars1"],
    ["s2without", "cars1"],
    ["s2with", "cars2"],
    ["s1without", "cars2"],
    // Each shop choice has its own quota node; both share the same met / not-met.
    ["cars1", "quota1"],
    ["cars2", "quota2"],
    ["quota1", "met"],
    ["quota1", "notMet"],
    ["quota2", "met"],
    ["quota2", "notMet"],
  ];

  // Green runs the recommended choice through that shop's quota, then shared met / not-met.
  const recommendedPath = new Set(
    recommendShop1
      ? [
          "choice",
          "opt1",
          "s1with",
          "s2without",
          "cars1",
          "quota1",
          "met",
          "notMet",
        ]
      : [
          "choice",
          "opt2",
          "s2with",
          "s1without",
          "cars2",
          "quota2",
          "met",
          "notMet",
        ]
  );

  const choiceLabel =
    probe.candidates.find((c) => c.id === answer.action)?.label ??
    answer.action;
  const otherLabel =
    probe.candidates.find((c) => c.id !== answer.action)?.label ??
    (choiceLabel === "Shop 1" ? "Shop 2" : "Shop 1");

  const byId = Object.fromEntries(nodes.map((n) => [n.id, n]));
  // Wide/tall enough that the full graph sits inside the framed panel.
  const w = 1280;
  const h = 800;

  const fill = (kind: Kind) =>
    kind === "decision" ? "#fef9c3" : kind === "outcome" ? "#e0e7ff" : "#e0f2fe";
  const stroke = (kind: Kind) =>
    kind === "decision" ? "#a16207" : kind === "outcome" ? "#3730a3" : "#0369a1";

  /** Point on the node rim facing toward (towardX, towardY). */
  function edgePoint(n: Node, towardX: number, towardY: number) {
    const dx = towardX - n.x;
    const dy = towardY - n.y;
    if (n.kind === "decision") {
      const ax = Math.abs(dx) / (n.hw || 1);
      const ay = Math.abs(dy) / (n.hh || 1);
      const t = Math.max(ax, ay) || 1;
      return { x: n.x + dx / t, y: n.y + dy / t };
    }
    const len = Math.hypot(dx, dy) || 1;
    return { x: n.x + (dx / len) * n.hw, y: n.y + (dy / len) * n.hw };
  }

  /** Wrap labels so they stay inside the circle; leading number matches the list. */
  function boxLines(n: Node): string[] {
    // Keep "Shop 1" / "Shop 2" together on one line (non-breaking space).
    const words = n.short.replace(/Shop (\d)/g, "Shop\u00a0$1").split(/ +/);
    const maxChars = n.kind === "decision" ? 16 : 11;
    const lines: string[] = [];
    let cur = "";
    for (const word of words) {
      const next = cur ? `${cur} ${word}` : word;
      if (next.length > maxChars && cur) {
        lines.push(cur);
        cur = word;
      } else {
        cur = next;
      }
    }
    if (cur) lines.push(cur);
    if (!lines.length) lines.push(n.short);
    // The list number is drawn as a small badge on the node, not in the label.
    return lines;
  }

  function labelFontSize(n: Node, _lines: string[]): number {
    // Page-sized: larger words so labels stay readable at 8.5" width.
    if (n.kind !== "decision") return 23;
    return 25;
  }

  const pathNums = nodes
    .filter((n) => recommendedPath.has(n.id))
    .map((n) => n.num)
    .sort((a, b) => a - b);

  const chartResult = `numbered story for the exclusive choice; green path = full ${choiceLabel} recommendation from start through quota and met / not met; grey = the other branch (boxes ${pathNums.join(", ")})`;

  return (
    <div
      id="causal-story-dag"
      className="capstone-dag mt-3 scroll-mt-8 overflow-x-auto rounded-lg capstone-chart p-4 shadow-md"
    >
      <ChartTitle>
        Causal story — Patrick works at one shop but not the other. Dag shows
        how this affects car repairs and the shared quota that is met or not
        met.
      </ChartTitle>
      <ChartWithLegend
        legendPlacement="right"
        items={[
          {
            label: "Daily choice",
            color: "#fef9c3",
            borderColor: "#a16207",
            mark: "swatch",
          },
          {
            label: "Chance / total",
            color: "#e0f2fe",
            borderColor: "#0369a1",
            mark: "swatch",
          },
          {
            label: "Choice total / Quota if Shop has appearance",
            color: "#e0e7ff",
            borderColor: "#3730a3",
            mark: "swatch",
          },
          {
            label: "Recommended path (green)",
            color: PATH_REC,
            borderColor: PATH_REC,
            mark: "solid",
          },
          {
            label: "Other branch (grey)",
            color: PATH_GREY,
            borderColor: PATH_GREY,
            mark: "solid",
          },
          {
            label: "Exclusive fork (dashed)",
            color: PATH_GREY,
            borderColor: PATH_GREY,
            mark: "dashed",
          },
        ]}
      >
        <div className="w-full">
        <svg
          viewBox={`0 0 ${w} ${h}`}
          width="100%"
          height="auto"
          style={{ display: "block", maxWidth: "100%" }}
          role="img"
          aria-label={`Patrick can only be one place at a time. Each shop choice has its own cars-fixed total and quota. From each quota, the story can end Met or Not met for that shop choice (limit ${probe.limit.atLeast.toLocaleString("en-US")}). Recommended path outlined in green from the start choice through that shop's quota and met / not-met endings.`}
        >
          <CapstonePlotPanel w={w} h={h} variant="dag" />

          {edges.map(([from, to]) => {
            const a = byId[from];
            const b = byId[to];
            // Leave source; tip sits on the joining node's rim.
            const p1 = edgePoint(a, b.x, b.y);
            const tip = edgePoint(b, a.x, a.y);
            const onPath =
              recommendedPath.has(from) && recommendedPath.has(to);
            // Exclusive forks (quota → shared 12/13): always grey dashed.
            const isExclusiveBranch =
              (from === "choice" && (to === "opt1" || to === "opt2")) ||
              (from === "s1with" && to === "s2without") ||
              (from === "s2with" && to === "s1without") ||
              ((from === "quota1" || from === "quota2") &&
                (to === "met" || to === "notMet"));
            const dx = tip.x - p1.x;
            const dy = tip.y - p1.y;
            const len = Math.hypot(dx, dy) || 1;
            const ux = dx / len;
            const uy = dy / len;
            const head = 16;
            const half = 8;
            // Tip on the circle being joined; head points into that node.
            const tipX = tip.x;
            const tipY = tip.y;
            const baseX = tipX - ux * head;
            const baseY = tipY - uy * head;
            const leftX = baseX - uy * half;
            const leftY = baseY + ux * half;
            const rightX = baseX + uy * half;
            const rightY = baseY - ux * half;
            const edgeColor = isExclusiveBranch
              ? PATH_GREY
              : onPath
                ? PATH_REC
                : PATH_GREY;
            return (
              <g key={`${from}-${to}`}>
                <line
                  x1={p1.x}
                  y1={p1.y}
                  x2={baseX}
                  y2={baseY}
                  stroke={edgeColor}
                  strokeWidth={
                    isExclusiveBranch ? 3.25 : onPath ? 5 : 3.25
                  }
                  strokeLinecap="round"
                  strokeDasharray={isExclusiveBranch ? "7 5" : undefined}
                />
                <polygon
                  points={`${tipX},${tipY} ${leftX},${leftY} ${rightX},${rightY}`}
                  fill={edgeColor}
                />
              </g>
            );
          })}

          {/* Two-way exclusive arrow in the gap between Quota met ↔ Quota not met. */}
          {(() => {
            const a = byId.met;
            const b = byId.notMet;
            const pA = edgePoint(a, b.x, b.y);
            const pB = edgePoint(b, a.x, a.y);
            const dx = pB.x - pA.x;
            const dy = pB.y - pA.y;
            const len = Math.hypot(dx, dy) || 1;
            const ux = dx / len;
            const uy = dy / len;
            const gap = 10;
            const x1 = pA.x + ux * gap;
            const y1 = pA.y + uy * gap;
            const x2 = pB.x - ux * gap;
            const y2 = pB.y - uy * gap;
            const head = 12;
            const half = 6;
            const color = PATH_GREY;
            return (
              <g key="both-ways-met-notMet">
                <line
                  x1={x1 + ux * head}
                  y1={y1 + uy * head}
                  x2={x2 - ux * head}
                  y2={y2 - uy * head}
                  stroke={color}
                  strokeWidth={3}
                  strokeLinecap="round"
                  strokeDasharray="7 5"
                />
                <polygon
                  points={`${x1},${y1} ${x1 + ux * head - uy * half},${y1 + uy * head + ux * half} ${x1 + ux * head + uy * half},${y1 + uy * head - ux * half}`}
                  fill={color}
                />
                <polygon
                  points={`${x2},${y2} ${x2 - ux * head - uy * half},${y2 - uy * head + ux * half} ${x2 - ux * head + uy * half},${y2 - uy * head - ux * half}`}
                  fill={color}
                />
              </g>
            );
          })()}

          {nodes.map((n) => {
            const lines = boxLines(n);
            const onPath = recommendedPath.has(n.id);
            return (
              <g key={n.id}>
                <title>
                  {`${n.num}. ${n.plain}${
                    onPath ? " — on the recommended path" : ""
                  }`}
                </title>
                {onPath ? (
                  n.kind === "decision" ? (
                    <rect
                      x={n.x - n.hw - 3}
                      y={n.y - n.hh - 3}
                      width={n.hw * 2 + 6}
                      height={n.hh * 2 + 6}
                      rx={6}
                      fill="none"
                      stroke={PATH_REC}
                      strokeWidth={5}
                    />
                  ) : (
                    <circle
                      cx={n.x}
                      cy={n.y}
                      r={n.hw + 3}
                      fill="none"
                      stroke={PATH_REC}
                      strokeWidth={5}
                    />
                  )
                ) : null}
                {n.kind === "decision" ? (
                  <rect
                    x={n.x - n.hw}
                    y={n.y - n.hh}
                    width={n.hw * 2}
                    height={n.hh * 2}
                    rx={4}
                    fill={fill(n.kind)}
                    stroke={stroke(n.kind)}
                    strokeWidth={2.5}
                  />
                ) : (
                  <circle
                    cx={n.x}
                    cy={n.y}
                    r={n.hw}
                    fill={fill(n.kind)}
                    stroke={stroke(n.kind)}
                    strokeWidth={n.kind === "outcome" ? 3 : 2}
                  />
                )}
                {lines.map((line, i) => {
                  const fs = labelFontSize(n, lines);
                  const gap = fs + 4;
                  return (
                    <text
                      key={i}
                      x={n.x}
                      y={n.y + (i - (lines.length - 1) / 2) * gap}
                      textAnchor="middle"
                      dominantBaseline="central"
                      fontSize={fs}
                      fontWeight="600"
                      fontFamily={DAG_FONT}
                      fill="#0f172a"
                    >
                      {line}
                    </text>
                  );
                })}
                {(() => {
                  const bx =
                    n.kind === "decision" ? n.x - n.hw : n.x - n.hw * 0.707;
                  const by =
                    n.kind === "decision" ? n.y - n.hh : n.y - n.hw * 0.707;
                  return (
                    <g>
                      <circle
                        cx={bx}
                        cy={by}
                        r={17}
                        fill={onPath ? PATH_REC : stroke(n.kind)}
                        stroke="#ffffff"
                        strokeWidth={2.5}
                      />
                      <text
                        x={bx}
                        y={by}
                        textAnchor="middle"
                        dominantBaseline="central"
                        fontSize={n.num >= 10 ? 15 : 17}
                        fontWeight="700"
                        fontFamily={DAG_FONT}
                        fill="#ffffff"
                      >
                        {n.num}
                      </text>
                    </g>
                  );
                })()}
              </g>
            );
          })}
        </svg>
        </div>
      </ChartWithLegend>

      <ol className="mt-4 list-decimal space-y-1 pl-6 text-base text-[#0f172a]">
        {nodes.map((n) => {
          return (
            <li key={n.id}>{n.plain}</li>
          );
        })}
      </ol>

      <p className="mt-3 max-w-prose text-base text-[#0f172a]">
        Boxes 10 and 11 are each shop choice&apos;s path to the same quota.
        Boxes 12 and 13 are shared: Quota met and Quota not met (the limit is
        the same either way). Only one choice-path can be the real quarter. The
        conclusion is not &quot;Shop 1 alone vs Shop 2 alone.&quot; It is which
        exclusive Scenario is safer against the {fmtN(quota)} floor across the
        simulated runs because Patrick can only be at one shop at a time and
        the other shop is dependent on whether he is present or not. From the
        analysis, the <strong>{choiceLabel} choice</strong> is safer than the{" "}
        <strong>{otherLabel} choice</strong>.
      </p>
    </div>
  );
}
