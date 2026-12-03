import {
  type CapstoneAnswer,
  type CapstoneProbe,
  type Row,
} from "@/lib/capstone-helpers";
import { ChartWithLegend } from "@/components/capstone/ChartResultBanner";
import {
  CapstonePlotPanel,
  PLOT_AXIS,
  PLOT_GRID,
  PLOT_INK,
  PLOT_MUTED,
} from "@/components/capstone/CapstonePlotPanel";

/** Image style: grey = Patrick away, purple = Patrick there. */
const AWAY = "#9ca3af";
const THERE = "#a855f7";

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

function median(values: number[]): number {
  if (values.length === 0) return 0;
  const s = [...values].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 === 1 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
}

/**
 * Exhibit 4 — grouped strip like the reference image:
 * x = Shop 1 / Shop 2, each with two dot clouds
 * (grey Patrick away, purple Patrick there),
 * black median line per cloud, +gain label above each shop.
 */
export function ExclusivePairScatter({
  probe,
  answer,
}: {
  probe: CapstoneProbe;
  answer?: CapstoneAnswer;
  /** ignored — kept so older call sites still type-check */
  center?: "median" | "average";
}) {
  void answer;
  const byGroup = historyByStaffingGroup(probe);
  const groups = [
    { shop: "Shop 1", away: byGroup.get("shop-1-without") ?? [], there: byGroup.get("shop-1-with") ?? [] },
    { shop: "Shop 2", away: byGroup.get("shop-2-without") ?? [], there: byGroup.get("shop-2-with") ?? [] },
  ];
  const stats = groups.map((g) => ({
    ...g,
    medAway: median(g.away),
    medThere: median(g.there),
  }));
  const gains = stats.map((s) => s.medThere - s.medAway);
  const maxGain = Math.max(...gains);
  const minGain = Math.min(...gains);
  const mostIdx = gains.indexOf(maxGain);
  const leastIdx = gains.indexOf(minGain);
  const title = `Your days add the most cars at ${stats[mostIdx].shop}; ${stats[leastIdx].shop} gains the least`;

  const w = 780;
  const h = 440;
  const padL = 64;
  const padR = 24;
  const padT = 56;
  const padB = 52;
  const plotW = w - padL - padR;
  const plotH = h - padT - padB;
  const plotBottom = h - padB;
  const minY = 0;
  const maxY = 70;
  const y = (v: number) => padT + plotH - ((v - minY) / (maxY - minY)) * plotH;
  const shopCx = (i: number) => padL + plotW * ((i + 0.5) / groups.length);
  const OFFSET = 54;

  return (
    <div id="exclusive-pair-lines">
      <div className="mt-4 rounded-lg capstone-chart p-0 shadow-md">
        <span className="relative z-10 m-1 w-fit border-2 border-[#15803d] bg-white px-2 py-0.5 text-xs font-extrabold text-[#0f172a]">Exhibit 4</span>
        <p className="px-3 pb-1 pt-1 text-center text-[15px] font-extrabold leading-tight text-[#0a0a0a]">{title}</p>
        <ChartWithLegend
          items={[
            { label: "Patrick away", color: AWAY, mark: "dot" as const },
            { label: "Patrick there", color: THERE, mark: "dot" as const },
            { label: "Black line = median cars fixed that day", color: "#0a0a0a", mark: "solid" as const },
          ]}
        >
          <svg
            viewBox={`0 0 ${w} ${h}`}
            width="100%"
            height="auto"
            preserveAspectRatio="none"
            style={{ display: "block", height: "auto", maxWidth: "100%" }}
            role="img"
            aria-label={`${title}. Grey dots Patrick away, purple dots Patrick there, black line is the median per shop.`}
          >
            <CapstonePlotPanel w={w} h={h} />
            {[0, 10, 20, 30, 40, 50, 60, 70].map((v) => {
              const yy = y(v);
              return (
                <g key={v}>
                  <line x1={padL} y1={yy} x2={w - padR} y2={yy} stroke={PLOT_GRID} strokeWidth={1} />
                  <text x={padL - 10} y={yy + 4} textAnchor="end" fontSize="24" fill={PLOT_MUTED}>{v}</text>
                </g>
              );
            })}
            <line x1={padL} y1={plotBottom} x2={w - padR} y2={plotBottom} stroke={PLOT_AXIS} />
            <line x1={padL} y1={padT} x2={padL} y2={plotBottom} stroke={PLOT_AXIS} />
            <text
              x={20}
              y={(padT + plotBottom) / 2}
              textAnchor="middle"
              fontSize="30"
              fontWeight="800"
              fill={PLOT_INK}
              transform={`rotate(-90 20 ${(padT + plotBottom) / 2})`}
            >
              Cars Fixed That Day
            </text>

            {stats.map((s, si) => {
              const cx = shopCx(si);
              const clouds = [
                { values: s.away, subCx: cx - OFFSET, col: AWAY, op: 0.75, label: `${s.shop}, Patrick away` },
                { values: s.there, subCx: cx + OFFSET, col: THERE, op: 0.95, label: `${s.shop}, Patrick there` },
              ];
              const meds = [s.medAway, s.medThere];
              return (
                <g key={s.shop}>
                  {clouds.map((c, ci) => (
                    <g key={ci}>
                      {c.values.map((v, j) => {
                        const jitter = ((j % 9) - 4) * 5.5;
                        return (
                          <circle key={j} cx={c.subCx + jitter} cy={y(v)} r={5} fill={c.col} opacity={c.op}>
                            <title>{`${c.label}: ${v} cars fixed`}</title>
                          </circle>
                        );
                      })}
                      <line
                        x1={c.subCx - 28}
                        y1={y(meds[ci])}
                        x2={c.subCx + 28}
                        y2={y(meds[ci])}
                        stroke="#0a0a0a"
                        strokeWidth={4}
                        strokeLinecap="round"
                      >
                        <title>{`Median ${meds[ci]} cars fixed that day`}</title>
                      </line>
                      {(() => {
                        // Four explicit labels, same as Exhibits 2/3: 3-line wrap
                        // ("Shop 1 without" / "Patrick" / "median 34") + a small
                        // color box in the cloud color (grey away / purple there).
                        const isThere = ci === 1;
                        const cond = isThere ? "with Patrick" : "without Patrick";
                        const name = `${s.shop} ${cond}`;
                        const words = name.split(" ");
                        const head = words.slice(0, -1).join(" ") || name;
                        const tail = words[words.length - 1] || "";
                        const val = Number.isInteger(meds[ci]) ? String(meds[ci]) : meds[ci].toFixed(1);
                        const textY = y(meds[ci]) + (isThere ? -54 : -28);
                        const halfW = Math.round(head.length * 5.5);
                        return (
                          <g>
                            <rect x={c.subCx - halfW - 18} y={textY + 2} width="12" height="12" fill={c.col} stroke="#0a0a0a" strokeWidth="1.5" />
                            <text x={c.subCx} y={textY} textAnchor="middle" fontSize="12" fontWeight="800" fill="#0a0a0a" stroke="#ffffff" strokeWidth={4} paintOrder="stroke fill">
                              <tspan x={c.subCx} dy="0">{head}</tspan>
                              <tspan x={c.subCx} dy="14">{tail}</tspan>
                              <tspan x={c.subCx} dy="14">median {val}</tspan>
                            </text>
                          </g>
                        );
                      })()}
                    </g>
                  ))}
                  <text
                    x={cx}
                    y={padT - 18}
                    textAnchor="middle"
                    fontSize="19"
                    fontWeight="800"
                    fill={gains[si] === maxGain ? THERE : "#0a0a0a"}
                  >
                    {`${s.shop} with − without: +${gains[si].toFixed(1)}`}
                  </text>
                  <text x={cx} y={plotBottom + 32} textAnchor="middle" fontSize="24" fontWeight="700" fill={PLOT_INK}>
                    {s.shop}
                  </text>
                </g>
              );
            })}
          </svg>
        </ChartWithLegend>
      </div>
    </div>
  );
}
