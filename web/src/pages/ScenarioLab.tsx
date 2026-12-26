import { useMemo, useState } from "react";
import type { EChartsOption } from "echarts";
import { EChart } from "../components/EChart";
import { PageHeader } from "../components/PageHeader";
import { SortableTh, type SortDir } from "../components/SortableTh";
import { COUNTRY_COLORS, DIMENSION_LABELS, fmtNum, quadrantBadgeStyle } from "../lib/palette";
import {
  computeMarketAssessment,
  runMonteCarloSensitivity,
  runScenarioComparison,
} from "../lib/scoring";
import { getChartTheme } from "../theme";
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
  isDark: boolean;
  onChangeMethod: (m: NormalizationMethod) => void;
}

type McSortKey =
  | "country_name"
  | "mean_rank"
  | "rank_std"
  | "best_rank"
  | "worst_rank"
  | "rank_1_prob_pct"
  | "top_2_prob_pct";

const DIMS: AttractivenessDim[] = [
  "market_size",
  "economic_growth",
  "purchasing_power",
  "demographic_potential",
  "trade_investment",
  "digital_readiness",
];

export function ScenarioLab({ bundle, summaries, method, isDark, onChangeMethod }: Props) {
  const ct = useMemo(() => getChartTheme(isDark), [isDark]);
  const [activePreset, setActivePreset] = useState<string>("balanced");
  const [weights, setWeights] = useState<AttractivenessWeights>(() => ({
    ...bundle.scenarios.balanced.weights,
  }));
  const [mcSortKey, setMcSortKey] = useState<McSortKey>("mean_rank");
  const [mcSortDir, setMcSortDir] = useState<SortDir>("asc");

  const handleMcSort = (key: McSortKey) => {
    if (key === mcSortKey) {
      setMcSortDir((prev) => (prev === "asc" ? "desc" : "asc"));
    } else {
      setMcSortKey(key);
      setMcSortDir(
        key === "country_name" || key === "mean_rank" || key === "rank_std" ? "asc" : "desc",
      );
    }
  };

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
    const remainder = 100 - floored.reduce((a, b) => a + b, 0);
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
    () => runScenarioComparison(summaries, bundle, method, isValid ? weights : undefined),
    [summaries, bundle, method, weights, isValid],
  );

  const mcRows = useMemo(
    () => runMonteCarloSensitivity(summaries, bundle, method, 250, 42),
    [summaries, bundle, method],
  );

  const sortedMcRows = useMemo(() => {
    const factor = mcSortDir === "asc" ? 1 : -1;
    return [...mcRows].sort((a, b) => {
      if (mcSortKey === "country_name") {
        return a.country_name.localeCompare(b.country_name) * factor;
      }
      return (a[mcSortKey] - b[mcSortKey]) * factor;
    });
  }, [mcRows, mcSortKey, mcSortDir]);

  const mostStable = useMemo(
    () => [...mcRows].sort((a, b) => a.rank_std - b.rank_std)[0],
    [mcRows],
  );
  const mostSensitive = useMemo(
    () => [...mcRows].sort((a, b) => b.rank_std - a.rank_std)[0],
    [mcRows],
  );
  const customLeader = customAssessed[0];
  const mcLeader = mcRows[0];

  const bumpOption: EChartsOption = useMemo(() => {
    const scenarioNames = Array.from(new Set(scenarioRows.map((r) => r.scenario)));
    const countryNames = summaries.map((s) => s.country_name);
    return {
      tooltip: {
        trigger: "axis",
        backgroundColor: ct.tooltipBg,
        borderColor: ct.tooltipBorder,
        textStyle: { color: ct.tooltipText, fontSize: 12 },
      },
      legend: { bottom: 0, textStyle: { color: ct.textMuted, fontSize: 12 } },
      grid: { left: 48, right: 24, top: 24, bottom: 48 },
      xAxis: {
        type: "category",
        data: scenarioNames,
        axisLine: { lineStyle: { color: ct.axisLine } },
        axisLabel: { color: ct.textPrimary, fontSize: 12 },
      },
      yAxis: {
        type: "value",
        inverse: true,
        min: 1,
        max: summaries.length,
        interval: 1,
        name: "Rank",
        nameTextStyle: { color: ct.textMuted, fontSize: 11 },
        axisLabel: { color: ct.textMuted, fontFamily: "IBM Plex Mono", fontSize: 11 },
        splitLine: { lineStyle: { color: ct.gridLine } },
      },
      series: countryNames.map((cname) => ({
        name: cname,
        type: "line",
        symbolSize: 9,
        lineStyle: { width: 2.5, color: COUNTRY_COLORS[cname] ?? ct.accent },
        itemStyle: { color: COUNTRY_COLORS[cname] ?? ct.accent },
        data: scenarioNames.map((sc) => {
          const match = scenarioRows.find((r) => r.scenario === sc && r.country_name === cname);
          return match ? match.raa_rank : null;
        }),
      })),
    };
  }, [scenarioRows, summaries, ct]);

  const mcBarOption: EChartsOption = useMemo(() => {
    const ordered = [...mcRows].sort((a, b) => a.top_2_prob_pct - b.top_2_prob_pct);
    return {
      tooltip: {
        trigger: "axis",
        axisPointer: { type: "shadow" },
        backgroundColor: ct.tooltipBg,
        borderColor: ct.tooltipBorder,
        textStyle: { color: ct.tooltipText, fontSize: 12 },
      },
      grid: { left: 96, right: 48, top: 16, bottom: 28 },
      xAxis: {
        type: "value",
        max: 100,
        name: "%",
        nameTextStyle: { color: ct.textMuted, fontSize: 11 },
        axisLabel: { color: ct.textMuted, fontFamily: "IBM Plex Mono", fontSize: 11 },
        splitLine: { lineStyle: { color: ct.gridLine } },
      },
      yAxis: {
        type: "category",
        data: ordered.map((r) => r.country_name),
        axisLine: { lineStyle: { color: ct.axisLine } },
        axisLabel: { color: ct.textPrimary, fontSize: 12 },
      },
      series: [
        {
          type: "bar",
          barMaxWidth: 20,
          data: ordered.map((r) => ({
            value: Number(r.top_2_prob_pct.toFixed(1)),
            itemStyle: {
              color: r.top_2_prob_pct >= 50 ? ct.good : ct.neutralBar,
              borderRadius: [0, 3, 3, 0],
            },
          })),
          label: {
            show: true,
            position: "right",
            formatter: "{c}%",
            color: ct.textPrimary,
            fontFamily: "IBM Plex Mono",
          },
        },
      ],
    };
  }, [mcRows, ct]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Scenario Lab"
        subtitle="Test how expansion priorities shift under different corporate strategies while keeping macro risk fixed"
        rightControl={
          <div className="inline-flex rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] p-1 text-xs">
            {(["percentile", "min_max"] as NormalizationMethod[]).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => onChangeMethod(m)}
                className={`px-3 py-1.5 rounded-md transition-colors cursor-pointer ${
                  method === m
                    ? "bg-[var(--app-accent)] text-white font-medium"
                    : "text-[var(--app-ink-secondary)] hover:text-[var(--app-ink-primary)]"
                }`}
              >
                {m === "percentile" ? "Percentile" : "Min-Max"}
              </button>
            ))}
          </div>
        }
      />

      {/* Layer 1: Anchored KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-[var(--app-surface)] border border-[var(--app-border)] rounded-xl p-4">
          <p className="text-xs text-[var(--app-ink-muted)]">Active Scenario #1</p>
          <div className="mt-1 flex items-baseline justify-between gap-2">
            <p className="text-xl font-semibold text-[var(--app-ink-primary)]">
              {isValid ? customLeader?.country_name ?? "N/A" : "Adjust weights"}
            </p>
            {isValid && (
              <span className="text-lg font-semibold tabular-nums text-[var(--app-good)]">
                {fmtNum(customLeader?.raa_score, 1)}
              </span>
            )}
          </div>
          <p className="mt-1 text-xs text-[var(--app-ink-muted)]">
            Profile: {activePreset === "custom" ? "Custom" : bundle.scenarios[activePreset]?.label}
          </p>
        </div>

        <div className="bg-[var(--app-surface)] border border-[var(--app-border)] rounded-xl p-4">
          <p className="text-xs text-[var(--app-ink-muted)]">Highest Top-2 Probability</p>
          <div className="mt-1 flex items-baseline justify-between gap-2">
            <p className="text-xl font-semibold text-[var(--app-ink-primary)]">
              {mcLeader?.country_name ?? "N/A"}
            </p>
            <span className="text-lg font-semibold tabular-nums text-[var(--app-good)]">
              {fmtNum(mcLeader?.top_2_prob_pct, 1, "%")}
            </span>
          </div>
          <p className="mt-1 text-xs tabular-nums text-[var(--app-ink-muted)]">
            Mean rank {fmtNum(mcLeader?.mean_rank, 2)} across 250 draws
          </p>
        </div>

        <div className="bg-[var(--app-surface)] border border-[var(--app-border)] rounded-xl p-4">
          <p className="text-xs text-[var(--app-ink-muted)]">Most Rank-Stable Market</p>
          <div className="mt-1 flex items-baseline justify-between gap-2">
            <p className="text-xl font-semibold text-[var(--app-ink-primary)]">
              {mostStable?.country_name ?? "N/A"}
            </p>
            <span className="text-sm font-semibold tabular-nums text-[var(--app-ink-secondary)]">
              ±{fmtNum(mostStable?.rank_std, 2)}
            </span>
          </div>
          <p className="mt-1 text-xs tabular-nums text-[var(--app-ink-muted)]">
            Rank range #{mostStable?.best_rank} to #{mostStable?.worst_rank}
          </p>
        </div>

        <div className="bg-[var(--app-surface)] border border-[var(--app-border)] rounded-xl p-4">
          <p className="text-xs text-[var(--app-ink-muted)]">Most Weight-Sensitive</p>
          <div className="mt-1 flex items-baseline justify-between gap-2">
            <p className="text-xl font-semibold text-[var(--app-ink-primary)]">
              {mostSensitive?.country_name ?? "N/A"}
            </p>
            <span className="text-sm font-semibold tabular-nums text-[var(--app-warn)]">
              ±{fmtNum(mostSensitive?.rank_std, 2)}
            </span>
          </div>
          <p className="mt-1 text-xs tabular-nums text-[var(--app-ink-muted)]">
            Rank range #{mostSensitive?.best_rank} to #{mostSensitive?.worst_rank}
          </p>
        </div>
      </div>

      {/* Interactive Weight Controls */}
      <div className="bg-[var(--app-surface)] border border-[var(--app-border)] rounded-xl p-5 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex flex-wrap gap-2">
            {Object.entries(bundle.scenarios).map(([key, spec]) => (
              <button
                key={key}
                type="button"
                onClick={() => applyPreset(key)}
                className={`px-3.5 py-2 text-xs rounded-lg border transition-colors cursor-pointer ${
                  activePreset === key
                    ? "bg-[var(--app-accent)] text-white border-transparent font-medium"
                    : "bg-[var(--app-bg)] text-[var(--app-ink-secondary)] border-[var(--app-border)] hover:text-[var(--app-ink-primary)]"
                }`}
              >
                {spec.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-3">
            <span
              className="text-xs tabular-nums font-semibold px-2.5 py-1 rounded"
              style={
                isValid
                  ? { color: "var(--app-good)", backgroundColor: "var(--app-good-soft)" }
                  : { color: "var(--app-warn)", backgroundColor: "var(--app-warn-soft)" }
              }
            >
              Total: {totalWeight}%
            </span>
            {!isValid && (
              <button
                type="button"
                onClick={normalizeWeightsTo100}
                className="text-xs font-medium px-3 py-1.5 rounded-lg bg-[var(--app-accent)] text-white cursor-pointer"
              >
                Rebalance to 100%
              </button>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-6 gap-y-4">
          {DIMS.map((dim) => (
            <div key={dim} className="space-y-1">
              <div className="flex justify-between text-xs">
                <label htmlFor={`w-${dim}`} className="text-[var(--app-ink-secondary)] font-medium">
                  {DIMENSION_LABELS[dim]}
                </label>
                <span className="tabular-nums font-semibold text-[var(--app-ink-primary)]">
                  {weights[dim]}%
                </span>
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
                className="w-full accent-[var(--app-accent)] cursor-pointer"
              />
            </div>
          ))}
        </div>
      </div>

      {/* Layer 2: Diagnostic Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-[var(--app-surface)] border border-[var(--app-border)] rounded-xl p-5">
          <h2 className="text-sm font-semibold text-[var(--app-ink-primary)] mb-1">
            Rank shift across strategy profiles
          </h2>
          <p className="text-xs text-[var(--app-ink-muted)] mb-3">
            Rank 1 sits at the top. Flat horizontal lines indicate stable priority across strategies
          </p>
          <EChart option={bumpOption} height={320} />
        </div>

        <div className="bg-[var(--app-surface)] border border-[var(--app-border)] rounded-xl p-5">
          <h2 className="text-sm font-semibold text-[var(--app-ink-primary)] mb-1">
            Monte Carlo Top-2 probability (250 draws)
          </h2>
          <p className="text-xs text-[var(--app-ink-muted)] mb-3">
            Share of random weight combinations where each country finishes in the Top 2
          </p>
          <EChart option={mcBarOption} height={320} />
        </div>
      </div>

      {/* Layer 3: Active Scenario & Sortable Sensitivity Table */}
      {isValid && (
        <div className="bg-[var(--app-surface)] border border-[var(--app-border)] rounded-xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-[var(--app-border)]">
            <h2 className="text-sm font-semibold text-[var(--app-ink-primary)]">
              Active scenario ranking
            </h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-[var(--app-surface-subtle)] text-[var(--app-ink-secondary)] border-b border-[var(--app-border)]">
                <tr>
                  <th className="py-2.5 px-4 font-medium">Rank</th>
                  <th className="py-2.5 px-4 font-medium">Country</th>
                  <th className="py-2.5 px-4 font-medium text-right">Attractiveness</th>
                  <th className="py-2.5 px-4 font-medium text-right">Risk (fixed)</th>
                  <th className="py-2.5 px-4 font-medium text-right">RAA</th>
                  <th className="py-2.5 px-4 font-medium">Quadrant</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--app-border)]">
                {customAssessed.map((r) => (
                  <tr key={r.country_iso3} className="hover:bg-[var(--app-surface-subtle)]">
                    <td className="py-2.5 px-4 tabular-nums font-semibold">#{r.raa_rank}</td>
                    <td className="py-2.5 px-4 font-medium">{r.country_name}</td>
                    <td className="py-2.5 px-4 text-right tabular-nums">
                      {fmtNum(r.attractiveness_score, 1)}
                    </td>
                    <td className="py-2.5 px-4 text-right tabular-nums">
                      {fmtNum(r.risk_score, 1)}
                    </td>
                    <td className="py-2.5 px-4 text-right tabular-nums font-semibold">
                      {fmtNum(r.raa_score, 1)}
                    </td>
                    <td className="py-2.5 px-4">
                      <span
                        className="inline-block px-2 py-0.5 text-xs font-medium rounded"
                        style={quadrantBadgeStyle(r.quadrant)}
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

      <div className="bg-[var(--app-surface)] border border-[var(--app-border)] rounded-xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-[var(--app-border)] flex items-center justify-between">
          <h2 className="text-sm font-semibold text-[var(--app-ink-primary)]">
            Monte Carlo rank stability (250 draws)
          </h2>
          <span className="text-xs text-[var(--app-ink-muted)]">Click headers to sort</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-[var(--app-surface-subtle)] text-[var(--app-ink-secondary)] border-b border-[var(--app-border)]">
              <tr>
                <SortableTh
                  label="Country"
                  sortKey="country_name"
                  activeKey={mcSortKey}
                  direction={mcSortDir}
                  onSort={handleMcSort}
                />
                <SortableTh
                  label="Mean rank"
                  sortKey="mean_rank"
                  activeKey={mcSortKey}
                  direction={mcSortDir}
                  align="right"
                  onSort={handleMcSort}
                />
                <SortableTh
                  label="Rank StdDev"
                  sortKey="rank_std"
                  activeKey={mcSortKey}
                  direction={mcSortDir}
                  align="right"
                  onSort={handleMcSort}
                />
                <SortableTh
                  label="Best"
                  sortKey="best_rank"
                  activeKey={mcSortKey}
                  direction={mcSortDir}
                  align="right"
                  onSort={handleMcSort}
                />
                <SortableTh
                  label="Worst"
                  sortKey="worst_rank"
                  activeKey={mcSortKey}
                  direction={mcSortDir}
                  align="right"
                  onSort={handleMcSort}
                />
                <SortableTh
                  label="Rank #1 prob"
                  sortKey="rank_1_prob_pct"
                  activeKey={mcSortKey}
                  direction={mcSortDir}
                  align="right"
                  onSort={handleMcSort}
                />
                <SortableTh
                  label="Top-2 prob"
                  sortKey="top_2_prob_pct"
                  activeKey={mcSortKey}
                  direction={mcSortDir}
                  align="right"
                  onSort={handleMcSort}
                />
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--app-border)]">
              {sortedMcRows.map((r) => (
                <tr key={r.country_iso3} className="hover:bg-[var(--app-surface-subtle)]">
                  <td className="py-2.5 px-4 font-medium">{r.country_name}</td>
                  <td className="py-2.5 px-4 text-right tabular-nums">{fmtNum(r.mean_rank, 2)}</td>
                  <td className="py-2.5 px-4 text-right tabular-nums">{fmtNum(r.rank_std, 2)}</td>
                  <td className="py-2.5 px-4 text-right tabular-nums">#{r.best_rank}</td>
                  <td className="py-2.5 px-4 text-right tabular-nums">#{r.worst_rank}</td>
                  <td className="py-2.5 px-4 text-right tabular-nums">
                    {fmtNum(r.rank_1_prob_pct, 1, "%")}
                  </td>
                  <td className="py-2.5 px-4 text-right tabular-nums font-semibold text-[var(--app-good)]">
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
