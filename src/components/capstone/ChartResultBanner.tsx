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
  const typical = Math.round(chosen.typical);
  const otherTypical = Math.round(otherOut.typical);
  const low = Math.round(chosen.low);
  const high = Math.round(chosen.high);
  const otherLow = Math.round(otherOut.low);
  const otherHigh = Math.round(otherOut.high);

  const recommendation =
    `${reader} should choose ${choice.label}. That path keeps the chance of ` +
    `falling short at about ${shortIn100} in 100 runs, inside the allowed limit, ` +
    `with a typical result near ${typical.toLocaleString("en-US")} ${unit}.`;

  const uncertainty =
    `Across about 10,000 possible quarters, the likely band for ${choice.label} ` +
    `runs from ${low.toLocaleString("en-US")} to ${high.toLocaleString("en-US")} ${unit}. ` +
    `It beats ${other.label} in about ${beatsIn100} of 100 paired runs. ` +
    `${other.label} falls short about ${otherShortIn100} times in 100, which is above the limit.`;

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
    uncertainty,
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
          <span className="ml-2 text-sm font-semibold text-[#1d4ed8]/70">
            {unit} typical
          </span>
        </p>
        <p className="mt-1 text-sm leading-snug text-[#1e40af]/80">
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
  /** Soft blue highlight when this mark is the recommended choice. */
  recommended?: boolean;
};

function LegendMark({ item }: { item: ChartLegendItem }) {
  const mark = item.mark ?? "solid";
  if (mark === "dashed") {
    return (
      <span
        className="mt-1 inline-block h-[2px] w-3 shrink-0"
        style={{
          backgroundImage: `repeating-linear-gradient(90deg, ${item.color} 0 3px, transparent 3px 5px)`,
          backgroundColor: "transparent",
        }}
        aria-hidden
      />
    );
  }
  if (mark === "dot") {
    return (
      <span
        className="mt-0.5 inline-block h-2 w-2 shrink-0 rounded-full"
        style={{
          background: item.color,
          boxShadow: item.borderColor
            ? `inset 0 0 0 1px ${item.borderColor}`
            : undefined,
        }}
        aria-hidden
      />
    );
  }
  if (mark === "swatch") {
    return (
      <span
        className="mt-0.5 inline-block h-2.5 w-2.5 shrink-0 rounded-[2px]"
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
      className="mt-1 inline-block h-[3px] w-3 shrink-0 rounded-full"
      style={{ background: item.color }}
      aria-hidden
    />
  );
}

/** Compact legend in a small box (sits to the right of the chart). */
export function ChartLegend({ items }: { items: ChartLegendItem[] }) {
  return (
    <aside
      className="capstone-chart-legend w-full shrink-0 rounded px-2.5 py-2 sm:w-[9.5rem]"
      aria-label="Chart legend"
    >
      <p className="text-[9px] font-bold uppercase tracking-[0.12em] text-[#64748b]">
        Legend
      </p>
      <ul className="mt-1.5 space-y-1.5">
        {items.map((item) => (
          <li
            key={item.label}
            className={
              item.recommended
                ? "capstone-recommended rounded px-1.5 py-1"
                : "px-0.5"
            }
          >
            <span className="flex items-start gap-1.5 text-[10px] leading-snug text-[#334155]">
              <LegendMark item={item} />
              <span className="min-w-0">
                <span
                  className={
                    item.recommended
                      ? "capstone-recommended__value font-semibold"
                      : "font-medium"
                  }
                >
                  {item.label}
                </span>
                {item.recommended ? (
                  <span className="mt-1 inline-flex items-center gap-1">
                    <RecommendedIcon size="sm" />
                    <span className="capstone-recommended__chip !px-1.5 !py-0 !text-[8px]">
                      Pick
                    </span>
                  </span>
                ) : null}
              </span>
            </span>
          </li>
        ))}
      </ul>
    </aside>
  );
}

/** Chart on the left, compact legend box on the right (stacks on small screens). */
export function ChartWithLegend({
  children,
  items,
}: {
  children: ReactNode;
  items: ChartLegendItem[];
}) {
  return (
    <div className="mt-2 flex flex-col gap-2 sm:flex-row sm:items-start sm:gap-3">
      <div className="min-w-0 flex-1">{children}</div>
      <ChartLegend items={items} />
    </div>
  );
}

/**
 * Slide-style result for one chart: "Result:" + a claim from that chart's
 * own data. Pass compare only when this chart's data supports the full
 * option comparison (e.g. outcome histograms).
 */
export function ChartResultHeader({
  result,
  id,
  embedded = false,
  compare,
}: {
  /** Claim grounded in the numbers/marks visible on this chart. */
  result: string;
  id?: string;
  /** When true, sits inside a chart/DAG card (no second outer border). */
  embedded?: boolean;
  /** Optional side-by-side boxes — only when this chart shows both options. */
  compare?: { probe: CapstoneProbe; answer: CapstoneAnswer };
}) {
  return (
    <div
      id={id}
      className={
        embedded
          ? "mb-4 border-b border-[#0b2545] pb-4 text-left"
          : "mb-4 scroll-mt-8 capstone-chart px-5 py-4 text-left shadow-sm"
      }
    >
      <h3 className="text-lg font-bold leading-snug text-[#0b2545] sm:text-xl">
        <span className="mr-1.5">Result:</span>
        <span className="font-semibold text-[#1e293b]">{result}</span>
      </h3>
      {compare ? (
        <div className="mt-4">
          <OptionCompareBoxes probe={compare.probe} answer={compare.answer} />
        </div>
      ) : null}
    </div>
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
    uncertainty,
  } = resultBits(probe, answer);

  return (
    <div className="mt-3 capstone-chart px-4 py-3 text-[#0b2545] shadow-sm">
      <p className="text-base font-bold">
        Recommendation: {reader} should choose {choice.label}
      </p>
      <p className="mt-2 text-sm text-[#1e293b]">{recommendation}</p>
      <p className="mt-2 text-sm">
        <span className="font-bold">Result:</span> typical{" "}
        <strong>{typical.toLocaleString("en-US")}</strong> {unit}; likely{" "}
        <strong>{low.toLocaleString("en-US")}</strong>–
        <strong>{high.toLocaleString("en-US")}</strong>; chance of falling short{" "}
        <strong>{shortIn100} in 100</strong>.
      </p>
      <p className="mt-1 text-sm text-[#334155]">{uncertainty}</p>
      {answer.reasoning ? (
        <p className="mt-2 text-sm text-[#334155]">{answer.reasoning}</p>
      ) : null}
    </div>
  );
}
