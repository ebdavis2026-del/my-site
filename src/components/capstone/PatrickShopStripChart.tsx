import {
  ChartConclusion,
  ChartTitle,
  ChartWithLegend,
} from "@/components/capstone/ChartResultBanner";
import {
  CapstonePlotPanel,
  PLOT_AXIS,
  PLOT_GRID,
  PLOT_INK,
  PLOT_MUTED,
} from "@/components/capstone/CapstonePlotPanel";
import { CAPSTONE } from "@/lib/capstone-colors";
import type { CapstoneProbe, Row } from "@/lib/capstone-helpers";

const PAIR1 = "#d3d3d3"; // Shop 1 with + Shop 2 without
const PAIR2 = "#9932cc"; // Shop 2 with + Shop 1 without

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

function mean(values: number[]): number {
  if (values.length === 0) return 0;
  return values.reduce((a, b) => a + b, 0) / values.length;
}

/** Stable jitter in [-0.5, 0.5] from index (no Math.random — SSR-safe). */
function jitter(i: number, salt: number): number {
  const x = Math.sin((i + 1) * 12.9898 + salt * 78.233) * 43758.5453;
  return x - Math.floor(x) - 0.5;
}

function groupValues(
  probe: CapstoneProbe,
  shop: number,
  patrick: 0 | 1
): number[] {
  return probe.history
    .filter((r) => Number(r.shop) === shop && Number(r.patrick) === patrick)
    .map(outcomeValue);
}

/** Every a+b pairing sum (same method as HistoryChart — numbers stay traceable). */
function pairHistory(a: number[], b: number[]): number[] {
  const out: number[] = [];
  for (const av of a) {
    for (const bv of b) out.push(av + bv);
  }
  return out;
}

type Piece = {
  id: string;
  label: string;
  values: number[];
  mean: number;
};

type PairCol = {
  id: string;
  label: string;
  shortLabel: string;
  color: string;
  left: Piece;
  right: Piece;
  points: number[];
  mean: number;
};

function buildPieces(probe: CapstoneProbe): {
  pieces: Piece[];
  pairs: PairCol[];
} {
  const s1With: Piece = {
    id: "shop-1-with",
    label: "Shop 1 with Patrick",
    values: groupValues(probe, 1, 1),
    mean: 0,
  };
  s1With.mean = mean(s1With.values);

  const s2Without: Piece = {
    id: "shop-2-without",
    label: "Shop 2 without Patrick",
    values: groupValues(probe, 2, 0),
    mean: 0,
  };
  s2Without.mean = mean(s2Without.values);

  const s2With: Piece = {
    id: "shop-2-with",
    label: "Shop 2 with Patrick",
    values: groupValues(probe, 2, 1),
    mean: 0,
  };
  s2With.mean = mean(s2With.values);

  const s1Without: Piece = {
    id: "shop-1-without",
    label: "Shop 1 without Patrick",
    values: groupValues(probe, 1, 0),
    mean: 0,
  };
  s1Without.mean = mean(s1Without.values);

  const pair1Points = pairHistory(s1With.values, s2Without.values);
  const pair2Points = pairHistory(s2With.values, s1Without.values);

  const pairs: PairCol[] = [
    {
      id: "shop-1-choice",
      label: "Shop 1 with him + Shop 2 without him",
      shortLabel: "Shop 1 choice",
      color: PAIR1,
      left: s1With,
      right: s2Without,
      points: pair1Points,
      mean: mean(pair1Points),
    },
    {
      id: "shop-2-choice",
      label: "Shop 2 with him + Shop 1 without him",
      shortLabel: "Shop 2 choice",
      color: PAIR2,
      left: s2With,
      right: s1Without,
      points: pair2Points,
      mean: mean(pair2Points),
    },
  ];

  return {
    pieces: [s1With, s2Without, s2With, s1Without],
    pairs,
  };
}

/**
 * Traceable exclusive-pairing strip plot:
 * 1) four staffing groups listed with n + mean
 * 2) two chart categories = those groups added (Shop 1 choice / Shop 2 choice)
 * 3) legend on the right of the graph body (not drawn on the plot)
 */
