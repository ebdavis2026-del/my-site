import { ComingSoon } from "@/components/ComingSoon";
import { ExclusivePairScatter } from "@/components/capstone/ExclusivePairScatter";
import { PairingScatterChart } from "@/components/capstone/PairingScatterChart";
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

  /** Exhibit notes displayed under all graphs, in order. */
  const exhibitHistoryMean = (shop: number, patrick: number) => {
    const vals = probe.history
      .filter((row) => Number(row.shop) === shop && Number(row.patrick) === patrick)
      .map((row) => Number(row.cars))
      .filter((n) => Number.isFinite(n));
    return vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : null;
  };
  const fmtDay = (v: number | null) =>
    v == null ? "—" : v.toLocaleString("en-US", { maximumFractionDigits: 1 });
  const md1With = historyMedian(1, 1);
  const md1Without = historyMedian(1, 0);
  const md2With = historyMedian(2, 1);
  const md2Without = historyMedian(2, 0);
  const mn1With = exhibitHistoryMean(1, 1);
  const mn1Without = exhibitHistoryMean(1, 0);
  const mn2With = exhibitHistoryMean(2, 1);
  const mn2Without = exhibitHistoryMean(2, 0);
  const ex2Day1 = md1With != null && md2Without != null ? md1With + md2Without : null;
  const ex2Day2 = md2With != null && md1Without != null ? md2With + md1Without : null;
  const ex3Day1 = mn1With != null && mn2Without != null ? mn1With + mn2Without : null;
  const ex3Day2 = mn2With != null && mn1Without != null ? mn2With + mn1Without : null;
  const ex5Day1 =
    mn1With != null && mn2Without != null
      ? Math.round(mn1With) + Math.round(mn2Without)
      : null;
  const ex5Day2 =
    mn2With != null && mn1Without != null
      ? Math.round(mn2With) + Math.round(mn1Without)
      : null;
  const histCount = Number(probe.history.length);
  const exhibitNotes = [
    "Medians - - Exhibit 1: Shop 1 Patrick there 37 + Shop 2 Patrick away 26 cars fixed per day (37 + 26 = 63); Shop 2 Patrick there 32.5 + Shop 1 Patrick away 34 cars fixed per day (32.5 + 34 = 66.5) -- Averages: Shop 1 Patrick there 37 + Shop 2 Patrick away 27.7 cars fixed per day (37 + 27.7 = 64.7); Shop 2 Patrick there 32.5 + Shop 1 Patrick away 32.6 cars fixed per day (32.5 + 32.6 = 65.1) -- Past Days: Shop 1 Patrick there 25 days; Shop 1 Patrick away 37 days; Shop 2 Patrick there 2 days; Shop 2 Patrick away 31 days (95 past days). History in one view \u2014 median (black) and average (orange dashed) agree so the centre is robust. Averages are combined in exclusive pairings \u2014 Shop 1 with Patrick + Shop 2 without Patrick, and vice versa \u2014 because Patrick can only be at one shop at a time. Rough quarter (medians) Shop 1 Choice \u2248 3,780 (37 + 26 = 63 \u00d7 60 = 3,780) vs Shop 2 Choice \u2248 3,990 (32.5 + 34 = 66.5 \u00d7 60 = 3,990) \u2014 both clear 3,660, so the shortfall rule decides.",
    "Past Fixes - - Exhibit 2: Shop 1 Choice is Shop 1 with Patrick there (37 average cars by day) + Shop 2 with Patrick away (27.7 average cars by day) = 37 + 27.7 = 64.7 car fixes per day for both shops combined. Also Shop 2 Choice is Shop 2 with Patrick there (32.5 average cars by day) + Shop 1 with Patrick away (32.6 average by day) = 32.5 + 32.6 = 65.1 car fixes per day for both shops combined. Recommendation favors the option that stays inside the shortfall limit (typical near 3,880 cars fixed over a full quarter).",
    "Scatter Diagram - - Exhibit 3: Shop 1 with Patrick there 37 + Shop 2 with Patrick away 27.7 = 64.7 cars fixed per day, 64.7 x 60 = 3,882; Shop 2 with Patrick there 32.5 + Shop 1 with Patrick away 32.6 = 65.1 cars fixed per day, 65.1 x 60 = 3,906 (from 95 past days; graph labels are rounded to whole cars: 37 + 28 = 65 and 33 + 33 = 66).",
    "Medians - - Exhibit 4: Your days add the most cars at Shop 2; Shop 1 gains the least \u2014 Shop 1 median Patrick there 37 minus Patrick away 34 = +3 cars that day; Shop 2 median Patrick there 32.5 minus Patrick away 26 = +6.5 cars that day (Shop 2 Patrick there from only 2 past days). Gain alone does not pick the shop: Shop 1 baseline is higher (37 vs 32.5), so Shop 1 Choice still wins on total and shortfall (about 5 in 100 short vs 18 in 100).",
    "Histograms - - Exhibit 5: The red dashed line is the 3,660 cars fixed floor. Shop 1 has less mass left of that line (about 5 in 100 short) than Shop 2 (about 18 in 100). Shop 1 also sits farther right overall and beats Shop 2 in about 46 of 100 paired quarters \u2014 so the graph supports choosing Shop 1.",
  ];

  return (
    <main className="floral-shade-light mx-auto my-8 max-w-5xl rounded-none border-2 border-[#15803d] bg-white px-6 py-4 shadow-none">
      <header className="pb-2 text-center">
        <p className="text-[11px] font-bold uppercase tracking-[0.28em] text-[#475569]">Capstone Report</p>
        <h1 className="mx-auto mt-1 max-w-2xl text-[26px] font-extrabold leading-tight text-[#0b2545]">Analysis of Patrick&apos;s Two Repair Shops</h1>
        <p className="mt-1 text-[12px] font-semibold tracking-[0.08em] text-[#334155]">Ebony Davis <span className="mx-1 text-[#94a3b8]">·</span> {reportDate}</p>
        <div className="mx-auto mt-2 h-[3px] w-full bg-[#0b2545]" />
        <div className="mx-auto mt-[2px] h-[1px] w-full bg-[#0b2545]" />
      </header>
        <article data-capstone="recommendation" className="mt-2">
          <h2 className="mt-3 border-b border-[#0b2545] pb-1 text-[14px] font-extrabold uppercase tracking-[0.06em] text-[#0b2545]">1. Introduction</h2>
          <div className="mt-1.5 space-y-1.5">
            <p className="text-justify text-[13px] leading-[16px] text-[#1f2937]">
              In the problem presented for the capstone assignment Patrick owns two auto repair shops, Shop 1 and Shop 2. Next quarter, Patrick will have 60 working days, and he is expected to work every day. Patrick will need both shops to produce repairs at the same time to fix at least 3,660 cars in the next quarter to meet his quota. Patrick can only be at one shop at a time and whether he works at a specific shop or not impacts the performance of each shop, he can only accept falling short of 1 out of quarter in 100 to meet this goal.
            </p>
          </div>
          <h2 className="mt-3 border-b border-[#0b2545] pb-1 text-[14px] font-extrabold uppercase tracking-[0.06em] text-[#0b2545]">2. The Recommendation</h2>
          <div className="mt-1.5 space-y-1.5">
            <p className="text-justify text-[13px] leading-[16px] text-[#1f2937]">
              Based on the analysis below, I recommend that Patrick choose Shop 1 (<span data-capstone="action">{answer.action}</span>) for three reasons. The first reason is because if Patrick works at Shop 1 and while being away from shop 2, he will meet the run total required. Secondly, the Shop 1 baseline is higher at both median and average (Patrick-there median 37 and average 37), even though Patrick&apos;s gain from being there is larger at Shop 2 (Exhibit 4: Shop 2 +6.5 vs Shop 1 +3.0). Thirdly, Patrick&apos;s DAG path will allow him to meet his established goals by the end of the quarter. This is supported with the Shop 1 Choice (or path) outlined in the DAG.
            </p>
          </div>
          <h2 className="mt-3 border-b border-[#0b2545] pb-1 text-[14px] font-extrabold uppercase tracking-[0.06em] text-[#0b2545]">3. The Causal Story</h2>
          <div className="mt-1.5 space-y-1.5">
            <p className="text-justify text-[13px] leading-[16px] text-[#1f2937]">
              However, when we consider the causal story, has to choose to work at one shop and not be present at the other shop. Yet, he has to use both shops to meet his quota. The goal is to work all 60 of the days in each quarter, meet the quota of 3,660 car repairs and meet not more than 10 in 100 per quarters. Shop 1 meets the decision rule: among options that fall short, no more than 10 in 100, it is the one that stays inside that limit. Shop 1 is the better choice because it falls short only about 5 in 100 times versus Shop 2&apos;s about 18 in 100 (Exhibit 5), not because its typical is closest to the quota.
            </p>
          </div>
          <h2 className="mt-3 border-b border-[#0b2545] pb-1 text-[14px] font-extrabold uppercase tracking-[0.06em] text-[#0b2545]">4. Analysis</h2>
          <div className="mt-1.5 space-y-6">
            <p className="text-justify text-[13px] leading-[16px] text-[#1f2937]">
              Shop 1 meets the decision rule and stays inside that limit of 3,660 cars fixed, with a typical near <span data-capstone="typical-result">{Math.round(chosen.typical).toLocaleString("en-US")}</span> cars fixed Shop 1 rough estimate from its mean is 64.7 per day × 60 days = 3,882 and a likely range of approximately 3,665 to 4,088. The Shop 1 Choice adds Shop 1 with Patrick + Shop 2 with Patrick away, whereas the Shop 2 Choice adds Shop 2 with Patrick + Shop 1 with Patrick away, each weighted by 60 days. Shop 2&apos;s rough estimate is near 3,906 (65.1 × 60 = 3,906). Both typical totals clear the 3,660 quota, so Shop 1 is the better choice because it falls short only about <span data-capstone="chance-short">{Math.round(chosen.chanceShort * 100)} in 100</span> while achieving the quota. This makes it closest to the quota and its other goals. When viewing the averages we see that the history averages for the Shop 1 Choice when Patrick works at Shop 1 and is away from Shop 2. Based on the rough averages, his quarter total will be 3,882 repairs per quarter (64.7 car repairs per day x 60 working days in the quarter = 3,882 car repairs), close to the simulated typical near 3,880. However, for the Shop 2 Choice in which Patrick works at Shop 2 and is away from Shop 1 will be 3,906 (or 65.1 car repairs per day x 60 working days = 3,906 car repairs), close to the simulated typical near 3,906. In this instance, Shop 1&apos;s rough total is a little lower, but both rough totals clear the quota, so the shortfall rates decide (Shop 1 falls short about 5 in 100, Shop 2 about 18 in 100). Exhibit 1 also shows medians because the median resists outliers, whereas Exhibits 2–3 use averages because average × 60 days = quarter total.
            </p>
            
            <p data-capstone="uncertainty" className="text-justify text-[13px] leading-[16px] text-[#1f2937]">
              To determine how sure we can be, I considered 10,000 possibilities. Shop 1&apos;s higher baseline (Patrick-there median 37 vs Shop 2&apos;s 32.5), even though Patrick&apos;s gain is larger at Shop 2 (+6.5 vs +3.0), looking at this data, it is clear that Shop 1 is the better choice because it helps confirm that the quota and his other goals are possible. This gives us confidence in the data. The takeaway is the Shop 1 choice (when Patrick is there) is the best of the two options because it is not the higher typical but the much lower shortfall distribution.</p>
          </div>
          <h2 className="mt-3 border-b border-[#0b2545] pb-1 text-[14px] font-extrabold uppercase tracking-[0.06em] text-[#0b2545]">5. The Causal DAG</h2>
          <div className="mt-1.5 space-y-1.5">
            <p className="text-justify text-[13px] leading-[16px] text-[#1f2937]">
              In the beginning of the DAG, Patrick has to choose a shop. Each path is dependent on the shop he chooses and the number of shop repairs that occurs is dependent on whether there is or not. We can tell this by number of fixes per day in each quarter. Shop 1 has some of the highest number of repairs on record when we look at the graph, but it occurs when he is there.
            </p>
            <p className="text-justify text-[13px] leading-[16px] text-[#1f2937]">
              In the DAG, the middle row left to right is Shop 1 choice with Patrick and Shop 2 without Patrick. On the other side is Shop 1 without Patrick and Shop 2 with Patrick. The first total follows Patrick working at Shop 1 through Shop 1&apos;s location, staffing, and cars repairs. The second total follows Patrick working at Shop 2 through Shop 2&apos;s location, staffing and car repairs. There are no separate average nodes above daily nodes; each staffing node&apos;s expected daily value feeds its cars-fixed node.
            </p>
          </div>
          <h2 className="mt-3 border-b border-[#0b2545] pb-1 text-[14px] font-extrabold uppercase tracking-[0.06em] text-[#0b2545]">6. History and Outlook</h2>
          <div className="mt-1.5 space-y-1.5">
            <p className="text-justify text-[13px] leading-[16px] text-[#1f2937]">
              In the Capstone Report, we look an example of two repair shops where Patrick will work 60 days next quarter. For the history we look at 95 past days (25 Shop 1 with Patrick, 37 Shop 1 with Patrick away, 2 Shop 2 with Patrick, 31 Shop 2 with Patrick away) and the past car repairs/fixes by day for Shop 1 and Shop 2, projecting that they will fix at least 3,660 cars next quarter to meet his quota. Also, each bar in the histogram represents the number of quarters that finished in the 10,000 simulated quarters. Shop 1 is centered near 3,880 and Shop 2 centered near 3,906, which shows there are different centers. The red dashed line is where we need to be at 3,660, which is also the quota floor. Shop 1 came in at 5 in 100, which is below the 10 in 100 limit, and Shop 2 came in at 18 in 100, above the 10 in 100 limit. This is the reason why Shop 2&apos;s bell is wider and more spread out than Shop 1&apos;s. As a takeaway, Shop 1 is the best of the two options because it is not the higher typical but the much lower shortfall distribution. This also validates that Shop 1 is the better of the two choices.
            </p>
            <p className="text-justify text-[13px] leading-[16px] text-[#1f2937]">
              After looking at the analysis Shop 1 is the best option for Patrick to work at. Looking at the mean, the averages, the histogram and DAG together prove that he should not only be able to make the required number of car repairs, but he should also be able to get it done without missing too many quarters.
            </p>
          </div>
        </article>

      <section id="cars-fixed" className="mt-6">
        <RecommendationQuarterChart probe={probe} answer={answer} />
      </section>

      <section className="mt-6">
        <div className="grid grid-cols-2 gap-6">
          <PairingScatterChart probe={probe} answer={answer} />
          <ExclusivePairScatter probe={probe} answer={answer} />
        </div>
      </section>

      <section id="histograms" className="mt-6 scroll-mt-8">
        <div className="grid grid-cols-2 gap-6 items-stretch">
          <OutcomeChart probe={probe} answer={answer} series={fullSeries} />
          <StoryDag probe={probe} answer={answer} />
        </div>
      </section>

      <section className="mt-4">
        <CompareAndRecommendChart probe={probe} answer={answer} />
      </section>

      <div className="capstone-chart mt-4 w-full max-w-full border-2 border-[#15803d] bg-white p-4">
        <p className="border-b border-[#15803d] pb-1 text-xs font-extrabold uppercase tracking-[0.12em] text-[#0f172a]">Exhibit notes</p>
        <ol className="mt-2 list-none space-y-2">
          {exhibitNotes.map((note, i) => {
            const colon = note.indexOf(":");
            const label = colon >= 0 ? note.slice(0, colon + 1) : `Exhibit ${i + 1}:`;
            const body = colon >= 0 ? note.slice(colon + 1).trim() : note;
            return (
              <li key={note.slice(0, 48)} className="flex gap-2 text-[13px] leading-snug text-[#0f172a]">
                <sup className="shrink-0 pt-1 text-[11px] font-bold text-[#15803d]">{i + 1}</sup>
                <span><strong className="font-bold">{label}</strong> {body}</span>
              </li>
            );
          })}
        </ol>
      </div>

    </main>
  );
}
