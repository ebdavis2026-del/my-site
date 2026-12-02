import { ComingSoon } from "@/components/ComingSoon";
import { ExclusivePairScatter } from "@/components/capstone/ExclusivePairScatter";
import { HistoryChart } from "@/components/capstone/HistoryChart";
import { OutcomeChart } from "@/components/capstone/OutcomeChart";
import { CompareAndRecommendChart, RecommendationQuarterChart } from "@/components/capstone/RecommendationQuarterChart";
import { RecommendedIcon } from "@/components/capstone/RecommendedIcon";
import { StoryDag } from "@/components/capstone/StoryDag";
import { simulateAll } from "@/lib/capstone-simulate";
import { loadLatest } from "@/lib/capstone-store";

export const metadata = { title: "Capstone: staffing decision" };

export const dynamic = "force-dynamic";

/** Marker only — draft prose below stays until you replace it with your own words. */
function YourWordsSlot({ section }: { section: string }) {
  return (
    <p
      data-capstone-placeholder={section}
      className="mt-3 max-w-prose rounded border border-dashed border-[#b45309] px-3 py-1.5 text-xs font-bold uppercase tracking-[0.12em] text-[#92400e]"
    >
      [YOUR WORDS: {section}] - draft below; replace with your sentences when
      ready
    </p>
  );
}

