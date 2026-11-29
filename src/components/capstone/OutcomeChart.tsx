import {
  ChartResultHeader,
  ChartWithLegend,
  collectiveResultLine,
} from "@/components/capstone/ChartResultBanner";
import type { CapstoneAnswer, CapstoneProbe } from "@/lib/capstone-helpers";

const COLORS = ["#0f766e", "#1d4ed8"];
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
    color: COLORS[i % COLORS.length],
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
  const padL = 56;
  const padR = 28;
  const padT = 36;
  const padB = 48;
  const h = padT + histograms.length * panelH + (histograms.length - 1) * gap + padB;
  const plotW = w - padL - padR;

  const x = (v: number) => padL + ((v - minV) / span) * plotW;
  const limitX = x(limit);
  const fmt = (v: number) => Math.round(v).toLocaleString("en-US");

  return (
    <div
      data-capstone="outcome-chart"
      className="mt-3 overflow-x-auto rounded-lg capstone-chart p-4 shadow-md"
    >
      <ChartResultHeader
        result={collectiveResultLine(probe, answer)}
        embedded
        compare={{ probe, answer }}
      />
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
            color: "#fecaca",
            borderColor: "#f87171",
            mark: "swatch" as const,
          },
          {
            label: `Need ${fmt(limit)}`,
            color: "#b91c1c",
            mark: "dashed" as const,
          },
        ]}
      >
      <svg
        viewBox={`0 0 ${w} ${h}`}
        width="100%"
        role="img"
        aria-label={`Histograms of ${all.length / options.length} simulated results per option, with shortfall floor at ${fmt(limit)} ${unit}`}
      >
        <rect x={0} y={0} width={w} height={h} fill="var(--capstone-chart-bg)" />

        {/* Shared limit line through both panels */}
        <line
          x1={limitX}
          y1={padT - 8}
          x2={limitX}
          y2={h - padB + 8}
          stroke="#b91c1c"
          strokeWidth={1.5}
          strokeDasharray="5 4"
        />
        <text
          x={Math.min(limitX + 6, w - padR - 4)}
          y={18}
          fontSize="12"
          fill="#b91c1c"
          fontWeight="600"
        >
          need {fmt(limit)} {unit}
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
                fontSize="13"
                fill={opt.recommended ? "#1d4ed8" : "#0f172a"}
                fontWeight="600"
              >
                {opt.label}
                {opt.recommended ? " — recommended" : ""}
                <tspan fill="#64748b" fontWeight="400">
                  {" "}
                  · {opt.values.length.toLocaleString("en-US")} runs
                </tspan>
              </text>

              <line
                x1={padL}
                y1={base}
                x2={w - padR}
                y2={base}
                stroke="#cbd5e1"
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
                    fill={below ? "#fecaca" : opt.color}
                    opacity={below ? 0.85 : 0.75}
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
                stroke="#94a3b8"
              />
              <text
                x={xx}
                y={h - 12}
                textAnchor="middle"
                fontSize="11"
                fill="#64748b"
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