export function PatrickShopStripChart({ probe }: { probe: CapstoneProbe }) {
  const unit = String(probe.scenario.params.unit ?? "cars fixed");
  const { pieces, pairs } = buildPieces(probe);
  const fmt = (v: number) => {
    const r = Math.round(v * 10) / 10;
    return Number.isInteger(r)
      ? r.toLocaleString("en-US")
      : r.toLocaleString("en-US", {
          minimumFractionDigits: 1,
          maximumFractionDigits: 1,
        });
  };
  const fmtDelta = (v: number) => `${v >= 0 ? "+" : ""}${fmt(v)}`;

  if (pairs.every((p) => p.points.length === 0)) {
    return (
      <div className="mt-4 rounded-lg capstone-chart p-4 shadow-md">
        <ChartTitle>Exclusive pairings from history</ChartTitle>
        <p className="mt-2 text-sm text-[#64748b]">No history rows to plot.</p>
      </div>
    );
  }

  const allVals = pairs.flatMap((p) => p.points);
  const minY = 0;
  const maxY = Math.max(...allVals, 1) * 1.1;

  const padL = 56;
  const padR = 28;
  const padT = 48;
  const padB = 72;
  const w = 720;
  const h = 420;
  const plotW = w - padL - padR;
  const plotH = h - padT - padB;
  const plotBottom = h - padB;
  const colW = plotW / pairs.length;
  const jitterSpan = colW * 0.28;

  const y = (v: number) =>
    padT + plotH - ((v - minY) / (maxY - minY || 1)) * plotH;
  const yTicks = 13;

  const delta = pairs[0].mean - pairs[1].mean;
  const title =
    Math.abs(delta) < 0.05
      ? "Both exclusive pairings average about the same cars per day"
      : delta > 0
        ? `Shop 1 choice averages about ${fmtDelta(delta)} more cars/day than Shop 2 choice`
        : `Shop 2 choice averages about ${fmtDelta(-delta)} more cars/day than Shop 1 choice`;

  const chartResult = pairs
    .map(
      (p) =>
        `${p.shortLabel}: mean ${fmt(p.mean)} ${unit}/day ` +
        `(${p.left.label} mean ${fmt(p.left.mean)} + ${p.right.label} mean ${fmt(p.right.mean)}; ` +
        `${p.left.values.length}×${p.right.values.length}=${p.points.length} pair sums)`
    )
    .join(" · ");

  return (
    <div id="patrick-shop-strip" className="mt-4 rounded-lg capstone-chart p-4 shadow-md">
      <ChartTitle>{title}</ChartTitle>

      {/* Trace table: four groups listed separately before the two chart categories */}
      <div className="mb-3 overflow-x-auto rounded border border-black bg-white px-3 py-2">
        <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#475569]">
          Building blocks (listed separately so numbers can be traced)
        </p>
        <table className="mt-1.5 w-full border-collapse text-sm text-[#0f172a]">
          <thead>
            <tr className="border-b border-[#e5e7eb] text-left text-[12px] text-[#64748b]">
              <th className="py-1 pr-3 font-semibold">Group</th>
              <th className="py-1 pr-3 font-semibold">Past days (n)</th>
              <th className="py-1 pr-3 font-semibold">Mean {unit}/day</th>
              <th className="py-1 font-semibold">Used in</th>
            </tr>
          </thead>
          <tbody>
            {pieces.map((piece) => {
              const usedIn = pairs
                .filter((p) => p.left.id === piece.id || p.right.id === piece.id)
                .map((p) => p.shortLabel)
                .join(", ");
              return (
                <tr key={piece.id} className="border-b border-[#f1f5f9]">
                  <td className="py-1.5 pr-3 font-medium">{piece.label}</td>
                  <td className="py-1.5 pr-3 tabular-nums">{piece.values.length}</td>
                  <td className="py-1.5 pr-3 tabular-nums font-semibold">
                    {fmt(piece.mean)}
                  </td>
                  <td className="py-1.5 text-[#475569]">{usedIn || "—"}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
        <p className="mt-2 text-[12px] leading-snug text-[#64748b]">
          Chart categories add those means for the exclusive day:{" "}
          <strong className="text-[#0f172a]">
            Shop 1 choice = {fmt(pieces[0].mean)} + {fmt(pieces[1].mean)} ≈{" "}
            {fmt(pieces[0].mean + pieces[1].mean)}
          </strong>
          {" · "}
          <strong className="text-[#0f172a]">
            Shop 2 choice = {fmt(pieces[2].mean)} + {fmt(pieces[3].mean)} ≈{" "}
            {fmt(pieces[2].mean + pieces[3].mean)}
          </strong>
          . Dots are every history pair-sum ({pairs[0].points.length} and{" "}
          {pairs[1].points.length}); black ticks are those clouds&apos; means.
        </p>
      </div>

      <ChartWithLegend
        items={[
          {
            label: "Green = Shop 1 with him + Shop 2 without him",
            color: PAIR1,
            borderColor: "#6b7280",
            mark: "dot",
          },
          {
            label: "Blue = Shop 2 with him + Shop 1 without him",
            color: PAIR2,
            mark: "dot",
          },
          {
            label: "Black = group mean",
            color: CAPSTONE.plotInk,
            mark: "solid",
          },
        ]}
      >
        <svg
          viewBox={`0 0 ${w} ${h}`}
          width="100%"
          role="img"
          aria-label={`Exclusive pairing strip plot. ${chartResult}`}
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
                  {Math.round(v)}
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
            fontSize="16"
            fontWeight="700"
            fill={PLOT_INK}
            transform={`rotate(-90 20 ${(padT + plotBottom) / 2})`}
          >
            Cars fixed that day (pair sum)
          </text>

          {pairs.map((pair, ci) => {
            const cx = padL + colW * ci + colW / 2;
            // Subsample for display if huge, but keep full mean from all points
            const step =
              pair.points.length > 400
                ? Math.ceil(pair.points.length / 400)
                : 1;
            const shown = pair.points.filter((_, i) => i % step === 0);

            return (
              <g key={pair.id}>
                <text
                  x={cx}
                  y={padT - 14}
                  textAnchor="middle"
                  fontSize="16"
                  fontWeight="800"
                  fill={pair.color === PAIR1 ? "#4b5563" : PAIR2}
                >
                  {fmt(pair.mean)}
                </text>

                {shown.map((v, i) => (
                  <circle
                    key={`${pair.id}-${i}`}
                    cx={cx + jitter(i, ci * 17 + 1) * jitterSpan}
                    cy={y(v)}
                    r={3.2}
                    fill={pair.color}
                    stroke={pair.color === PAIR1 ? "#9ca3af" : undefined}
                    strokeWidth={pair.color === PAIR1 ? 0.6 : 0}
                    opacity={0.85}
                  >
                    <title>
                      {`${pair.label}: ${fmt(v)} ${unit} (sum of one history day from each side)`}
                    </title>
                  </circle>
                ))}

                {pair.points.length > 0 ? (
                  <line
                    x1={cx - colW * 0.22}
                    y1={y(pair.mean)}
                    x2={cx + colW * 0.22}
                    y2={y(pair.mean)}
                    stroke={PLOT_INK}
                    strokeWidth={3}
                  >
                    <title>{`${pair.shortLabel} mean: ${fmt(pair.mean)} = ${fmt(pair.left.mean)} + ${fmt(pair.right.mean)}`}</title>
                  </line>
                ) : null}

                <text
                  x={cx}
                  y={plotBottom + 24}
                  textAnchor="middle"
                  fontSize="13"
                  fontWeight="700"
                  fill={PLOT_INK}
                >
                  {pair.shortLabel}
                </text>
                <text
                  x={cx}
                  y={plotBottom + 42}
                  textAnchor="middle"
                  fontSize="11"
                  fill={PLOT_MUTED}
                >
                  {pair.left.values.length}×{pair.right.values.length} sums
                </text>
              </g>
            );
          })}
        </svg>
      </ChartWithLegend>

      <p className="mt-2 text-center text-base text-[#64748b]">
        Legend is on the right of the graph body. Left column = Shop 1 with +
        Shop 2 without; right column = Shop 2 with + Shop 1 without. Means in
        the table above are the same numbers used to build each column.
      </p>
      <ChartConclusion result={chartResult} embedded />
    </div>
  );
}
