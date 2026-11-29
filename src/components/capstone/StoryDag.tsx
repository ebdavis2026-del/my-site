import {
  ChartResultHeader,
  ChartWithLegend,
} from "@/components/capstone/ChartResultBanner";
import { CapstonePlotPanel } from "@/components/capstone/CapstonePlotPanel";
import type { CapstoneAnswer, CapstoneProbe } from "@/lib/capstone-helpers";

import { CAPSTONE } from "@/lib/capstone-colors";

/** Blue = recommended path; grey = the other branch. */
const PATH_BLUE = CAPSTONE.shop2;
const PATH_GREY = "#94a3b8";

/**
 * Causal story for Patrick's staffing choice.
 * Short names in nodes; full plain sentences listed under.
 * Blue outline marks the recommended path; grey shows the other side.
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

  // Top → bottom so the story reads down the page (not sideways).
  const nodes: Node[] = [
    {
      id: "choice",
      num: 1,
      short: "Executive makes an appearance",
      plain: "Patrick works at only one shop each day (exclusive choice).",
      x: 380,
      y: 50,
      kind: "decision",
      hw: 110,
      hh: 40,
    },
    {
      id: "opt1",
      num: 2,
      short: "Owner works at Shop 1",
      plain: "Choosing Shop 1 means Patrick works at Shop 1 that day.",
      x: 200,
      y: 210,
      kind: "chance",
      hw: 78,
      hh: 60,
    },
    {
      id: "opt2",
      num: 3,
      short: "Owner works at Shop 2",
      plain: "Choosing Shop 2 means Patrick works at Shop 2 that day.",
      x: 560,
      y: 210,
      kind: "chance",
      hw: 78,
      hh: 60,
    },
    {
      id: "s1with",
      num: 4,
      short: "Shop 1 with Appearance",
      plain: "Shop 1 fixes cars that day with Patrick there.",
      x: 95,
      y: 400,
      kind: "chance",
      hw: 78,
      hh: 60,
    },
    {
      id: "s2without",
      num: 5,
      short: "Shop 2 without Appearance",
      plain: "Shop 2 still fixes cars that day without Patrick.",
      x: 275,
      y: 400,
      kind: "chance",
      hw: 78,
      hh: 60,
    },
    {
      id: "s2with",
      num: 6,
      short: "Shop 2 with Appearance",
      plain: "Shop 2 fixes cars that day with Patrick there.",
      x: 485,
      y: 400,
      kind: "chance",
      hw: 78,
      hh: 60,
    },
    {
      id: "s1without",
      num: 7,
      short: "Shop 1 without Appearance",
      plain: "Shop 1 still fixes cars that day without Patrick.",
      x: 665,
      y: 400,
      kind: "chance",
      hw: 78,
      hh: 60,
    },
    {
      id: "cars",
      num: 8,
      short: "Cars Repaired/Fixed",
      plain: "Cars fixed that day from both shops add together.",
      x: 380,
      y: 590,
      kind: "chance",
      hw: 78,
      hh: 60,
    },
    {
      id: "quotaMet",
      num: 9,
      short: "Quota Met",
      plain: "The quarter total reaches at least 3,660 cars fixed.",
      x: 240,
      y: 780,
      kind: "outcome",
      hw: 72,
      hh: 60,
    },
    {
      id: "quotaNotMet",
      num: 10,
      short: "Quota Not Met",
      plain: "The quarter total falls short of 3,660 cars fixed.",
      x: 520,
      y: 780,
      kind: "outcome",
      hw: 72,
      hh: 60,
    },
  ];

  const edges: [string, string][] = [
    ["choice", "opt1"],
    ["choice", "opt2"],
    ["opt1", "s1with"],
    ["opt1", "s2without"],
    ["opt2", "s2with"],
    ["opt2", "s1without"],
    ["s1with", "cars"],
    ["s2without", "cars"],
    ["s2with", "cars"],
    ["s1without", "cars"],
    ["cars", "quotaMet"],
    ["cars", "quotaNotMet"],
  ];

  const recommendShop1 = answer.action !== "shop-2";
  const recommendedPath = new Set(
    recommendShop1
      ? ["choice", "opt1", "s1with", "s2without", "cars", "quotaMet"]
      : ["choice", "opt2", "s2with", "s1without", "cars", "quotaMet"]
  );

  const choiceLabel =
    probe.candidates.find((c) => c.id === answer.action)?.label ??
    answer.action;

  const byId = Object.fromEntries(nodes.map((n) => [n.id, n]));
  const w = 760;
  const h = 880;

  const fill = (kind: Kind) =>
    kind === "decision" ? "#fffbeb" : kind === "outcome" ? "#ffffff" : "#f0f9ff";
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

  /** Wrap labels so they stay inside the circle. */
  function boxLines(n: Node): string[] {
    const words = n.short.split(/\s+/);
    const maxChars = n.kind === "decision" ? 18 : 11;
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
    return lines.length ? lines : [n.short];
  }

  function labelFontSize(n: Node, lines: string[]): number {
    if (n.kind === "decision") return 13;
    if (lines.length >= 3) return 11;
    if (lines.some((l) => l.length > 12)) return 12;
    return 13;
  }

  const pathNums = nodes
    .filter((n) => recommendedPath.has(n.id))
    .map((n) => n.num)
    .sort((a, b) => a - b);

  return (
    <div
      id="causal-story-dag"
      className="capstone-dag mt-3 scroll-mt-8 overflow-x-auto rounded-lg capstone-chart p-4 shadow-md"
    >
      <ChartResultHeader
        result={
          `numbered story for the exclusive choice; blue path = ${choiceLabel} recommendation; grey = the other branch (boxes ${pathNums.join(", ")})`
        }
        embedded
      />
      <ChartWithLegend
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
            label: "Quota Met / Not Met",
            color: "#e0e7ff",
            borderColor: "#3730a3",
            mark: "swatch",
          },
          {
            label: "Recommended path (blue)",
            color: PATH_BLUE,
            borderColor: PATH_BLUE,
            mark: "solid",
          },
          {
            label: "Other branch (grey)",
            color: PATH_GREY,
            borderColor: PATH_GREY,
            mark: "solid",
          },
        ]}
      >
        <svg
          viewBox={`0 0 ${w} ${h}`}
          width="100%"
          role="img"
          aria-label="Patrick works at one shop per day. Choosing Shop 1 means Shop 1 with Patrick and Shop 2 without him. Choosing Shop 2 means Shop 2 with Patrick and Shop 1 without him. Both shops' cars that day add to the quarter total, which must reach at least 3,660 cars. Recommended path outlined in blue."
        >
          <CapstonePlotPanel w={w} h={h} variant="dag" />

          <text
            x={380}
            y={18}
            textAnchor="middle"
            fontSize="13"
            fontWeight="700"
            fill="#b91c1c"
          >
            exclusive ↓
          </text>

          {edges.map(([from, to]) => {
            const a = byId[from];
            const b = byId[to];
            // Leave source; tip sits on the joining node's rim.
            const p1 = edgePoint(a, b.x, b.y);
            const tip = edgePoint(b, a.x, a.y);
            const onPath =
              recommendedPath.has(from) && recommendedPath.has(to);
            const isExclusiveBranch =
              from === "choice" && (to === "opt1" || to === "opt2");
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
            // Blue = recommended side; grey = the other side (both always drawn).
            const edgeColor = onPath ? PATH_BLUE : PATH_GREY;
            return (
              <g key={`${from}-${to}`}>
                <line
                  x1={p1.x}
                  y1={p1.y}
                  x2={baseX}
                  y2={baseY}
                  stroke={edgeColor}
                  strokeWidth={onPath ? 4 : 3.25}
                  strokeLinecap="butt"
                  strokeDasharray={isExclusiveBranch ? "7 5" : undefined}
                />
                <polygon
                  points={`${tipX},${tipY} ${leftX},${leftY} ${rightX},${rightY}`}
                  fill={edgeColor}
                />
              </g>
            );
          })}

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
                      x={n.x - n.hw - 4}
                      y={n.y - n.hh - 4}
                      width={n.hw * 2 + 8}
                      height={n.hh * 2 + 8}
                      rx={6}
                      fill="none"
                      stroke={PATH_BLUE}
                      strokeWidth={5}
                    />
                  ) : (
                    <circle
                      cx={n.x}
                      cy={n.y}
                      r={n.hw + 4}
                      fill="none"
                      stroke={PATH_BLUE}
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
                  const gap = fs + 2;
                  return (
                    <text
                      key={i}
                      x={n.x}
                      y={n.y + (i - (lines.length - 1) / 2) * gap}
                      textAnchor="middle"
                      dominantBaseline="middle"
                      fontSize={fs}
                      fontWeight="800"
                      fill="#000000"
                      stroke="#ffffff"
                      strokeWidth={3}
                      paintOrder="stroke fill"
                    >
                      {line}
                    </text>
                  );
                })}
              </g>
            );
          })}
        </svg>
      </ChartWithLegend>

      <ol className="mt-4 list-none space-y-2 text-base text-[#0f172a]">
        {nodes.map((n) => {
          const onPath = recommendedPath.has(n.id);
          return (
            <li
              key={n.id}
              className={
                onPath ? "capstone-dag-selected rounded px-2 py-1" : undefined
              }
            >
              <span className="font-semibold">{n.num}.</span> {n.plain}
            </li>
          );
        })}
      </ol>

      <p className="mt-3 max-w-prose text-base text-[#0f172a]">
        Trace the recommendation: follow the blue path from
        box <strong>1</strong> through the {choiceLabel} branch (boxes{" "}
        {pathNums.join(", ")}) all the way to Quota Met. The grey path is the
        other shop.
      </p>
    </div>
  );
}
