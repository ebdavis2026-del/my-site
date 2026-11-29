import {
  ChartResultHeader,
  ChartWithLegend,
} from "@/components/capstone/ChartResultBanner";
import { CapstonePlotPanel } from "@/components/capstone/CapstonePlotPanel";
import type { CapstoneAnswer, CapstoneProbe } from "@/lib/capstone-helpers";

import { CAPSTONE } from "@/lib/capstone-colors";

/** Pink outline — recommended path on the DAG diagram. */
const FLUO = CAPSTONE.pathPink;
const ARROW = "#475569";

/**
 * Causal story for Patrick's staffing choice.
 * Numbered short names in nodes; full plain sentences listed under.
 * Blue outline marks the recommended path (same idea as the recipe DAG).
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
      short: "One shop / day",
      plain: "Patrick works at only one shop each day (exclusive choice).",
      x: 360,
      y: 56,
      kind: "decision",
      hw: 88,
      hh: 42,
    },
    {
      id: "opt1",
      num: 2,
      short: "Choose Shop 1",
      plain: "Choosing Shop 1 means Patrick works at Shop 1 that day.",
      x: 200,
      y: 170,
      kind: "chance",
      hw: 58,
      hh: 46,
    },
    {
      id: "opt2",
      num: 3,
      short: "Choose Shop 2",
      plain: "Choosing Shop 2 means Patrick works at Shop 2 that day.",
      x: 520,
      y: 170,
      kind: "chance",
      hw: 58,
      hh: 46,
    },
    {
      id: "s1with",
      num: 4,
      short: "Shop 1 with him",
      plain: "Shop 1 fixes cars that day with Patrick there.",
      x: 110,
      y: 310,
      kind: "chance",
      hw: 58,
      hh: 46,
    },
    {
      id: "s2without",
      num: 5,
      short: "Shop 2 without",
      plain: "Shop 2 still fixes cars that day without Patrick.",
      x: 280,
      y: 310,
      kind: "chance",
      hw: 58,
      hh: 46,
    },
    {
      id: "s2with",
      num: 6,
      short: "Shop 2 with him",
      plain: "Shop 2 fixes cars that day with Patrick there.",
      x: 440,
      y: 310,
      kind: "chance",
      hw: 58,
      hh: 46,
    },
    {
      id: "s1without",
      num: 7,
      short: "Shop 1 without",
      plain: "Shop 1 still fixes cars that day without Patrick.",
      x: 610,
      y: 310,
      kind: "chance",
      hw: 58,
      hh: 46,
    },
    {
      id: "cars",
      num: 8,
      short: "Cars that day",
      plain: "Cars fixed that day from both shops add together.",
      x: 360,
      y: 450,
      kind: "chance",
      hw: 60,
      hh: 46,
    },
    {
      id: "quarter",
      num: 9,
      short: "Quarter total",
      plain: "Daily totals add up over the 60-day quarter.",
      x: 360,
      y: 580,
      kind: "chance",
      hw: 58,
      hh: 46,
    },
    {
      id: "quota",
      num: 10,
      short: "≥ 3,660?",
      plain: "Does the quarter total reach at least 3,660 cars fixed?",
      x: 360,
      y: 710,
      kind: "outcome",
      hw: 56,
      hh: 46,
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
    ["cars", "quarter"],
    ["quarter", "quota"],
  ];

  const recommendShop1 = answer.action !== "shop-2";
  const recommendedPath = new Set(
    recommendShop1
      ? ["choice", "opt1", "s1with", "s2without", "cars", "quarter", "quota"]
      : ["choice", "opt2", "s2with", "s1without", "cars", "quarter", "quota"]
  );

  const choiceLabel =
    probe.candidates.find((c) => c.id === answer.action)?.label ??
    answer.action;

  const byId = Object.fromEntries(nodes.map((n) => [n.id, n]));
  const w = 720;
  const h = 790;

  const fill = (kind: Kind) =>
    kind === "decision" ? "#fffbeb" : kind === "outcome" ? "#ffffff" : "#f0f9ff";
  const stroke = (kind: Kind) =>
    kind === "decision" ? "#a16207" : kind === "outcome" ? "#3730a3" : "#0369a1";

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

  function boxLines(n: Node): string[] {
    const head = n.short;
    if (head.length <= 14) return [head];
    const words = head.split(" ");
    const mid = Math.ceil(words.length / 2);
    return [words.slice(0, mid).join(" "), words.slice(mid).join(" ")];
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
          `numbered story for the exclusive choice; blue outline marks the recommended path for ${choiceLabel} (boxes ${pathNums.join(", ")})`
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
            label: "≥ 3,660?",
            color: "#e0e7ff",
            borderColor: "#3730a3",
            mark: "swatch",
          },
          {
            label: "Recommended path outline",
            color: ARROW,
            borderColor: FLUO,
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
          <defs>
            <marker
              id="story-dag-arrow"
              viewBox="0 0 10 10"
              refX="9"
              refY="5"
              markerWidth="7"
              markerHeight="7"
              orient="auto"
            >
              <path d="M 0 0 L 10 5 L 0 10 z" fill={ARROW} />
            </marker>
          </defs>
          <CapstonePlotPanel w={w} h={h} variant="dag" />

          <text
            x={360}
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
            const p1 = edgePoint(a, b.x, b.y);
            const p2 = edgePoint(b, a.x, a.y);
            const onPath =
              recommendedPath.has(from) && recommendedPath.has(to);
            const isExclusiveBranch =
              from === "choice" && (to === "opt1" || to === "opt2");
            return (
              <g key={`${from}-${to}`}>
                {onPath ? (
                  <line
                    x1={p1.x}
                    y1={p1.y}
                    x2={p2.x}
                    y2={p2.y}
                    stroke={FLUO}
                    strokeWidth={5}
                    strokeLinecap="round"
                    strokeDasharray={isExclusiveBranch ? "7 5" : undefined}
                  />
                ) : null}
                <line
                  x1={p1.x}
                  y1={p1.y}
                  x2={p2.x}
                  y2={p2.y}
                  stroke={ARROW}
                  strokeWidth={2.5}
                  strokeDasharray={isExclusiveBranch ? "7 5" : undefined}
                  markerEnd="url(#story-dag-arrow)"
                />
              </g>
            );
          })}

          {nodes.map((n) => {
            const lines = boxLines(n);
            const onPath = recommendedPath.has(n.id);
            const isRecEnd = n.id === "quota" && onPath;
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
                      stroke={FLUO}
                      strokeWidth={5}
                    />
                  ) : (
                    <circle
                      cx={n.x}
                      cy={n.y}
                      r={n.hw + 4}
                      fill="none"
                      stroke={FLUO}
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
                {isRecEnd ? (
                  <text
                    x={n.x}
                    y={n.y - n.hw - 12}
                    textAnchor="middle"
                    fontSize="12"
                    fontWeight="800"
                    fill="#b91c1c"
                  >
                    REC
                  </text>
                ) : null}
                {lines.map((line, i) => (
                  <text
                    key={i}
                    x={n.x}
                    y={n.y + (i - (lines.length - 1) / 2) * 16}
                    textAnchor="middle"
                    dominantBaseline="middle"
                    fontSize="15"
                    fontWeight="800"
                    fill="#000000"
                    stroke="#ffffff"
                    strokeWidth={3}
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
        Trace the recommendation: follow the blue outline from
        box <strong>1</strong> through the {choiceLabel} branch (boxes{" "}
        {pathNums.join(", ")}) all the way to the 3,660 check.
      </p>
    </div>
  );
}
