import {
  ChartConclusion,
  ChartTitle,
  ChartWithLegend,
} from "@/components/capstone/ChartResultBanner";
import {
  CapstonePlotPanel,
  PLOT_AXIS,
  PLOT_INK,
  PLOT_MUTED,
} from "@/components/capstone/CapstonePlotPanel";
import { CAPSTONE, colorForOption } from "@/lib/capstone-colors";
import type { CapstoneAnswer, CapstoneProbe } from "@/lib/capstone-helpers";

const BINS = 40;

/**
 * Two histograms of all simulated results (same x-scale), stacked so the
 * reader can compare spread. Red vertical line marks the shortfall floor.
 */
export function OutcomeChart({
  probe,
  answer,
  series,
}: {
  probe: CapstoneProbe;
  answer: CapstoneAnswer;
  series: Record<string, number[]>;
}) {
  const unit = String(probe.scenario.params.unit ?? "result");
  const limit = probe.limit.atLeast;
  const options = probe.candidates.map((c, i) => ({
    id: c.id,
    label: c.label,
    color: colorForOption(c.id, i),
    recommended: c.id === answer.action,
    values: series[c.id] ?? [],
  }));

  const all = options.flatMap((o) => o.values);
  if (all.length === 0) return null;

  const minV = Math.min(...all, limit);
  const maxV = Math.max(...all, limit);
  const span = maxV - minV || 1;
  const binW = span / BINS;

  const histograms = options.map((o) => {
    const counts = Array.from({ length: BINS }, () => 0);
    for (const v of o.values) {
      const i = Math.min(BINS - 1, Math.max(0, Math.floor((v - minV) / binW)));
      counts[i] += 1;
    }
    return { ...o, counts, peak: Math.max(...counts, 1) };
  });

  const w = 720;
  const panelH = 150;
  const gap = 28;
  const padL = 64;
  const padR = 28;
  const padT = 30;
  const padB = 34;
  const h = padT + histograms.length * panelH + (histograms.length - 1) * gap + padB;
  const plotW = w - padL - padR;

  const x = (v: number) => padL + ((v - minV) / span) * plotW;
  const limitX = x(limit);
  const fmt = (v: number) => Math.round(v).toLocaleString("en-US");

  const choice =
    options.find((o) => o.recommended) ?? options[0];
  const other = options.find((o) => !o.recommended) ?? options[1];
  const chosenOut = answer.outcomes[choice.id];
  const otherOut = answer.outcomes[other.id];
  const shortIn100 = Math.round(chosenOut.chanceShort * 100);
  const otherShortIn100 = Math.round(otherOut.chanceShort * 100);
  const beatsIn100 = Math.round(answer.chanceActionBeatsOther * 100);
  const histogramConclusion =
    `On these histograms, the red dashed line is the ${fmt(limit)} ${unit} floor. ` +
    `${choice.label} has less mass left of that line (about ${shortIn100} in 100 short) ` +
    `than ${other.label} (about ${otherShortIn100} in 100). ` +
    `${choice.label} also sits farther right overall and beats ${other.label} in about ` +
    `${beatsIn100} of 100 paired quarters — so the graph supports choosing ${choice.label}.`;

  return (
    <div
      data-capstone="outcome-chart"
      className="mt-3 overflow-x-auto rounded-lg capstone-chart p-0 shadow-md"
    >
      <span className="relative z-10 m-1 w-fit border-2 border-[#15803d] bg-white px-2 py-0.5 text-xs font-extrabold text-[#0f172a]">Exhibit 5</span>
      <ChartWithLegend
        items={[
          ...options.map((o) => ({
            label: o.label,
            color: o.color,
            mark: "swatch" as const,
            recommended: o.recommended,
          })),
          {
            label: "Below floor",
            color: CAPSTONE.shortfall,
            borderColor: CAPSTONE.shortfallEdge,
            mark: "swatch" as const,
          },
          {
            label: `Need ${fmt(limit)}`,
            color: CAPSTONE.need,
            mark: "dashed" as const,
          },
        ]}
      >
      <svg
        viewBox={`0 0 ${w} ${h}`}
        width="100%"
        height="auto"
        preserveAspectRatio="none"
        style={{ display: "block", height: "auto", maxWidth: "100%" }}
        role="img"
        aria-label={`Histograms of ${all.length / options.length} simulated results per option, with shortfall floor at ${fmt(limit)} ${unit}`}
      >
        <rect x={0} y={0} width={w} height={h} fill="var(--capstone-chart-bg)" />
        <CapstonePlotPanel w={w} h={h} />

        {/* Shared limit line through both panels */}
        <line
          x1={limitX}
          y1={padT - 8}
          x2={limitX}
          y2={h - padB + 8}
          stroke={CAPSTONE.need}
          strokeWidth={1.5}
          strokeDasharray="5 4"
        />
        <text
          x={w - padR}
          y={padT - 12}
          textAnchor="end"
          fontSize="15"
          fill={CAPSTONE.need}
          fontWeight="800"
          stroke="#ffffff"
          strokeWidth={4}
          paintOrder="stroke fill"
        >
          need {fmt(limit)} {unit}
        </text>

        <text
          x={20}
          y={padT + (histograms.length * panelH + (histograms.length - 1) * gap) / 2}
          textAnchor="middle"
          fontSize="17"
          fontWeight="700"
          fill={PLOT_INK}
          transform={`rotate(-90 20 ${padT + (histograms.length * panelH + (histograms.length - 1) * gap) / 2})`}
        >
          Number of runs
        </text>

        {histograms.map((opt, i) => {
          const top = padT + i * (panelH + gap);
          const base = top + panelH;
          const barMax = panelH - 22;

          return (
            <g key={opt.id}>
              <text
                x={padL}
                y={top - 6}
                fontSize="19"
                fill={opt.color}
                fontWeight="800"
              >
                {opt.label}
                {opt.recommended ? " — recommended" : ""}
                <tspan fill={PLOT_MUTED} fontWeight="400">
                  {" "}
                  · {opt.values.length.toLocaleString("en-US")} runs
                </tspan>
              </text>

              <line
                x1={padL}
                y1={base}
                x2={w - padR}
                y2={base}
                stroke={PLOT_AXIS}
                strokeWidth={1}
              />

              {opt.counts.map((count, b) => {
                if (count === 0) return null;
                const x0 = padL + (b / BINS) * plotW;
                const bw = Math.max(1, plotW / BINS - 1);
                const bh = (count / opt.peak) * barMax;
                const mid = minV + (b + 0.5) * binW;
                const below = mid < limit;
                return (
                  <rect
                    key={`${opt.id}-${b}`}
                    x={x0}
                    y={base - bh}
                    width={bw}
                    height={bh}
                    fill={below ? CAPSTONE.shortfall : opt.color}
                    opacity={below ? 0.9 : 0.92}
                  />
                );
              })}
            </g>
          );
        })}

        {/* Shared x-axis ticks */}
        {[0, 0.25, 0.5, 0.75, 1].map((t) => {
          const v = minV + t * span;
          const xx = x(v);
          return (
            <g key={`tick-${t}`}>
              <line
                x1={xx}
                y1={h - padB + 8}
                x2={xx}
                y2={h - padB + 14}
                stroke={PLOT_AXIS}
              />
              <text
                x={xx}
                y={h - 12}
                textAnchor="middle"
                fontSize="11"
                fill={PLOT_INK}
              >
                {fmt(v)}
              </text>
            </g>
          );
        })}
      </svg>
      </ChartWithLegend>

      
    </div>
  );
}
