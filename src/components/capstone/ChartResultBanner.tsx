import { RecommendedIcon } from "@/components/capstone/RecommendedIcon";
import { RecommendedPanel } from "@/components/capstone/RecommendedPanel";
import type { CapstoneAnswer, CapstoneProbe } from "@/lib/capstone-helpers";
import type { ReactNode } from "react";

function resultBits(probe: CapstoneProbe, answer: CapstoneAnswer) {
  const choice =
    probe.candidates.find((c) => c.id === answer.action) ?? probe.candidates[0];
  const other =
    probe.candidates.find((c) => c.id !== answer.action) ?? probe.candidates[1];
  const chosen = answer.outcomes[answer.action];
  const otherOut = answer.outcomes[other.id];
  const unit = String(probe.scenario.params.unit ?? "result");
  const reader = String(probe.scenario.params.reader ?? "the reader");
  const shortIn100 = Math.round(chosen.chanceShort * 100);
  const otherShortIn100 = Math.round(otherOut.chanceShort * 100);
  const beatsIn100 = Math.round(answer.chanceActionBeatsOther * 100);
  const dagMean = (id: string) => {
    const n = probe.dag.nodes.find((x) => x.id === id);
    return n?.draw && typeof n.draw.mean === "number" ? n.draw.mean : null;
  };
  const periodLen = Number(probe.scenario.params.periodLength) || 60;
  const s1With = dagMean("avg-shop-1-with");
  const s1Without = dagMean("avg-shop-1-without");
  const s2With = dagMean("avg-shop-2-with");
  const s2Without = dagMean("avg-shop-2-without");
  const roughShop1 =
    s1With != null && s2Without != null
      ? Math.round((s1With + s2Without) * periodLen)
      : null;
  const roughShop2 =
    s2With != null && s1Without != null
      ? Math.round((s2With + s1Without) * periodLen)
      : null;
  const typical =
    answer.action === "shop-1"
      ? (roughShop1 ?? Math.round(chosen.typical))
      : (roughShop2 ?? Math.round(chosen.typical));
  const otherTypical =
    answer.action === "shop-1"
      ? (roughShop2 ?? Math.round(otherOut.typical))
      : (roughShop1 ?? Math.round(otherOut.typical));
  const low = Math.round(chosen.low);
  const high = Math.round(chosen.high);
  const otherLow = Math.round(otherOut.low);
  const otherHigh = Math.round(otherOut.high);

  const maxShortIn100 = Math.round(probe.limit.maxChance * 100);
  const runCount = Number(probe.scenario.params.runs) || 10_000;
  const recommendation =
    `${reader} should choose ${choice.label}. That path keeps the chance of ` +
    `falling short at about ${shortIn100} in 100 runs, inside the allowed limit, ` +
    `with a typical result near ${typical.toLocaleString("en-US")} ${unit}.`;

  const uncertaintyParas = [
    `If we consider that Patrick can only be at one shop at a time and assume that he is not at ${other.label} when he is at ${choice.label} and vice versa when we look at the data we can make a fair comparison across the data.`,
    `Therefore, across about ${runCount.toLocaleString("en-US")} possible quarters, the likely range for ${choice.label} runs from ${low.toLocaleString("en-US")} to ${high.toLocaleString("en-US")} ${unit} and ${other.label} runs from ${otherLow.toLocaleString("en-US")} to ${otherHigh.toLocaleString("en-US")}. ${choice.label} beats ${other.label} in about ${beatsIn100} of 100 paired runs.`,
    `In addition, ${other.label} falls short about ${otherShortIn100} times in 100, which is above the limit of ${maxShortIn100} per 100. ${choice.label} falls short of ${probe.limit.atLeast.toLocaleString("en-US")} in ${shortIn100} of 100 runs.`,
    `When considering these facts along with the fact that performance is better with ${choice.label}, it is clear that ${choice.label} is the better choice.`,
  ];

  const resultLine =
    `typical ${typical.toLocaleString("en-US")} ${unit}; likely ` +
    `${low.toLocaleString("en-US")}–${high.toLocaleString("en-US")}; ` +
    `chance of falling short ${shortIn100} in 100` +
    (other ? ` (${other.label}: ${otherShortIn100} in 100)` : "");

  return {
    choice,
    other,
    unit,
    reader,
    typical,
    otherTypical,
    low,
    high,
    otherLow,
    otherHigh,
    shortIn100,
    otherShortIn100,
    beatsIn100,
    recommendation,
    uncertaintyParas,
    resultLine,
  };
}

