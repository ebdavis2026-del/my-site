import { ComingSoon } from "@/components/ComingSoon";
import { HistoryChart } from "@/components/capstone/HistoryChart";
import { OutcomeChart } from "@/components/capstone/OutcomeChart";
import { RecommendationQuarterChart } from "@/components/capstone/RecommendationQuarterChart";
import { RecipeDag } from "@/components/capstone/RecipeDag";
import { StoryDag } from "@/components/capstone/StoryDag";
import { simulateAll } from "@/lib/capstone-simulate";
import { loadLatest } from "@/lib/capstone-store";

export const metadata = { title: "Capstone — staffing decision" };

export const dynamic = "force-dynamic";

export default async function CapstonePage() {
  const latest = await loadLatest();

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

  return (
    <main className="mx-auto max-w-3xl px-6 py-14">
      <p className="text-sm font-semibold uppercase tracking-[0.2em] text-accent">
        Lane 5 · live decision report
      </p>
      <h1 className="mt-3 text-4xl font-bold">
        Choose {choice.label} for {reader}
      </h1>
      <p className="mt-4 max-w-prose text-muted">{probe.scenario.narrative}</p>
      <p className="mt-3 text-sm text-muted">
        Jump to:{" "}
        <a href="#daily-scatter" className="text-accent underline">
          cars fixed per day scatter
        </a>
      </p>

      <section className="mt-10">
        <h2 className="text-2xl font-bold">The recommendation</h2>
        <p data-capstone="recommendation" className="mt-3 max-w-prose text-lg">
          {recommendation}
        </p>
        <p className="mt-3 max-w-prose text-muted">{otherComparison}</p>
        {/* Side-by-side numbers for both shops. Graded data-capstone attrs
            stay only on the recommended column (answer.action). */}
        <div className="mt-4 max-w-xl rounded-md border border-line bg-surface px-3 py-2">
          <p className="text-sm font-semibold text-ink">Graded numbers</p>
          <table className="mt-1 w-full border-collapse text-sm text-ink">
            <thead>
              <tr className="border-b border-line text-left">
                <th scope="col" className="py-1.5 pr-3 font-normal text-muted" />
                <th scope="col" className="py-1.5 pr-3 font-semibold text-accent">
                  {choice.label}
                  <span className="ml-1 font-normal text-muted">(recommended)</span>
                </th>
                <th scope="col" className="py-1.5 font-semibold text-ink">
                  {other.label}
                </th>
              </tr>
            </thead>
            <tbody>
              <tr className="border-b border-line">
                <th scope="row" className="py-1.5 pr-3 text-left font-normal text-muted">
                  option id
                </th>
                <td className="py-1.5 pr-3 font-semibold tabular-nums text-accent">
                  <span data-capstone="action">{answer.action}</span>
                </td>
                <td className="py-1.5 font-semibold tabular-nums">{other.id}</td>
              </tr>
              <tr className="border-b border-line">
                <th scope="row" className="py-1.5 pr-3 text-left font-normal text-muted">
                  typical ({unit})
                </th>
                <td className="py-1.5 pr-3 font-semibold tabular-nums text-accent">
                  <span data-capstone="typical-result">
                    {Math.round(chosen.typical).toLocaleString("en-US")}
                  </span>
                </td>
                <td className="py-1.5 font-semibold tabular-nums">
                  {Math.round(otherOut.typical).toLocaleString("en-US")}
                </td>
              </tr>
              <tr>
                <th scope="row" className="py-1.5 pr-3 text-left font-normal text-muted">
                  chance of falling short
                </th>
                <td className="py-1.5 pr-3 font-semibold tabular-nums text-accent">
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

        <h3
          id="daily-scatter"
          className="mt-8 scroll-mt-8 text-xl font-bold"
        >
          Chart: cars fixed per day (paired scatter)
        </h3>
        <p className="mt-2 max-w-prose text-muted">
          Each day Patrick is at only one shop. Green dots = Shop 1 there +
          Shop 2 not there. Blue dots = Shop 2 there + Shop 1 not there. The
          height is cars fixed that day at both shops combined.
        </p>
        <RecommendationQuarterChart probe={probe} answer={answer} />

        <p data-capstone="uncertainty" className="mt-4 max-w-prose text-muted">
          {uncertainty}
        </p>
        <p className="mt-3 max-w-prose text-muted">{answer.reasoning}</p>
      </section>

      <section className="mt-10">
        <h2 className="text-2xl font-bold">The causal story</h2>
        <p className="mt-2 max-w-prose text-muted">
          The decision is that the owner makes an appearance at one shop per
          day (exclusive). That points to Repair Shop 1 or Repair Shop 2, each
          with its own Cars Repaired Daily path. Both shops still feed the same
          Quota Met → Quarterly Project Met → Revenue Goals Met.
        </p>
        <StoryDag />
      </section>

      <section id="dagitty" className="mt-10 scroll-mt-8">
        <h2 className="text-2xl font-bold">The recipe DAG</h2>
        <p className="mt-2 max-w-prose text-muted">
          One box per node and one arrow per edge — not an indented list. A
          list puts each line under one parent, but some nodes have two.
          Patrick&apos;s quarter total adds up two shops: Shop 1&apos;s days
          with him and Shop 2&apos;s days without him. In a list, that total
          sits under Shop 1 only, and Shop 2 looks like it does not matter.
          The drawing shows both arrows. Backup:{" "}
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
        <RecipeDag probe={probe} answer={answer} />
      </section>

      <section className="mt-10">
        <h2 className="text-2xl font-bold">
          Chart 1: cars fixed by day (history)
        </h2>
        <p className="mt-2 max-w-prose text-muted">
          {probe.limit.plain} One dot per history row ({probe.history.length}{" "}
          total). Shop 1 and Shop 2 each split into days Patrick was there and
          days he was away. Each column marks its median so you can see where
          the middle of the dots sits.
        </p>
        <HistoryChart probe={probe} />
      </section>

      <section className="mt-10">
        <h2 className="text-2xl font-bold">Chart 2: how the two options compare</h2>
        <p className="mt-2 max-w-prose text-muted">
          Each panel is a histogram of about 10,000 simulated quarters for
          that shop, on the same scale. Pink bars fall short of the floor.
          The red dashed line is {probe.limit.atLeast.toLocaleString("en-US")}{" "}
          {unit}.
        </p>
        <OutcomeChart probe={probe} answer={answer} series={fullSeries} />
      </section>

    </main>
  );
}
