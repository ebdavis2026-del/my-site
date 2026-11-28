import type { CapstoneProbe, Row } from "@/lib/capstone-helpers";

const STAFFING_ORDER = [
  "shop-1-with",
  "shop-1-without",
  "shop-2-with",
  "shop-2-without",
] as const;

const COLORS: Record<string, string> = {
  "shop-1-with": "#0f766e",
  "shop-1-without": "#5eead4",
  "shop-2-with": "#1d4ed8",
  "shop-2-without": "#93c5fd",
};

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

/** Middle value of a sorted numeric list (median). */
function median(values: number[]): number {
  if (values.length === 0) return 0;
  const s = [...values].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 === 1 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
}

/** Group one row: for staffing, by shop and whether Patrick was there. */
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

/**
 * One dot per history row (cars fixed that day), grouped by shop and
 * whether Patrick was there. Required attrs:
 * data-capstone="all-data-chart" and data-points={probe.history.length}.
 */
export function HistoryChart({ probe }: { probe: CapstoneProbe }) {
  const rows = probe.history;
  const unit = String(probe.scenario.params.unit ?? "cars fixed");
  const points = rows.map((row, i) => ({
    i,
    value: outcomeValue(row),
    ...groupFor(probe, row),
  }));

  const byId = new Map<string, { id: string; label: string; points: typeof points }>();
  for (const p of points) {
    const g = byId.get(p.id) ?? { id: p.id, label: p.label, points: [] };
    g.points.push(p);
    byId.set(p.id, g);
  }

  const orderedIds = [
    ...STAFFING_ORDER.filter((id) => byId.has(id)),
    ...[...byId.keys()].filter((id) => !(STAFFING_ORDER as readonly string[]).includes(id)),
  ];

  const groups = orderedIds.map((id, gi) => {
    const g = byId.get(id)!;
    const vals = g.points.map((p) => p.value);
    return {
      ...g,
      median: median(vals),
      color: COLORS[id] ?? ["#0f766e", "#1d4ed8", "#b45309", "#7c3aed"][gi % 4],
    };
  });

  const values = points.map((p) => p.value);
  const minY = Math.min(...values, 0);
  const maxY = Math.max(...values, 1);
  const w = Math.max(720, groups.length * 160);
  const h = 320;
  const padL = 56;
  const padR = 36;
  const padT = 40;
  const padB = 88;
  const colW = (w - padL - padR) / Math.max(groups.length, 1);
  const y = (v: number) =>
    h - padB - ((v - minY) / (maxY - minY || 1)) * (h - padT - padB);

  return (
    <div
      data-capstone="all-data-chart"
      data-points={rows.length}
      className="mt-3 overflow-x-auto rounded-lg border-2 border-[#0b2545] bg-white p-4 shadow-md"
    >
      <svg
        viewBox={`0 0 ${w} ${h}`}
        width="100%"
        role="img"
        aria-label={`Cars fixed each past day for Shop 1 and Shop 2, with or without Patrick. One dot per history row (${rows.length} total). A horizontal mark shows each group's median.`}
      >
        <rect x={0} y={0} width={w} height={h} fill="#ffffff" />

        <text x={padL} y={18} fontSize="13" fontWeight="600" fill="#0f172a">
          Cars fixed by day — Shop 1 and Shop 2 (median marked)
        </text>

        {/* Y-axis */}
        <line x1={padL} y1={padT} x2={padL} y2={h - padB} stroke="#94a3b8" />
        <line x1={padL} y1={h - padB} x2={w - padR} y2={h - padB} stroke="#94a3b8" />
        <text
          x={14}
          y={(padT + h - padB) / 2}
          fontSize="11"
          fill="#64748b"
          transform={`rotate(-90 14 ${(padT + h - padB) / 2})`}
          textAnchor="middle"
        >
          {unit}
        </text>
        {[0, 0.5, 1].map((t) => {
          const v = minY + t * (maxY - minY);
          const yy = y(v);
          return (
            <g key={t}>
              <line x1={padL - 4} y1={yy} x2={padL} y2={yy} stroke="#94a3b8" />
              <text x={padL - 8} y={yy + 4} textAnchor="end" fontSize="11" fill="#64748b">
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
              {/* light column band */}
              <rect
                x={padL + colW * gi + 8}
                y={padT}
                width={colW - 16}
                height={h - padT - padB}
                fill={g.color}
                opacity={0.06}
              />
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
              {/* Median: thick horizontal tick so the reader sees the center */}
              <line
                x1={cx0 - colW * 0.32}
                y1={y(g.median)}
                x2={cx0 + colW * 0.32}
                y2={y(g.median)}
                stroke="#0f172a"
                strokeWidth={3}
                strokeLinecap="round"
              />
              <text
                x={cx0}
                y={y(g.median) - 8}
                textAnchor="middle"
                fontSize="11"
                fontWeight="700"
                fill="#0f172a"
              >
                median {Math.round(g.median)}
              </text>
              {lines.map((line, li) => (
                <text
                  key={li}
                  x={cx0}
                  y={h - padB + 18 + li * 14}
                  textAnchor="middle"
                  fontSize="12"
                  fontWeight={li === 0 ? "700" : "600"}
                  fill="#0f172a"
                >
                  {line}
                </text>
              ))}
              <text
                x={cx0}
                y={h - 10}
                textAnchor="middle"
                fontSize="11"
                fill="#64748b"
              >
                {g.points.length} days
              </text>
            </g>
          );
        })}
      </svg>
      <p className="mt-2 text-sm text-muted">
        Each dot is one history row — cars fixed that day at that shop (
        {rows.length} rows). Columns separate Shop 1 and Shop 2, and whether
        Patrick was there or away. The black bar in each column is that
        group&apos;s median (middle) cars-fixed value.
      </p>
    </div>
  );
}