/** Side-by-side boxes: recommended option vs the other option. */
export function OptionCompareBoxes({
  probe,
  answer,
}: {
  probe: CapstoneProbe;
  answer: CapstoneAnswer;
}) {
  const {
    choice,
    other,
    unit,
    typical,
    otherTypical,
    low,
    high,
    otherLow,
    otherHigh,
    shortIn100,
    otherShortIn100,
    beatsIn100,
  } = resultBits(probe, answer);

  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <RecommendedPanel>
        <p className="capstone-recommended__label flex items-center gap-2 text-[11px] font-bold uppercase">
          <RecommendedIcon size="md" />
          <span>Recommended — {choice.label}</span>
        </p>
        <p className="capstone-recommended__value mt-2 text-2xl font-bold tabular-nums">
          {typical.toLocaleString("en-US")}
          <span className="ml-2 text-sm font-semibold text-[#b91c1c]">
            {unit} typical
          </span>
        </p>
        <p className="mt-1 text-sm leading-snug text-[#111827">
          Likely {low.toLocaleString("en-US")}–{high.toLocaleString("en-US")} ·
          falls short {shortIn100} in 100 · beats {other.label} in {beatsIn100}{" "}
          of 100
        </p>
      </RecommendedPanel>
      <div className="rounded-md border border-[#94a3b8] bg-[#f8fafc] px-4 py-3 text-left">
        <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#475569]">
          Other option — {other.label}
        </p>
        <p className="mt-2 text-2xl font-bold tabular-nums text-[#0f172a]">
          {otherTypical.toLocaleString("en-US")}
          <span className="ml-2 text-sm font-semibold text-[#64748b]">
            {unit} typical
          </span>
        </p>
        <p className="mt-1 text-sm leading-snug text-[#475569]">
          Likely {otherLow.toLocaleString("en-US")}–
          {otherHigh.toLocaleString("en-US")} · falls short {otherShortIn100} in
          100
          {otherShortIn100 > shortIn100
            ? ` — higher shortfall than ${choice.label}`
            : ""}
        </p>
      </div>
    </div>
  );
}

export type ChartLegendItem = {
  label: string;
  /** Fill or stroke color exactly as drawn on the chart. */
  color: string;
  /** Optional outline when the chart shape uses a different stroke. */
  borderColor?: string;
  /** solid line, dashed line, filled swatch, or open circle */
  mark?: "solid" | "dashed" | "swatch" | "dot";
  };

function LegendMark({ item }: { item: ChartLegendItem }) {
  const mark = item.mark ?? "solid";
  if (mark === "dashed") {
    return (
      <span
        className="mt-1 inline-block h-[2.5px] w-5 shrink-0"
        style={{
          backgroundImage: `repeating-linear-gradient(90deg, ${item.color} 0 4px, transparent 4px 6px)`,
          backgroundColor: "transparent",
        }}
        aria-hidden
      />
    );
  }
  if (mark === "dot") {
    return (
      <span
        className="mt-0.5 inline-block h-3 w-3 shrink-0 rounded-full"
        style={{
          background: item.color,
          boxShadow: item.borderColor
            ? `0 0 0 1.5px ${item.borderColor}`
            : undefined,
        }}
        aria-hidden
      />
    );
  }
  if (mark === "swatch") {
    return (
      <span
        className="mt-0.5 inline-block h-3 w-3 shrink-0 rounded-[1px]"
        style={{
          background: item.color,
          border: `1.5px solid ${item.borderColor ?? item.color}`,
        }}
        aria-hidden
      />
    );
  }
  return (
    <span
      className="mt-1 inline-block h-[3.5px] w-5 shrink-0 rounded-full"
      style={{ background: item.color }}
      aria-hidden
    />
  );
}

/** Compact legend box — right column, or bottom-left under the chart. */
export function ChartLegend({
  items,
  placement = "right",
}: {
  items: ChartLegendItem[];
  placement?: "right" | "bottom";
}) {
  const bottom = placement === "bottom";
  return (
    <aside
      className={
        bottom
          ? "capstone-chart-legend box-border w-full max-w-full self-stretch rounded-none border-2 border-[#15803d] bg-white px-3 py-2"
          : "capstone-chart-legend box-border w-full shrink-0 rounded-none border-2 border-[#15803d] bg-white px-3 py-2 sm:w-48"
      }
      aria-label="Chart legend"
    >
      <p className="border-b-2 border-[#15803d] pb-1 text-[11px] font-black uppercase tracking-[0.16em] text-[#111827]">
        Legend
      </p>
      <ul
        className={
          bottom
            ? "mt-2 flex flex-wrap items-start justify-start gap-x-5 gap-y-1.5"
            : "mt-2 space-y-1.5"
        }
      >
        {items.map((item) => (
          <li key={item.label} className="px-0.5">
            <span className="flex items-start gap-1.5 text-[11px] leading-tight text-[#111827]">
              <LegendMark item={item} />
              <span className="min-w-0 whitespace-pre-line font-medium">
                {item.label}
              </span>
            </span>
          </li>
        ))}
      </ul>
    </aside>
  );
}

