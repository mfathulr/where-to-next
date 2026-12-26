import { useMemo, useState } from "react";
import type { EChartsOption } from "echarts";
import { EChart } from "../components/EChart";
import { COUNTRY_COLORS, DIMENSION_LABELS, fmtNum, quadrantBadgeClass } from "../lib/palette";
import {
  computeMarketAssessment,
  runMonteCarloSensitivity,
  runScenarioComparison,
} from "../lib/scoring";
import type {
  AttractivenessDim,
  AttractivenessWeights,
  CountryWindowSummary,
  MarketIntelligenceBundle,
  NormalizationMethod,
} from "../types/data";

interface Props {
  bundle: MarketIntelligenceBundle;
  summaries: CountryWindowSummary[];
  method: NormalizationMethod;
  onChangeMethod: (m: NormalizationMethod) => void;
}

const DIMS: AttractivenessDim[] = [
  "market_size",
  "economic_growth",
  "purchasing_power",
  "demographic_potential",
  "trade_investment",
  "digital_readiness",
];

export function ScenarioLab({ bundle, summaries, method, onChangeMethod }: Props) {
  const [activePreset, setActivePreset] = useState<string>("balanced");
  const [weights, setWeights] = useState<AttractivenessWeights>(() => ({
    ...bundle.scenarios.balanced.weights,
  }));

  const totalWeight = useMemo(
    () => Object.values(weights).reduce((a, b) => a + b, 0),
    [weights],
  );
  const isValid = totalWeight === 100;

  const applyPreset = (key: string) => {
    setActivePreset(key);
    setWeights({ ...bundle.scenarios[key].weights });
  };

  const normalizeWeightsTo100 = () => {
    if (totalWeight === 0) return;
    const raw = DIMS.map((d) => (weights[d] / totalWeight) * 100);
    const floored = raw.map((v) => Math.floor(v));
    let remainder = 100 - floored.reduce((a, b) => a + b, 0);
    const order = raw
      .map((v, idx) => ({ idx, frac: v - floored[idx] }))
      .sort((a, b) => b.frac - a.frac);
    for (let i = 0; i < remainder; i += 1) {
      floored[order[i].idx] += 1;
    }
    const next = {} as AttractivenessWeights;
    DIMS.forEach((d, i) => {
      next[d] = floored[i];
    });
    setActivePreset("custom");
    setWeights(next);
  };

  const customAssessed = useMemo(() => {
    if (!isValid) return [];
    return computeMarketAssessment(
      summaries,
      weights,
      bundle.scoring_weights.country_risk,
      bundle.scoring_weights.parameters,
      method,
    );
  }, [summaries, weights, bundle, method, isValid]);

  const scenarioRows = useMemo(
    () =>
      runScenarioComparison(summaries, bundle, method, isValid ? weights : undefined),
    [summaries, bundle, method, weights, isValid],
  );

  const mcRows = useMemo(
    () => runMonteCarloSensitivity(summaries, bundle, method, 250, 42),
    [summaries, bundle, method],
  );

  const bumpOption: EChartsOption = useMemo(() => {
    const scenarioNames = Array.from(new Set(scenarioRows.map((r) => r.scenario)));
    const countryNames = summaries.map((s) => s.country_name);
    return {
      tooltip: { trigger: "axis" },
      legend: { bottom: 0, textStyle: { color: "#475569", fontSize: 12 } },
      grid: { left: 48, right: 24, top: 24, bottom: 48 },
      xAxis: { type: "category", data: scenarioNames },
      yAxis: {
        type: "value",
        inverse: true,
        min: 1,
        max: summaries.length,
        interval: 1,
        name: "Rank",
        splitLine: { lineStyle: { color: "#E2E8F0" } },
      },
      series: countryNames.map((cname) => ({
        name: cname,
        type: "line",
        symbolSize: 9,
        lineStyle: { width: 2.5, color: COUNTRY_COLORS[cname] ?? "#0F5132" },
        itemStyle: { color: COUNTRY_COLORS[cname] ?? "#0F5132" },
        data: scenarioNames.map((sc) => {
          const match = scenarioRows.find((r) => r.scenario === sc && r.country_name === cname);
          return match ? match.raa_rank : null;
        }),
      })),
    };
  }, [scenarioRows, summaries]);

  const mcBarOption: EChartsOption = useMemo(() => {
    const ordered = [...mcRows].sort((a, b) => a.top_2_prob_pct - b.top_2_prob_pct);
    return {
      tooltip: { trigger: "axis", axisPointer: { type: "shadow" } },
      grid: { left: 96, right: 48, top: 16, bottom: 28 },
      xAxis: {
        type: "value",
        max: 100,
        name: "%",
        splitLine: { lineStyle: { color: "#E2E8F0" } },
      },
      yAxis: { type: "category", data: ordered.map((r) => r.country_name) },
      series: [
        {
          type: "bar",
          barMaxWidth: 22,
          data: ordered.map((r) => ({
            value: r.top_2_prob_pct,
            itemStyle: {
              color: r.top_2_prob_pct >= 50 ? "#0F5132" : "#94A3B8",
              borderRadius: [0, 3, 3, 0],
            },
          })),
          label: { show: true, position: "right", formatter: "{c}%", fontFamily: "IBM Plex Mono" },
        },
      ],
    };
  }, [mcRows]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between border-b border-[#DDE3EA] pb-5">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Scenario Lab</h1>
          <p className="mt-1 text-sm text-slate-600 max-w-2xl">
            Test how expansion priorities shift under different corporate strategies. Adjusting
            weights changes company preferences, not country fundamentals.
          </p>
        </div>

        <div className="inline-flex rounded-md border border-[#DDE3EA] bg-white p-1 text-sm">
          {(["percentile", "min_max"] as NormalizationMethod[]).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => onChangeMethod(m)}
              className={`px-3 py-1 rounded transition-colors cursor-pointer ${
                method === m
                  ? "bg-[#0F5132] text-white font-medium"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              {m === "percentile" ? "Percentile" : "Min-Max"}
            </button>
          ))}
        </div>
      </div>

      <div className="bg-white border border-[#DDE3EA] rounded-md p-5 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex flex-wrap gap-2">
            {Object.entries(bundle.scenarios).map(([key, spec]) => (
              <button
                key={key}
                type="button"
                onClick={() => applyPreset(key)}
                className={`min-h-[40px] px-3.5 py-2 text-sm rounded-lg border transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F5132] ${
                  activePreset === key
                    ? "bg-[#0F5132] text-white border-[#0F5132] font-medium"
                    : "bg-white text-slate-700 border-[#DDE3EA] hover:bg-slate-50"
                }`}
              >
                {spec.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-3">
            <span
              className={`text-sm font-num font-semibold px-2.5 py-1 rounded border ${
                isValid
                  ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                  : "bg-amber-50 text-amber-800 border-amber-200"
              }`}
            >
              Total: {totalWeight}%
            </span>
            {!isValid && (
              <button
                type="button"
                onClick={normalizeWeightsTo100}
                className="text-xs font-medium px-3 py-1.5 rounded bg-slate-900 text-white hover:bg-slate-800 cursor-pointer"
              >
                Rebalance to 100%
              </button>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-6 gap-y-4">
          {DIMS.map((dim) => (
            <div key={dim} className="space-y-1">
              <div className="flex justify-between text-sm">
                <label htmlFor={`w-${dim}`} className="text-slate-700 font-medium">
                  {DIMENSION_LABELS[dim]}
                </label>
                <span className="font-num font-semibold text-slate-900">{weights[dim]}%</span>
              </div>
              <input
                id={`w-${dim}`}
                type="range"
                min={0}
                max={60}
                step={5}
                value={weights[dim]}
                onChange={(e) => {
                  setActivePreset("custom");
                  setWeights((prev) => ({ ...prev, [dim]: Number(e.target.value) }));
                }}
                className="w-full accent-[#0F5132] cursor-pointer"
              />
            </div>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-white border border-[#DDE3EA] rounded-md p-5">
          <h2 className="text-base font-semibold text-slate-900 mb-1">
            Rank Shift Across Strategy Profiles
          </h2>
          <p className="text-xs text-slate-500 mb-3">
            Rank 1 sits at the top. Flat horizontal lines indicate countries whose priority holds
            steady regardless of strategy profile.
          </p>
          <EChart option={bumpOption} height={340} />
        </div>

        <div className="bg-white border border-[#DDE3EA] rounded-md p-5">
          <h2 className="text-base font-semibold text-slate-900 mb-1">
            Monte Carlo Top-2 Probability (250 Random Draws)
          </h2>
          <p className="text-xs text-slate-500 mb-3">
            Share of random Dirichlet weight combinations where each country finishes in the Top 2
            expansion slots.
          </p>
          <EChart option={mcBarOption} height={340} />
        </div>
      </div>

      {isValid && (
        <div className="bg-white border border-[#DDE3EA] rounded-md overflow-hidden">
          <div className="px-5 py-4 border-b border-[#DDE3EA]">
            <h2 className="text-base font-semibold text-slate-900">
              Active Custom Configuration Result
            </h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 text-slate-600 border-b border-[#DDE3EA]">
                <tr>
                  <th className="py-2.5 px-4 font-medium">Rank</th>
                  <th className="py-2.5 px-4 font-medium">Country</th>
                  <th className="py-2.5 px-4 font-medium text-right">Attractiveness</th>
                  <th className="py-2.5 px-4 font-medium text-right">Risk (fixed)</th>
                  <th className="py-2.5 px-4 font-medium text-right">RAA</th>
                  <th className="py-2.5 px-4 font-medium">Quadrant</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {customAssessed.map((r) => (
                  <tr key={r.country_iso3} className="hover:bg-slate-50/70">
                    <td className="py-2.5 px-4 font-num font-semibold">#{r.raa_rank}</td>
                    <td className="py-2.5 px-4 font-medium text-slate-900">{r.country_name}</td>
                    <td className="py-2.5 px-4 text-right font-num">
                      {fmtNum(r.attractiveness_score, 2)}
                    </td>
                    <td className="py-2.5 px-4 text-right font-num">{fmtNum(r.risk_score, 2)}</td>
                    <td className="py-2.5 px-4 text-right font-num font-semibold">
                      {fmtNum(r.raa_score, 2)}
                    </td>
                    <td className="py-2.5 px-4">
                      <span
                        className={`inline-block px-2 py-0.5 text-xs font-medium rounded border ${quadrantBadgeClass(r.quadrant)}`}
                      >
                        {r.quadrant}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <div className="bg-white border border-[#DDE3EA] rounded-md overflow-hidden">
        <div className="px-5 py-4 border-b border-[#DDE3EA]">
          <h2 className="text-base font-semibold text-slate-900">
            Monte Carlo Rank Stability Table (Seed = 42, 250 Draws)
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 text-slate-600 border-b border-[#DDE3EA]">
              <tr>
                <th className="py-2.5 px-4 font-medium">Country</th>
                <th className="py-2.5 px-4 font-medium text-right">Mean Rank</th>
                <th className="py-2.5 px-4 font-medium text-right">Rank StdDev</th>
                <th className="py-2.5 px-4 font-medium text-right">Best</th>
                <th className="py-2.5 px-4 font-medium text-right">Worst</th>
                <th className="py-2.5 px-4 font-medium text-right">Rank #1 Prob</th>
                <th className="py-2.5 px-4 font-medium text-right">Top-2 Prob</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {mcRows.map((r) => (
                <tr key={r.country_iso3} className="hover:bg-slate-50/70">
                  <td className="py-2.5 px-4 font-medium text-slate-900">{r.country_name}</td>
                  <td className="py-2.5 px-4 text-right font-num">{fmtNum(r.mean_rank, 2)}</td>
                  <td className="py-2.5 px-4 text-right font-num">{fmtNum(r.rank_std, 2)}</td>
                  <td className="py-2.5 px-4 text-right font-num">#{r.best_rank}</td>
                  <td className="py-2.5 px-4 text-right font-num">#{r.worst_rank}</td>
                  <td className="py-2.5 px-4 text-right font-num">
                    {fmtNum(r.rank_1_prob_pct, 1, "%")}
                  </td>
                  <td className="py-2.5 px-4 text-right font-num font-semibold text-emerald-800">
                    {fmtNum(r.top_2_prob_pct, 1, "%")}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
