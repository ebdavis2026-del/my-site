import type { CapstoneAnswer, CapstoneProbe } from "@/lib/capstone-helpers";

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
    <div className="mb-4 grid gap-3 sm:grid-cols-2">
      <div className="rounded-lg border-2 border-[#0f766e] bg-[#ecfdf5] px-4 py-3 text-left">
        <p className="text-xs font-semibold uppercase tracking-wide text-[#0f766e]">
          Recommended — {choice.label}
        </p>
        <p className="mt-1 text-2xl font-bold text-[#065f46]">
          {typical.toLocaleString("en-US")}
          <span className="ml-1 text-sm font-medium text-[#047857]">
            {unit} typical
          </span>
        </p>
        <p className="mt-1 text-sm text-[#065f46]">
          Likely {low.toLocaleString("en-US")}–{high.toLocaleString("en-US")} ·
          falls short {shortIn100} in 100 · beats {other.label} in {beatsIn100} of
          100
        </p>
      </div>
      <div className="rounded-lg border border-[#cbd5e1] bg-[#f8fafc] px-4 py-3 text-left">
        <p className="text-xs font-semibold uppercase tracking-wide text-[#64748b]">
          Other option — {other.label}
        </p>
        <p className="mt-1 text-2xl font-bold text-[#0f172a]">
          {otherTypical.toLocaleString("en-US")}
          <span className="ml-1 text-sm font-medium text-[#64748b]">
            {unit} typical
          </span>
        </p>
        <p className="mt-1 text-sm text-[#475569]">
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

/** Centered result line as the chart header, then option boxes. */
export function ChartResultHeader({
  probe,
  answer,
}: {
  probe: CapstoneProbe;
  answer: CapstoneAnswer;
}) {
  const { typical, unit, low, high, shortIn100, other, otherShortIn100 } =
    resultBits(probe, answer);

  return (
    <div className="mb-4 text-center">
      <h3 className="mx-auto max-w-3xl text-center text-xl font-bold leading-snug text-[#0b2545]">
        Result: typical {typical.toLocaleString("en-US")} {unit}; likely{" "}
        {low.toLocaleString("en-US")}–{high.toLocaleString("en-US")}; chance of
        falling short {shortIn100} in 100
        {other ? ` (${other.label}: ${otherShortIn100} in 100)` : ""}
      </h3>
      <div className="mt-3 text-left">
        <OptionCompareBoxes probe={probe} answer={answer} />
      </div>
    </div>
  );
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
    <div className="mt-3 rounded-lg border-2 border-[#0f766e] bg-[#ecfdf5] px-4 py-3 text-[#065f46]">
      <p className="text-base font-bold">
        Recommendation: {reader} should choose {choice.label}
      </p>
      <p className="mt-2 text-sm">{recommendation}</p>
      <p className="mt-1 text-sm">
        Result: typical{" "}
        <strong>{typical.toLocaleString("en-US")}</strong> {unit}; likely{" "}
        <strong>{low.toLocaleString("en-US")}</strong>–
        <strong>{high.toLocaleString("en-US")}</strong>; chance of falling short{" "}
        <strong>{shortIn100} in 100</strong>.
      </p>
      <p className="mt-1 text-sm text-[#047857]">{uncertainty}</p>
      {answer.reasoning ? (
        <p className="mt-2 text-sm text-[#047857]">{answer.reasoning}</p>
      ) : null}
    </div>
  );
}