export default async function CapstonePage() {
  const latest = await loadLatest();
  // Fixed en-US formatting (avoid locale hydration mismatch).
  const reportDate = new Intl.DateTimeFormat("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
    timeZone: "UTC",
  }).format(new Date());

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
  const narrative = probe.scenario.narrative
    .replace(
      /Which shop should he work at\??/,
      "The question is which shop should he work at.",
    )
    .replace(/shop:\s*whether/i, "shop, whether");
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

  const maxShortIn100 = Math.round(probe.limit.maxChance * 100);
  const periodDays = Number(probe.scenario.params.periodLength) || 60;
  const runCount = Number(probe.scenario.params.runs) || 10_000;
  const recommendation =
    `${reader} should choose ${choice.label}. That path keeps the chance of ` +
    `falling short at about ${shortIn100} in 100 runs, inside the allowed limit, ` +
    `with a typical result near ${typical.toLocaleString("en-US")} ${unit}, ` +
    `with a likely range from ${low.toLocaleString("en-US")} to ` +
    `${high.toLocaleString("en-US")}. ` +
    `It falls short about ${shortIn100} times in 100, inside the allowed ` +
    `limit of ${maxShortIn100} in 100, so it meets the requirement and is ` +
    `the safe pick.`;

  const otherComparison =
    `${other.label} is the other path. Its typical result is about ` +
    `${otherTypical.toLocaleString("en-US")} ${unit}, with a likely range from ` +
    `${otherLow.toLocaleString("en-US")} to ${otherHigh.toLocaleString("en-US")}. ` +
    `It falls short about ${otherShortIn100} times in 100, above the allowed ` +
    `limit of ${maxShortIn100} in 100, so it is not ` +
    `the safe pick even when its typical looks competitive.`;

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
  const s1WithNode = nodeMean("avg-shop-1-with");
  const s1WithoutNode = nodeMean("avg-shop-1-without");
  const s2WithNode = nodeMean("avg-shop-2-with");
  const s2WithoutNode = nodeMean("avg-shop-2-without");
  const s1WithAvg = s1WithNode.mean;
  const s1WithoutAvg = s1WithoutNode.mean;
  const s2WithAvg = s2WithNode.mean;
  const s2WithoutAvg = s2WithoutNode.mean;
  const shop1Day =
    s1WithAvg != null && s2WithoutAvg != null
      ? s1WithAvg + s2WithoutAvg
      : null;
  const shop2Day =
    s2WithAvg != null && s1WithoutAvg != null
      ? s2WithAvg + s1WithoutAvg
      : null;
  const shop1Quarter =
    shop1Day != null ? Math.round(shop1Day * periodDays) : null;
  const shop2Quarter =
    shop2Day != null ? Math.round(shop2Day * periodDays) : null;
  const quota = probe.limit.atLeast;

  /** Median of past cars for one staffing group (shop × Patrick). */
  const historyMedian = (shop: number, patrick: number) => {
    const vals = probe.history
      .filter(
        (row) => Number(row.shop) === shop && Number(row.patrick) === patrick,
      )
      .map((row) => Number(row.cars))
      .filter((n) => Number.isFinite(n))
      .sort((a, b) => a - b);
    if (vals.length === 0) return null;
    const mid = Math.floor(vals.length / 2);
    return vals.length % 2 === 1
      ? vals[mid]
      : (vals[mid - 1] + vals[mid]) / 2;
  };
  const m1With = historyMedian(1, 1);
  const m1Without = historyMedian(1, 0);
  const m2With = historyMedian(2, 1);
  const m2Without = historyMedian(2, 0);
  const medShop1Day =
    m1With != null && m2Without != null ? m1With + m2Without : null;
  const medShop2Day =
    m2With != null && m1Without != null ? m2With + m1Without : null;
  const medShop1Quarter =
    medShop1Day != null ? Math.round(medShop1Day) * periodDays : null;
  const medShop2Quarter =
    medShop2Day != null ? Math.round(medShop2Day) * periodDays : null;
  const countFor = (shop: number, patrick: number) =>
    probe.history.filter(
      (row) => Number(row.shop) === shop && Number(row.patrick) === patrick,
    ).length;
  const c1With = countFor(1, 1);
  const c2Without = countFor(2, 0);
  const c2With = countFor(2, 1);
  const c1Without = countFor(1, 0);
  const fmtWhole = (n: number) => Math.round(n).toLocaleString("en-US");

  return (
    <main className="floral-shade-light mx-auto my-8 max-w-3xl rounded-xl border-[3px] border-[#1f2937] px-6 py-4 shadow-sm">
      <p className="border-b-2 border-[#1f2937] pb-2 text-left text-2xl font-extrabold">
        Capstone Report - Analysis of Patrick&apos;s Two Repair Shops
      </p>
      <h2 className="mt-4 pb-2 text-lg font-extrabold uppercase tracking-[0.04em] text-[#0b2545]">
        The Recommendation
      </h2>
        <div className="mt-3 max-w-prose">
          <div data-capstone="recommendation" className="space-y-1">
            <p className="text-base leading-none text-[#1f2937]">
              Patrick owns two auto repair shops, Shop 1 and Shop 2. Next quarter Patrick will have 60 working days and he is expected to work every day. Patrick will need both shops together to fix at least 3,660 cars in the next quarter to meet his quota. Patrick can only be at one shop at a time and whether he is there or not impacts the performance of each shop, he can only accept falling short of 1 quarter in 10.
            </p>
            <p className="text-base leading-none text-[#1f2937]">
              Based on the analysis below, I recommend that Patrick choose Shop 1 for three reasons. The first reason is Patrick working at Shop 1 and while away from shop 2 has enabled him to meet the run total required. Secondly on average per shop Patrick met his quota based on the ranges of the runs per quarter for each shop. Thirdly, the median performance and the average performance for shop 1 was higher than shop 2. Also, as a part of the analysis the DAG recipe will clarify the path that is needed to arrive at the solution. The analysis in the charts is instrumental in completing our goals.
            </p>
          </div>
        </div>

      <section id="causal-story" className="mt-4">
        <h2 className="border-b-2 border-[#1f2937] pb-2 text-2xl font-extrabold uppercase tracking-[0.04em] text-[#0b2545]">
          The Causal Story
        </h2>
        <p className="mt-2 max-w-prose text-muted">
          Patrick works at only one shop each day, so choosing Shop 1 means
          Patrick is present at Shop 1, so he is not present at Shop 2. This is
          the same in reverse should he choose to work at Shop 2. This enables
          both shops to fix cars each day. The goal is, given that there are{" "}
          {periodDays} days in a quarter, when he chooses a shop he chooses to
          work in each day, what selection will enable the quota of{" "}
          {probe.limit.atLeast.toLocaleString("en-US")} car repairs to occur by
          the end of the quarter.
        </p>
        <StoryDag probe={probe} answer={answer} />
      </section>

      <section id="histograms" className="mt-4 scroll-mt-8">
        <h2 className="border-b-2 border-[#1f2937] pb-2 text-2xl font-extrabold uppercase tracking-[0.04em] text-[#0b2545]">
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

      <section id="cars-fixed" className="mt-4">
        <RecommendationQuarterChart probe={probe} answer={answer} />
      </section>

      <section className="mt-4">
        <h2 className="border-b-2 border-[#1f2937] pb-2 text-2xl font-extrabold uppercase tracking-[0.04em] text-[#0b2545]">
          History and Exclusive Scenarios
        </h2>
        <HistoryChart probe={probe} answer={answer} />
        <ExclusivePairScatter probe={probe} answer={answer} />
      </section>


      <section className="mt-4">
        <CompareAndRecommendChart probe={probe} answer={answer} />
      </section>

    </main>
  );
}
