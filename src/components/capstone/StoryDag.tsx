/**
 * Influence-diagram style:
 *   square  = decision (one shop per day — exclusive)
 *   circle  = chance / process
 *
 * Owner Makes Appearance → Repair Shop 1 → Cars Repaired Daily At Shop 1 ─┐
 * Owner Makes Appearance → Repair Shop 2 → Cars Repaired Daily At Shop 2 ─┤
 *                                                                      └→ Quota Met → Quarterly Project Met → Revenue Goals Met
 */
export function StoryDag() {
  type Kind = "decision" | "chance" | "outcome";
  type Node = {
    id: string;
    label: string;
    x: number;
    y: number;
    kind: Kind;
    hw: number;
    hh: number;
  };

  const nodes: Node[] = [
    {
      id: "appearance",
      label: "Owner Makes\nAppearance",
      x: 100,
      y: 170,
      kind: "decision",
      hw: 78,
      hh: 40,
    },
    {
      id: "shop1",
      label: "Repair\nShop 1",
      x: 300,
      y: 70,
      kind: "chance",
      hw: 46,
      hh: 46,
    },
    {
      id: "shop2",
      label: "Repair\nShop 2",
      x: 300,
      y: 270,
      kind: "chance",
      hw: 46,
      hh: 46,
    },
    {
      id: "cars1",
      label: "Cars Repaired\nDaily At\nShop 1",
      x: 500,
      y: 70,
      kind: "chance",
      hw: 54,
      hh: 54,
    },
    {
      id: "cars2",
      label: "Cars Repaired\nDaily At\nShop 2",
      x: 500,
      y: 270,
      kind: "chance",
      hw: 54,
      hh: 54,
    },
    {
      id: "quota",
      label: "Quota Met",
      x: 680,
      y: 170,
      kind: "chance",
      hw: 44,
      hh: 44,
    },
    {
      id: "projection",
      label: "Quarterly\nProject Met",
      x: 840,
      y: 170,
      kind: "chance",
      hw: 48,
      hh: 48,
    },
    {
      id: "revenue",
      label: "Revenue\nGoals Met",
      x: 1010,
      y: 170,
      kind: "outcome",
      hw: 50,
      hh: 50,
    },
  ];

  const edges: [string, string][] = [
    ["appearance", "shop1"],
    ["appearance", "shop2"],
    ["shop1", "cars1"],
    ["shop2", "cars2"],
    ["cars1", "quota"],
    ["cars2", "quota"],
    ["quota", "projection"],
    ["projection", "revenue"],
  ];

  const byId = Object.fromEntries(nodes.map((n) => [n.id, n]));
  const w = 1120;
  const h = 360;

  const fill = (kind: Kind) =>
    kind === "decision" ? "#fef9c3" : kind === "outcome" ? "#e0e7ff" : "#e0f2fe";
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

  return (
    <div className="mt-3 overflow-x-auto rounded-lg border border-[#e2e8f0] bg-white p-4 shadow-sm">
      <svg
        viewBox={`0 0 ${w} ${h}`}
        width="100%"
        role="img"
        aria-label="Owner Makes Appearance leads to Repair Shop 1 or Repair Shop 2, each with Cars Repaired Daily At that shop, both feeding Quota Met, Quarterly Project Met, then Revenue Goals Met. One shop per day."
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
            <path d="M 0 0 L 10 5 L 0 10 z" fill="#16a34a" />
          </marker>
        </defs>

        {/* Visual hint: exclusive branches from the decision */}
        <text
          x={100}
          y={28}
          textAnchor="middle"
          fontSize="11"
          fontWeight="600"
          fill="#a16207"
        >
          one shop per day (exclusive)
        </text>

        {edges.map(([from, to]) => {
          const a = byId[from];
          const b = byId[to];
          const p1 = edgePoint(a, b.x, b.y);
          const p2 = edgePoint(b, a.x, a.y);
          const isExclusiveBranch =
            from === "appearance" && (to === "shop1" || to === "shop2");
          return (
            <line
              key={`${from}-${to}`}
              x1={p1.x}
              y1={p1.y}
              x2={p2.x}
              y2={p2.y}
              stroke="#16a34a"
              strokeWidth={2.5}
              strokeDasharray={isExclusiveBranch ? "7 5" : undefined}
              markerEnd="url(#story-dag-arrow)"
            />
          );
        })}

        {nodes.map((n) => {
          const lines = n.label.split("\n");
          return (
            <g key={n.id}>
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
              {lines.map((line, i) => (
                <text
                  key={i}
                  x={n.x}
                  y={n.y + (i - (lines.length - 1) / 2) * 11}
                  textAnchor="middle"
                  dominantBaseline="middle"
                  fontSize="10"
                  fontWeight="600"
                  fill="#0f172a"
                >
                  {line}
                </text>
              ))}
            </g>
          );
        })}
      </svg>
      <p className="mt-2 text-center text-xs text-[#64748b]">
        Square = decision · dashed arrows = exclusive choice (one shop per day)
        · each shop has Cars Repaired Daily At Shop 1 / Shop 2 · both feed Quota
        Met → Quarterly Project Met → Revenue Goals Met
      </p>
    </div>
  );
}