/** Chart + legend; optional recommendation sits separate (not in the legend). */
export function ChartWithLegend({
  children,
  items,
  recommendedLabel,
  legendPlacement = "right",
}: {
  children: ReactNode;
  items: ChartLegendItem[];
  /** Shown in its own row under the chart — never inside the legend. */
  recommendedLabel?: string;
  /** `bottom` = left-aligned legend under the graph body. */
  legendPlacement?: "right" | "bottom";
}) {
  const bottom = legendPlacement === "bottom";
  return (
    <div className="mt-2 flex w-full flex-col gap-2">
      <div
        className={
          bottom
            ? "flex w-full flex-col items-stretch gap-2"
            : "relative flex w-full flex-col items-stretch gap-2"
        }
      >
        <div className="w-full min-w-0">{children}</div>
        <ChartLegend items={items} placement="bottom" />
      </div>
      {recommendedLabel ? (
        <p className="capstone-recommended inline-flex w-fit items-center gap-1.5 rounded-md px-2.5 py-1.5 text-sm font-semibold text-[#111827]">
          <RecommendedIcon size="sm" />
          <span className="capstone-recommended__label !tracking-[0.08em]">
            Recommended
          </span>
          <span className="capstone-recommended__value">{recommendedLabel}</span>
        </p>
      ) : null}
    </div>
  );
}

/**
 * Bottom-of-chart conclusion: claim from this chart's own data, plus
 * optional option-compare boxes when the chart shows both options.
 */
export function ChartConclusion({
  result,
  id,
  embedded = false,
  compare,
  label = "Results:",
}: {
  /** Claim grounded in the numbers/marks visible on this chart. */
  result: string;
  id?: string;
  /** When true, sits inside a chart/DAG card (no second outer border). */
  embedded?: boolean;
  /** Optional side-by-side boxes — only when this chart shows both options. */
  compare?: { probe: CapstoneProbe; answer: CapstoneAnswer };
  /** Banner label before the result (default Results:). */
  label?: string;
}) {
  return (
    <div
      id={id}
      className={
        embedded
          ? "mt-4 overflow-hidden rounded-md text-left"
          : "mt-4 scroll-mt-8 overflow-hidden rounded-md text-left"
      }
    >
      <h3 className="px-4 py-3.5 text-sm font-bold leading-snug !text-[#0a0a0a] sm:text-base">
        <span className="mr-1.5 !text-[#0a0a0a]">{label} </span>
        <span className="font-semibold !text-[#0a0a0a] whitespace-pre-line">
          {result}
        </span>
      </h3>
      {compare ? (
        <div className="border-t border-[#0a0a0a]/20 px-4 py-3">
          <OptionCompareBoxes probe={compare.probe} answer={compare.answer} />
        </div>
      ) : null}
    </div>
  );
}

/** @deprecated Use ChartConclusion — kept so older imports keep working. */
export const ChartResultHeader = ChartConclusion;

/** Short title above a chart SVG: what this chart is for. */
export function ChartTitle({ children }: { children: ReactNode }) {
  return (
    <h3 className="mb-3 whitespace-pre-line border-b-4 border-[#0a0a0a] bg-transparent px-1 py-2 text-base font-extrabold tracking-[0.01em] !text-[#0a0a0a] sm:text-lg">
      {children}
    </h3>
  );
}

/** Full recommendation blurb from the graded answer (collective outcomes). */
export function collectiveResultLine(
  probe: CapstoneProbe,
  answer: CapstoneAnswer
): string {
  return resultBits(probe, answer).resultLine;
}

export function ChartResultBanner({
  probe,
  answer,
}: {
  probe: CapstoneProbe;
  answer: CapstoneAnswer;
}) {
  const {
    choice,
    unit,
    reader,
    typical,
    low,
    high,
    shortIn100,
    recommendation,
    uncertaintyParas,
  } = resultBits(probe, answer);

  return (
    <div className="mt-3 capstone-chart px-4 py-3 text-[#0b2545] shadow-sm">
      <h3 className="text-base font-extrabold tracking-[0.02em] !text-[#0a0a0a] sm:text-lg">
        Recommendation: {reader} should choose {choice.label}
      </h3>
      <p className="mt-2 text-sm text-[#1e293b]">{recommendation}</p>
      <p className="mt-2 text-sm">
        <span className="font-bold">Result:</span> typical{" "}
        <strong>{typical.toLocaleString("en-US")}</strong> {unit}; likely{" "}
        <strong>{low.toLocaleString("en-US")}</strong>–
        <strong>{high.toLocaleString("en-US")}</strong>; chance of falling short{" "}
        <strong>{shortIn100} in 100</strong>.
      </p>
      <div className="mt-1 space-y-2 text-sm text-[#334155]">
        {uncertaintyParas.map((para) => (
          <p key={para.slice(0, 48)}>{para}</p>
        ))}
      </div>
    </div>
  );
}
