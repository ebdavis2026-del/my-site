import type { CapstoneAnswer, CapstoneProbe } from "@/lib/capstone-helpers";

const OPTION_COLORS = ["#0f766e", "#1d4ed8"];

/**
 * First N simulated quarters: cars fixed if Patrick works at each shop.
 * Supports the recommendation with the same shortfall floor.
 */
export function RecommendationQuarterChart({
  probe,
  answer,
  series,
}: {
  probe: CapstoneProbe;
  answer: CapstoneAnswer;
  series: Record<string, number[]>;
}) {
  const unit = String(probe.scenario.params.unit ?? "cars fixed");
  const limit = probe.limit.atLeast;

  const options = probe.candidates.map((c, i) => ({
    id: c.id,
    label: c.label,
    color: OPTION_COLORS[i % OPTION_COLORS.length],
    recommended: c.id === answer.action,
    values: series[c.id] ?? [],
  }));

  const n = Math.max(...options.map((o) => o.values.length), 1);
  const allVals = options.flatMap((o) => o.values);
  if (allVals.length === 0) return null;

  const minY = Math.min(...allVals, limit) * 0.97;
  const maxY = Math.max(...allVals, limit) * 1.03;

  const padL = 72;
  const padR = 28;
  const padT = 32;
  const padB = 52;
  const w = 720;
  const h = 340;
  const plotW = w - padL - padR;
  const plotH = h - padT - padB;
  const plotBottom = h - padB;

  const x = (i: number) =>
    padL + (n <= 1 ? plotW / 2 : (i / (n - 1)) * plotW);
  const y = (v: number) =>
    padT + plotH - ((v - minY) / (maxY - minY || 1)) * plotH;

  const yTicks = 5;
  const fmt = (v: number) => Math.round(v).toLocaleString("en-US");

  return (
    <div
      id="recommendation-quarters"
      className="mt-4 rounded-lg border-2 border-[#cbd5e1] bg-white p-4 shadow-md"
    >
      <svg
        viewBox={`0 0 ${w} ${h}`}
        width="100%"
        role="img"
        aria-label={`Cars fixed by quarter for each shop over ${n} simulated quarters`}
      >
        <rect x={0} y={0} width={w} height={h} fill="#ffffff" />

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
                stroke="#e2e8f0"
                strokeWidth={1}
              />
              <text
                x={padL - 10}
                y={yy + 4}
                textAnchor="end"
                fontSize="11"
                fill="#475569"
              >
                {fmt(v)}
              </text>
            </g>
          );
        })}

        <line
          x1={padL}
          y1={plotBottom}
          x2={w - padR}
          y2={plotBottom}
          stroke="#94a3b8"
        />
        <line
          x1={padL}
          y1={padT}
          x2={padL}
          y2={plotBottom}
          stroke="#94a3b8"
        />
        <text
          x={18}
          y={(padT + plotBottom) / 2}
          textAnchor="middle"
          fontSize="12"
          fill="#334155"
          transform={`rotate(-90 18 ${(padT + plotBottom) / 2})`}
        >
          cars fixed that quarter
        </text>

        <line
          x1={padL}
          y1={y(limit)}
          x2={w - padR}
          y2={y(limit)}
          stroke="#b91c1c"
          strokeWidth={2.5}
          strokeDasharray="6 4"
        />
        <text
          x={w - padR}
          y={y(limit) - 8}
          textAnchor="end"
          fontSize="12"
          fontWeight="700"
          fill="#b91c1c"
        >
          need {fmt(limit)}
        </text>

        {options.map((o) => (
          <g key={o.id}>
            <polyline
              fill="none"
              stroke={o.color}
              strokeWidth={o.recommended ? 3 : 2}
              opacity={0.95}
              points={o.values.map((v, i) => `${x(i)},${y(v)}`).join(" ")}
            />
            {o.values.map((v, i) => (
              <circle
                key={`${o.id}-${i}`}
                cx={x(i)}
                cy={y(v)}
                r={2.2}
                fill={o.color}
              >
                <title>{`${o.label} Q${i + 1}: ${fmt(v)} ${unit}`}</title>
              </circle>
            ))}
          </g>
        ))}

        <text x={padL} y={plotBottom + 24} fontSize="11" fill="#475569">
          Q1
        </text>
        <text
          x={w - padR}
          y={plotBottom + 24}
          textAnchor="end"
          fontSize="11"
          fill="#475569"
        >
          Q{n}
        </text>
        <text
          x={padL + plotW / 2}
          y={plotBottom + 40}
          textAnchor="middle"
          fontSize="12"
          fontWeight="600"
          fill="#0f172a"
        >
          Simulated quarter (1–{n})
        </text>
      </svg>

      <div className="mt-3 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 border-t border-[#e2e8f0] pt-3 text-sm font-medium text-[#0f172a]">
        {options.map((o) => (
          <span key={o.id} className="inline-flex items-center gap-2">
            <span
              className="inline-block h-3 w-8 rounded-full"
              style={{ background: o.color }}
              aria-hidden
            />
            {o.label}
            {o.recommended ? " — recommended" : ""}
          </span>
        ))}
        <span className="text-[#b91c1c]">Red dashed = shortfall floor</span>
      </div>
    </div>
  );
}
