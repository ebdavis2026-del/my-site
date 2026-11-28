import {
  draw,
  seededRandom,
  type CapstoneAnswer,
  type CapstoneProbe,
} from "@/lib/capstone-helpers";

const OPTION_COLORS = {
  "shop-1": "#0f766e",
  "shop-2": "#1d4ed8",
} as const;

/**
 * Daily cars for both shops under each staffing choice:
 *   Shop 1 choice = Shop 1 with Patrick + Shop 2 without him
 *   Shop 2 choice = Shop 2 with Patrick + Shop 1 without him
 */
function simulateDailyPairs(probe: CapstoneProbe): {
  days: number;
  shop1Days: number[];
  shop2Days: number[];
} {
  const days = Number(probe.scenario.params.periodLength) || 60;
  const rand = seededRandom(`${probe.probeId}-daily-pairs`);
  const avg1With = draw(probe, rand, "avg-shop-1-with");
  const avg1Without = draw(probe, rand, "avg-shop-1-without");
  const avg2With = draw(probe, rand, "avg-shop-2-with");
  const avg2Without = draw(probe, rand, "avg-shop-2-without");

  const shop1Days: number[] = [];
  const shop2Days: number[] = [];
  for (let d = 0; d < days; d++) {
    shop1Days.push(
      draw(probe, rand, "cars-shop-1-with", avg1With) +
        draw(probe, rand, "cars-shop-2-without", avg2Without)
    );
    shop2Days.push(
      draw(probe, rand, "cars-shop-2-with", avg2With) +
        draw(probe, rand, "cars-shop-1-without", avg1Without)
    );
  }
  return { days, shop1Days, shop2Days };
}

/**
 * Scatter comparing the two exclusive pairings each day.
 */
export function RecommendationQuarterChart({
  probe,
  answer,
}: {
  probe: CapstoneProbe;
  answer?: CapstoneAnswer;
  series?: Record<string, number[]>;
}) {
  const unit = "cars fixed";
  const { days, shop1Days, shop2Days } = simulateDailyPairs(probe);
  const recommended = answer?.action ?? "shop-1";

  const allVals = [...shop1Days, ...shop2Days];
  const minY = Math.min(...allVals) * 0.95;
  const maxY = Math.max(...allVals) * 1.05;

  const padL = 56;
  const padR = 28;
  const padT = 40;
  const padB = 56;
  const w = 720;
  const h = 360;
  const plotW = w - padL - padR;
  const plotH = h - padT - padB;
  const plotBottom = h - padB;

  const x = (i: number) =>
    padL + (days <= 1 ? plotW / 2 : (i / (days - 1)) * plotW);
  const y = (v: number) =>
    padT + plotH - ((v - minY) / (maxY - minY || 1)) * plotH;

  const yTicks = 5;
  const fmt = (v: number) => Math.round(v).toLocaleString("en-US");

  const series = [
    {
      id: "shop-1",
      label: "Shop 1 there + Shop 2 not there",
      color: OPTION_COLORS["shop-1"],
      values: shop1Days,
      recommended: recommended === "shop-1",
    },
    {
      id: "shop-2",
      label: "Shop 2 there + Shop 1 not there",
      color: OPTION_COLORS["shop-2"],
      values: shop2Days,
      recommended: recommended === "shop-2",
    },
  ];

  return (
    <div
      id="recommendation-quarters"
      className="mt-4 rounded-lg border-2 border-[#cbd5e1] bg-white p-4 shadow-md"
    >
      <svg
        viewBox={`0 0 ${w} ${h}`}
        width="100%"
        role="img"
        aria-label={`Scatter comparing daily cars: Shop 1 with Patrick plus Shop 2 without, versus Shop 2 with Patrick plus Shop 1 without, over ${days} days`}
      >
        <rect x={0} y={0} width={w} height={h} fill="#ffffff" />
        <text x={padL} y={18} fontSize="13" fontWeight="600" fill="#0f172a">
          Cars fixed per day — both shops under each choice
        </text>
        <text x={padL} y={34} fontSize="11" fill="#64748b">
          Green: Shop 1 there + Shop 2 away · Blue: Shop 2 there + Shop 1 away
        </text>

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
          x={16}
          y={(padT + plotBottom) / 2}
          textAnchor="middle"
          fontSize="12"
          fill="#334155"
          transform={`rotate(-90 16 ${(padT + plotBottom) / 2})`}
        >
          cars fixed that day (both shops)
        </text>

        {series.map((s) =>
          s.values.map((v, i) => (
            <circle
              key={`${s.id}-${i}`}
              cx={x(i)}
              cy={y(v)}
              r={s.recommended ? 3.4 : 2.8}
              fill={s.color}
              opacity={0.85}
            >
              <title>{`${s.label}, day ${i + 1}: ${fmt(v)} ${unit}`}</title>
            </circle>
          ))
        )}

        <text x={padL} y={plotBottom + 22} fontSize="11" fill="#475569">
          Day 1
        </text>
        <text
          x={w - padR}
          y={plotBottom + 22}
          textAnchor="end"
          fontSize="11"
          fill="#475569"
        >
          Day {days}
        </text>
        <text
          x={padL + plotW / 2}
          y={plotBottom + 40}
          textAnchor="middle"
          fontSize="12"
          fontWeight="600"
          fill="#0f172a"
        >
          One simulated quarter — each day shows the exclusive pairing
        </text>
      </svg>

      <div className="mt-3 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 border-t border-[#e2e8f0] pt-3 text-sm font-medium text-[#0f172a]">
        {series.map((s) => (
          <span key={s.id} className="inline-flex items-center gap-2">
            <span
              className="inline-block h-3 w-3 rounded-full"
              style={{ background: s.color }}
              aria-hidden
            />
            {s.label}
            {s.recommended ? " — recommended" : ""}
          </span>
        ))}
      </div>
      <p className="mt-2 text-center text-sm text-[#64748b]">
        Patrick can only be at one shop each day. Choosing Shop 1 means Shop 1
        has him and Shop 2 does not; choosing Shop 2 is the reverse. Each dot
        is that day&apos;s combined cars fixed.
      </p>
    </div>
  );
}
