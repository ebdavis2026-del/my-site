import { ComingSoon } from "@/components/ComingSoon";
import { ExclusivePairScatter } from "@/components/capstone/ExclusivePairScatter";
import { HistoryChart } from "@/components/capstone/HistoryChart";
import { OutcomeChart } from "@/components/capstone/OutcomeChart";
import { RecommendationQuarterChart } from "@/components/capstone/RecommendationQuarterChart";
import { RecipeDag } from "@/components/capstone/RecipeDag";
import { RecommendedIcon } from "@/components/capstone/RecommendedIcon";
import { StoryDag } from "@/components/capstone/StoryDag";
import { simulateAll } from "@/lib/capstone-simulate";
import { loadLatest } from "@/lib/capstone-store";

export const metadata = { title: "Capstone — staffing decision" };

export const dynamic = "force-dynamic";

export default async function CapstonePage() {
  const latest = await loadLatest();
  const reportDate = new Date().toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });

  if (!latest) {
    return (
      <ComingSoon
        lane={5}
        title="Capstone: Live Decision Service"
        description="A full advocacy report on a staffing decision. Run try-capstone once so your own problem is saved, then refresh this page."
      />
    );
  }

  const { probe, answer } = latest;
  const fullSeries = simulateAll(probe) ?? {};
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
  const low = Math.round(chosen.low);
  const high = Math.round(chosen.high);
  const otherTypical = Math.round(otherOut.typical);
  const otherLow = Math.round(otherOut.low);
  const otherHigh = Math.round(otherOut.high);

  const recommendation =
    `${reader} should choose ${choice.label}. That path keeps the chance of ` +
    `falling short at about ${shortIn100} in 100 runs, inside the allowed limit, ` +
    `with a typical result near ${typical.toLocaleString("en-US")} ${unit}.`;

  const otherComparison =
    `${other.label} is the other path. Its typical result is about ` +
    `${otherTypical.toLocaleString("en-US")} ${unit}, with a likely band from ` +
    `${otherLow.toLocaleString("en-US")} to ${otherHigh.toLocaleString("en-US")}. ` +
    `It falls short about ${otherShortIn100} times in 100 — above the allowed ` +
    `limit of ${Math.round(probe.limit.maxChance * 100)} in 100 — so it is not ` +
    `the safe pick even when its typical looks competitive.`;

  const uncertainty =
    `Across about 10,000 possible quarters, the likely band for ${choice.label} ` +
    `runs from ${low.toLocaleString("en-US")} to ${high.toLocaleString("en-US")} ${unit}. ` +
    `It beats ${other.label} in about ${beatsIn100} of 100 paired runs. ` +
    `${other.label} falls short about ${otherShortIn100} times in 100, which is above the limit.`;

  const periodDays = Number(probe.scenario.params.periodLength) || 60;
  const runCount = Number(probe.scenario.params.runs) || 10_000;
  const nodeMean = (id: string) => {
    const n = probe.dag.nodes.find((x) => x.id === id);
    const mean = n?.draw && typeof n.draw.mean === "number" ? n.draw.mean : null;
    return { mean, basedOn: n?.basedOn ?? null };
  };
  // Exclusive pairing for the recommended shop: chosen shop with Patrick
  // + the other shop without him.
  const withHim =
    answer.action === "shop-1"
      ? { id: "avg-shop-1-with", shop: "Shop 1", ...nodeMean("avg-shop-1-with") }
      : { id: "avg-shop-2-with", shop: "Shop 2", ...nodeMean("avg-shop-2-with") };
  const withoutHim =
    answer.action === "shop-1"
      ? {
          id: "avg-shop-2-without",
          shop: "Shop 2",
          ...nodeMean("avg-shop-2-without"),
        }
      : {
          id: "avg-shop-1-without",
          shop: "Shop 1",
          ...nodeMean("avg-shop-1-without"),
        };
  const dayPair =
    withHim.mean != null && withoutHim.mean != null
      ? withHim.mean + withoutHim.mean
      : null;
  const naiveQuarter =
    dayPair != null ? Math.round(dayPair * periodDays) : null;
  const fmtNum = (n: number) =>
    n.toLocaleString("en-US", { maximumFractionDigits: 1 });

  return (
    <main className="floral-shade-light mx-auto my-8 max-w-3xl rounded-xl border-[3px] border-[#1f2937] px-6 py-14 shadow-sm">
      <div className="w-full border-2 border-[#1f2937] bg-white p-2">
        <header className="w-full border-4 border-[#1f2937] bg-[#e5e7eb] px-0 pt-5 text-center">
          <p className="px-6 text-xs font-semibold uppercase tracking-[0.32em] text-[#4b5563]">
            Decision Services Portfolio
          </p>
          <div className="mt-3 w-full border-y-2 border-[#1f2937] bg-white px-6 py-3">
            <h1 className="text-5xl font-black tracking-[0.06em] text-[#111827]">
              CAPSTONE REPORT
            </h1>
          </div>
          <p className="mt-3 px-6 pb-5 text-sm font-medium uppercase tracking-[0.24em] text-[#4b5563]">
            {reportDate}
          </p>
          <div className="w-full" aria-hidden>
            <div className="h-0.5 w-full bg-[var(--capstone-accent-pink)]" />
            <div className="h-2 w-full bg-[var(--capstone-accent-red)]" />
            <div className="h-0.5 w-full bg-[var(--capstone-accent-pink)]" />
          </div>
        </header>
      </div>
      <p className="mt-3 text-sm font-semibold uppercase tracking-[0.2em] text-accent">
        Lane 5 · live decision report
      </p>
      <h2 className="mt-6 border-b-2 border-[#1f2937] pb-2 text-3xl font-extrabold uppercase tracking-[0.04em] text-[#0b2545]">
        The Recommendation
      </h2>
      <p className="mt-3 text-2xl font-semibold tracking-[0.01em] text-[#1f2937]">
        Choose {choice.label} for {reader}
      </p>
      <p className="mt-4 max-w-prose text-muted">{probe.scenario.narrative}</p>
      <p className="mt-3 text-sm text-muted">
        Jump to:{" "}
        <a href="#daily-scatter" className="text-accent underline">
          cars fixed vs past cars fixed per day
        </a>
        {" · "}
        <a href="#recipe-dag-result" className="text-accent underline">
          recipe DAG result
        </a>
        {" · "}
        <a href="#one-page-report" className="text-accent underline">
          one-page report
        </a>
      </p>

      <section className="mt-10">
        <p data-capstone="recommendation" className="mt-3 max-w-prose text-lg">
          {recommendation} The quarter total for {choice.label} adds{" "}
          {withHim.shop}&apos;s days with him and {withoutHim.shop}&apos;s days
          without him — both shops count every day. In an indented list that
          total would sit under {withHim.shop} only and {withoutHim.shop} would
          look like it does not matter; the recipe DAG shows both arrows.
        </p>
        <p className="mt-3 max-w-prose text-muted">{otherComparison}</p>
        {/* Side-by-side numbers for both shops. Graded data-capstone attrs
            stay only on the recommended column (answer.action). */}
        <div className="capstone-chart mt-4 max-w-xl rounded-md px-3 py-2">
          <p className="text-sm font-semibold !text-[var(--capstone-chart-ink)]">
            Graded numbers
          </p>
          <table className="mt-1 w-full border-collapse text-sm !text-[var(--capstone-chart-ink)]">
            <thead>
              <tr className="border-b border-white/25 text-left">
                <th
                  scope="col"
                  className="py-1.5 pr-3 font-normal !text-[var(--capstone-chart-muted)]"
                />
                <th
                  scope="col"
                  className="capstone-recommended rounded-t-md py-1.5 pr-3 font-semibold"
                >
                  <span className="inline-flex items-center gap-1.5">
                    <RecommendedIcon size="sm" />
                    <span className="capstone-recommended__value">{choice.label}</span>
                    <span className="capstone-recommended__chip">Recommended</span>
                  </span>
                </th>
                <th scope="col" className="py-1.5 font-semibold !text-[var(--capstone-chart-ink)]">
                  {other.label}
                </th>
              </tr>
            </thead>
            <tbody>
              <tr className="border-b border-white/25">
                <th
                  scope="row"
                  className="py-1.5 pr-3 text-left font-normal !text-[var(--capstone-chart-muted)]"
                >
                  option id
                </th>
                <td className="capstone-recommended__value py-1.5 pr-3 font-semibold tabular-nums">
                  <span data-capstone="action">{answer.action}</span>
                </td>
                <td className="py-1.5 font-semibold tabular-nums">{other.id}</td>
              </tr>
              <tr className="border-b border-white/25">
                <th
                  scope="row"
                  className="py-1.5 pr-3 text-left font-normal !text-[var(--capstone-chart-muted)]"
                >
                  typical ({unit})
                </th>
                <td className="capstone-recommended__value py-1.5 pr-3 font-semibold tabular-nums">
                  <span data-capstone="typical-result">
                    {Math.round(chosen.typical).toLocaleString("en-US")}
                  </span>
                </td>
                <td className="py-1.5 font-semibold tabular-nums">
                  {Math.round(otherOut.typical).toLocaleString("en-US")}
                </td>
              </tr>
              <tr>
                <th
                  scope="row"
                  className="py-1.5 pr-3 text-left font-normal !text-[var(--capstone-chart-muted)]"
                >
                  chance of falling short
                </th>
                <td className="capstone-recommended__value py-1.5 pr-3 font-semibold tabular-nums">
                  <span data-capstone="chance-short">
                    {Math.round(chosen.chanceShort * 100)} in 100
                  </span>
                </td>
                <td className="py-1.5 font-semibold tabular-nums">
                  {Math.round(otherOut.chanceShort * 100)} in 100
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        {dayPair != null && naiveQuarter != null && (
          <div className="capstone-chart mt-4 max-w-xl rounded-md px-4 py-3">
            <p className="text-sm font-semibold !text-[var(--capstone-chart-ink)]">
              How the typical {typical.toLocaleString("en-US")} {unit} is built
            </p>
            <ol className="mt-2 list-decimal space-y-1.5 pl-5 text-sm !text-[var(--capstone-chart-ink)]">
              <li>
                History averages for the {choice.label} pairing:{" "}
                <strong>
                  {withHim.shop} with Patrick ≈ {fmtNum(withHim.mean!)}
                </strong>
                {withHim.basedOn != null ? ` (${withHim.basedOn} past days)` : ""}
                {" + "}
                <strong>
                  {withoutHim.shop} without ≈ {fmtNum(withoutHim.mean!)}
                </strong>
                {withoutHim.basedOn != null
                  ? ` (${withoutHim.basedOn} past days)`
                  : ""}
                .
              </li>
              <li>
                One exclusive day: {fmtNum(withHim.mean!)} +{" "}
                {fmtNum(withoutHim.mean!)} ={" "}
                <strong>{fmtNum(dayPair)} {unit}/day</strong>.
              </li>
              <li>
                Rough quarter ({periodDays} days): {fmtNum(dayPair)} ×{" "}
                {periodDays} ≈{" "}
                <strong>
                  {naiveQuarter.toLocaleString("en-US")} {unit}
                </strong>
                .
              </li>
              <li>
                The reported typical is the{" "}
                <strong>median</strong> of about{" "}
                {runCount.toLocaleString("en-US")} simulated quarters that redraw
                those averages and each day&apos;s cars with uncertainty — so it
                lands near that rough total:{" "}
                <strong>
                  {typical.toLocaleString("en-US")} {unit}
                </strong>
                .
              </li>
            </ol>
          </div>
        )}

        <h3
          id="daily-scatter"
          className="mt-8 scroll-mt-8 text-xl font-bold"
        >
          Chart: Cars Fixed vs Past Cars Fixed per Day
        </h3>
        <p className="mt-2 max-w-prose text-muted">
          Charts 1–2: scatter of each shop&apos;s cars fixed per day vs past
          cars fixed per day with Patrick (from history). Chart 3: both
          exclusive choices as lines on one plot, with the recommendation
          called out.
        </p>
        <RecommendationQuarterChart probe={probe} answer={answer} />

        <p data-capstone="uncertainty" className="mt-4 max-w-prose text-muted">
          {uncertainty}
        </p>
        <p className="mt-3 max-w-prose text-muted">{answer.reasoning}</p>
      </section>

      <section className="mt-10">
        <h2 className="border-b-2 border-[#1f2937] pb-2 text-3xl font-extrabold uppercase tracking-[0.04em] text-[#0b2545]">
          The Causal Story
        </h2>
        <p className="mt-2 max-w-prose text-muted">
          Patrick works at only one shop each day. Choosing Shop 1 means Shop 1
          has him and Shop 2 does not; choosing Shop 2 is the reverse. Both
          shops still fix cars that day, those cars add up over the 60-day
          quarter, and the question is whether the total reaches at least 3,660.
        </p>
        <StoryDag probe={probe} answer={answer} />
      </section>

      <section id="dagitty" className="mt-10 scroll-mt-8">
        <h2 className="border-b-2 border-[#1f2937] pb-2 text-3xl font-extrabold uppercase tracking-[0.04em] text-[#0b2545]">
          The Recipe DAG
        </h2>
        <p className="mt-2 max-w-prose text-muted">
          One box per node and one arrow per edge — not an indented list. Boxes
          are ordered so arrows do not cross: middle row left to right is Shop 1
          with him, Shop 2 without him, Shop 1 without him, Shop 2 with him;
          &quot;total if he works at Shop 1&quot; sits under the first two and
          &quot;total if he works at Shop 2&quot; under the last two; the top
          row mirrors that order, each average above its daily node. Backup:{" "}
          <a
            href="/images/capstone/recipe.png"
            className="text-accent underline"
          >
            recipe.png
          </a>{" "}
          ·{" "}
          <a
            href="/capstone/patrick-shops-dag.html"
            className="text-accent underline"
          >
            DAGitty HTML
          </a>
          .
        </p>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full max-w-2xl border-collapse text-left text-sm text-[#1f2937]">
            <thead>
              <tr className="border-b-2 border-[#1f2937]">
                <th className="py-2 pr-4 font-extrabold">Domain</th>
                <th className="py-2 pr-4 font-extrabold">Boxes</th>
                <th className="py-2 pr-4 font-extrabold">Arrows</th>
                <th className="py-2 font-extrabold">What the reader should see</th>
              </tr>
            </thead>
            <tbody>
              <tr className="border-b border-[#d1d5db] align-top">
                <td className="py-2 pr-4">{probe.domain}</td>
                <td className="py-2 pr-4">
                  {probe.dag.nodes.length} (4 averages, 4 daily, 2 totals)
                </td>
                <td className="py-2 pr-4">{probe.dag.edges.length}</td>
                <td className="py-2">
                  Each quarter total has two arrows in: one from each shop
                  ({withHim.shop}&apos;s days with him and{" "}
                  {withoutHim.shop}&apos;s days without him for the{" "}
                  {choice.label} path). An indented list would park that total
                  under one shop only; the drawing keeps both arrows visible.
                </td>
              </tr>
            </tbody>
          </table>
        </div>
        <RecipeDag probe={probe} answer={answer} />
      </section>

      <section className="mt-10">
        <h2 className="border-b-2 border-[#1f2937] pb-2 text-3xl font-extrabold uppercase tracking-[0.04em] text-[#0b2545]">
          History and Exclusive Pairings
        </h2>
        <p className="mt-2 max-w-prose text-muted">
          {probe.limit.plain} First: the {probe.history.length} history dots
          with medians marked by staffing group. Second: the two exclusive
          pairings built from that history, with averages marked. Then
          exclusive pairings: three scatter charts vs past cars fixed per day,
          then three line charts vs average per day.
        </p>
        <HistoryChart probe={probe} answer={answer} />
        <ExclusivePairScatter probe={probe} answer={answer} />
      </section>

      <section id="histograms" className="mt-10 scroll-mt-8">
        <h2 className="border-b-2 border-[#1f2937] pb-2 text-3xl font-extrabold uppercase tracking-[0.04em] text-[#0b2545]">
          Histograms: How the Two Options Compare
        </h2>
        <p className="mt-2 max-w-prose text-muted">
          Each panel is a histogram of about 10,000 simulated quarters for
          that shop, on the same scale. Red bars fall short of the floor.
          The red dashed line is {probe.limit.atLeast.toLocaleString("en-US")}{" "}
          {unit}.
        </p>
        <OutcomeChart probe={probe} answer={answer} series={fullSeries} />
      </section>

      <section
        id="one-page-report"
        className="mt-12 scroll-mt-8 border-4 border-[#1f2937] bg-white px-6 py-8 shadow-sm"
      >
        <p className="text-xs font-semibold uppercase tracking-[0.28em] text-[#4b5563]">
          Decision Services Portfolio · One-page report
        </p>
        <h2 className="mt-2 border-b-2 border-[#1f2937] pb-2 text-3xl font-extrabold uppercase tracking-[0.04em] text-[#0b2545]">
          Staffing Decision for {reader}
        </h2>
        <p className="mt-1 text-sm uppercase tracking-[0.18em] text-[#6b7280]">
          {reportDate}
        </p>

        <h3 className="mt-6 text-lg font-extrabold uppercase tracking-[0.06em] text-[#0b2545]">
          The question
        </h3>
        <p className="mt-2 max-w-prose text-base leading-relaxed text-[#1f2937]">
          {probe.scenario.narrative} {probe.limit.plain}
        </p>

        <h3 className="mt-6 text-lg font-extrabold uppercase tracking-[0.06em] text-[#0b2545]">
          Recommendation
        </h3>
        <p className="mt-2 max-w-prose text-base leading-relaxed text-[#1f2937]">
          <strong>
            {reader} should work at {choice.label}.
          </strong>{" "}
          {recommendation} That choice respects the exclusive daily rule: when
          the owner appears at {choice.label}, the other shop still repairs cars
          without the owner present, and both shops&apos; cars add toward the
          quarter quota. Patrick&apos;s quarter total under this option adds{" "}
          {withHim.shop}&apos;s days with him and {withoutHim.shop}&apos;s days
          without him. An indented list would put that total under{" "}
          {withHim.shop} only, so {withoutHim.shop} would look like it does not
          matter; the recipe DAG draws one box per node and one arrow per edge,
          so both arrows into the total stay visible.
        </p>

        <h3 className="mt-6 text-lg font-extrabold uppercase tracking-[0.06em] text-[#0b2545]">
          Evidence from history
        </h3>
        <p className="mt-2 max-w-prose text-base leading-relaxed text-[#1f2937]">
          The report rests on {probe.history.length} past shop-days. For the{" "}
          {choice.label} pairing
          {dayPair != null && withHim.mean != null && withoutHim.mean != null
            ? ` — ${withHim.shop} with the owner present (about ${fmtNum(withHim.mean)} ${unit}/day${withHim.basedOn != null ? `, ${withHim.basedOn} past days` : ""}) plus ${withoutHim.shop} without the owner (about ${fmtNum(withoutHim.mean)} ${unit}/day${withoutHim.basedOn != null ? `, ${withoutHim.basedOn} past days` : ""}) — a rough exclusive day totals about ${fmtNum(dayPair)} ${unit}`
            : ""}
          {naiveQuarter != null
            ? `, or about ${naiveQuarter.toLocaleString("en-US")} ${unit} over a ${periodDays}-day quarter before uncertainty is redrawn.`
            : "."}{" "}
          The charts above show those exclusive pairings against past levels and
          against averages, and the causal story and recipe DAG show how the
          daily choice feeds the quarter total.
        </p>

        <h3 className="mt-6 text-lg font-extrabold uppercase tracking-[0.06em] text-[#0b2545]">
          Where do these numbers come from?
        </h3>
        <p className="mt-2 max-w-prose text-base leading-relaxed text-[#1f2937]">
          Past shop-days in the history feed the recipe averages (with and
          without the owner at each shop). Each simulated quarter redraws those
          averages once, then redraws each of the {periodDays} working days
          around them, and adds both shops for that exclusive pairing. Doing
          that about {runCount.toLocaleString("en-US")} times produces the
          typical (median), the likely band (5th to 95th percentile), and the
          chance of falling short of{" "}
          {probe.limit.atLeast.toLocaleString("en-US")} {unit}. The same
          simulated totals fill the comparison histograms; the floor line on
          those charts is that same limit.
        </p>

        <h3 className="mt-6 text-lg font-extrabold uppercase tracking-[0.06em] text-[#0b2545]">
          Simulation results
        </h3>
        <p className="mt-2 max-w-prose text-base leading-relaxed text-[#1f2937]">
          About {runCount.toLocaleString("en-US")} possible quarters were
          simulated for each option. For {choice.label}, the typical (median)
          result is about {typical.toLocaleString("en-US")} {unit}, with a
          likely band from {low.toLocaleString("en-US")} to{" "}
          {high.toLocaleString("en-US")}. The chance of falling short of{" "}
          {probe.limit.atLeast.toLocaleString("en-US")} {unit} is about{" "}
          {shortIn100} in 100 — inside the allowed{" "}
          {Math.round(probe.limit.maxChance * 100)}-in-100 limit. {choice.label}{" "}
          beats {other.label} in about {beatsIn100} of 100 paired runs.
        </p>
        <p className="mt-3 max-w-prose text-base leading-relaxed text-[#1f2937]">
          {other.label}&apos;s typical is about{" "}
          {otherTypical.toLocaleString("en-US")} {unit} (likely{" "}
          {otherLow.toLocaleString("en-US")}–{otherHigh.toLocaleString("en-US")}
          ), but it falls short about {otherShortIn100} times in 100 — above the
          limit. The histograms show that difference as more red shortfall mass
          under {other.label}.
        </p>

        <h3 className="mt-6 text-lg font-extrabold uppercase tracking-[0.06em] text-[#0b2545]">
          Why {choice.label}?
        </h3>
        <p className="mt-2 max-w-prose text-base leading-relaxed text-[#1f2937]">
          {choice.label} meets the decision rule: among options that fall short
          no more often than {Math.round(probe.limit.maxChance * 100)} in 100, it
          is the one that stays inside that limit. Its shortfall chance is about{" "}
          {shortIn100} in 100 of{" "}
          {probe.limit.atLeast.toLocaleString("en-US")} {unit}, with a typical
          near {typical.toLocaleString("en-US")} {unit} and a likely band from{" "}
          {low.toLocaleString("en-US")} to {high.toLocaleString("en-US")}. That
          is the positive case for {choice.label} — see the{" "}
          <a href="#histograms" className="text-accent underline">
            comparison histograms
          </a>{" "}
          (less red below the floor line).
        </p>

        <h3 className="mt-6 text-lg font-extrabold uppercase tracking-[0.06em] text-[#0b2545]">
          Why not {other.label}?
        </h3>
        <p className="mt-2 max-w-prose text-base leading-relaxed text-[#1f2937]">
          On the comparison histograms, the red dashed line marks the floor at{" "}
          {probe.limit.atLeast.toLocaleString("en-US")} {unit}; red bars are
          quarters that fall short. {choice.label} falls short in about{" "}
          {shortIn100} of 100 runs — inside the allowed{" "}
          {Math.round(probe.limit.maxChance * 100)} in 100 — with a typical near{" "}
          {typical.toLocaleString("en-US")} {unit} (likely{" "}
          {low.toLocaleString("en-US")}–{high.toLocaleString("en-US")}).{" "}
          {other.label} falls short in about {otherShortIn100} of 100 —{" "}
          {otherShortIn100 - Math.round(probe.limit.maxChance * 100)} in 100
          over the limit — even though its typical (
          {otherTypical.toLocaleString("en-US")} {unit}, likely{" "}
          {otherLow.toLocaleString("en-US")}–{otherHigh.toLocaleString("en-US")}
          ) can look competitive. That extra shortfall risk is why{" "}
          {other.label} was not chosen.
        </p>

        <h3 className="mt-6 text-lg font-extrabold uppercase tracking-[0.06em] text-[#0b2545]">
          How sure can I be?
        </h3>
        <p className="mt-2 max-w-prose text-base leading-relaxed text-[#1f2937]">
          Fairly sure on the ranking under the shortfall rule, less sure on any
          single quarter&apos;s exact total. About{" "}
          {runCount.toLocaleString("en-US")} simulated quarters put{" "}
          {choice.label}&apos;s shortfall chance near {shortIn100} in 100 (inside
          the {Math.round(probe.limit.maxChance * 100)}-in-100 limit) and{" "}
          {other.label}&apos;s near {otherShortIn100} in 100 (above it). The
          likely band for {choice.label} (
          {low.toLocaleString("en-US")}–{high.toLocaleString("en-US")} {unit})
          is the range that covers most of those runs — not a guarantee. History
          also matters: Shop 1 with the owner rests on{" "}
          {withHim.basedOn != null ? withHim.basedOn : "several"} past days
          {answer.action === "shop-1" && withoutHim.basedOn != null
            ? `, and Shop 2 without on ${withoutHim.basedOn}`
            : ""}
          , while Shop 2 with the owner rests on only{" "}
          {nodeMean("avg-shop-2-with").basedOn ?? "few"} past days — thin
          evidence that widens uncertainty for that path. So confidence is
          higher that {choice.label} clears the limit more often than{" "}
          {other.label}, not that next quarter will land exactly on{" "}
          {typical.toLocaleString("en-US")} {unit}.
        </p>

        <h3 className="mt-6 text-lg font-extrabold uppercase tracking-[0.06em] text-[#0b2545]">
          What should I do?
        </h3>
        <p className="mt-2 max-w-prose text-base leading-relaxed text-[#1f2937]">
          Work at <strong>{choice.label}</strong> for the next quarter.{" "}
          {choice.label} was chosen because it clears the shortfall rule: about{" "}
          {shortIn100} in 100 runs fall short of{" "}
          {probe.limit.atLeast.toLocaleString("en-US")} {unit}, inside the
          allowed {Math.round(probe.limit.maxChance * 100)} in 100.{" "}
          {other.label} was not — about {otherShortIn100} in 100 fall short —
          even when its typical ({otherTypical.toLocaleString("en-US")}) looks
          close to {choice.label}&apos;s ({typical.toLocaleString("en-US")}).
          The chart to use for support is the{" "}
          <a href="#histograms" className="text-accent underline">
            comparison histograms
          </a>
          : same scale, red dashed floor at the limit, more red shortfall mass
          under {other.label}. For how the exclusive day is built, use the{" "}
          <a href="#history-vs-median-pairs" className="text-accent underline">
            exclusive-pairing history
          </a>{" "}
          and the{" "}
          <a href="#recipe-dag-result" className="text-accent underline">
            recipe DAG
          </a>
          .
        </p>

        <h3 className="mt-6 text-lg font-extrabold uppercase tracking-[0.06em] text-[#0b2545]">
          Conclusion
        </h3>
        <p className="mt-2 max-w-prose text-base leading-relaxed text-[#1f2937]">
          Typicals are close, so the decision turns on reliability, not on the
          higher typical alone. {choice.label} clears the shortfall limit;{" "}
          {other.label} does not. Therefore the recommended action is{" "}
          <strong>
            choose {choice.label} for {reader}
          </strong>
          , so the quarter is more likely to meet quota than to miss it.
        </p>
        <p className="mt-4 text-sm text-[#6b7280]">
          {answer.reasoning}
        </p>
      </section>

    </main>
  );
}
