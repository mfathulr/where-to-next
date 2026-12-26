import { useMemo, useState } from "react";
import type { EChartsOption } from "echarts";
import { EChart } from "../components/EChart";
import { PageHeader } from "../components/PageHeader";
import { SortableTh, type SortDir } from "../components/SortableTh";
import {
  COUNTRY_COLORS,
  DIMENSION_COLORS,
  DIMENSION_LABELS,
  fmtNum,
  quadrantBadgeStyle,
} from "../lib/palette";
import { getChartTheme } from "../theme";
import type {
  AttractivenessDim,
  MarketAssessmentRow,
  NormalizationMethod,
} from "../types/data";

interface Props {
  assessed: MarketAssessmentRow[];
  method: NormalizationMethod;
  isDark: boolean;
  onChangeMethod: (m: NormalizationMethod) => void;
  onDrillCountry: (iso3: string) => void;
}

type AssessmentSortKey =
  | "raa_rank"
  | "country_name"
  | "attractiveness_score"
  | "risk_score"
  | "raa_score"
  | "overall_coverage_pct";

const DIMS: AttractivenessDim[] = [
  "market_size",
  "economic_growth",
  "purchasing_power",
  "demographic_potential",
  "trade_investment",
  "digital_readiness",
];

export function MarketAssessment({
  assessed,
  method,
  isDark,
  onChangeMethod,
  onDrillCountry,
}: Props) {
  const ct = useMemo(() => getChartTheme(isDark), [isDark]);
  const [sortKey, setSortKey] = useState<AssessmentSortKey>("raa_rank");
  const [sortDir, setSortDir] = useState<SortDir>("asc");

  const handleSort = (key: AssessmentSortKey) => {
    if (key === sortKey) {
      setSortDir((prev) => (prev === "asc" ? "desc" : "asc"));
    } else {
      setSortKey(key);
      setSortDir(key === "raa_rank" || key === "country_name" || key === "risk_score" ? "asc" : "desc");
    }
  };

  const sortedRows = useMemo(() => {
    const factor = sortDir === "asc" ? 1 : -1;
    return [...assessed].sort((a, b) => {
      if (sortKey === "country_name") {
        return a.country_name.localeCompare(b.country_name) * factor;
      }
      return (a[sortKey] - b[sortKey]) * factor;
    });
  }, [assessed, sortKey, sortDir]);

  const topRaa = assessed[0];
  const highestAttr = useMemo(
    () => [...assessed].sort((a, b) => b.attractiveness_score - a.attractiveness_score)[0],
    [assessed],
  );
  const lowestRisk = useMemo(
    () => [...assessed].sort((a, b) => a.risk_score - b.risk_score)[0],
    [assessed],
  );
  const strongCount = useMemo(
    () => assessed.filter((r) => r.quadrant === "Strong Candidate").length,
    [assessed],
  );
  const attrCut = assessed[0]?.attractiveness_cutoff ?? 50;
  const riskCut = assessed[0]?.risk_cutoff ?? 50;

  const matrixOption: EChartsOption = useMemo(() => {
    if (assessed.length === 0) return {};

    return {
      tooltip: {
        trigger: "item",
        backgroundColor: ct.tooltipBg,
        borderColor: ct.tooltipBorder,
        textStyle: { color: ct.tooltipText, fontSize: 12 },
        formatter: (params: unknown) => {
          const p = params as { data: { row: MarketAssessmentRow } };
          const r = p.data.row;
          return [
            `<strong>${r.country_name}</strong> (#${r.raa_rank} RAA)`,
            `Attractiveness: ${fmtNum(r.attractiveness_score, 1)}`,
            `Country Risk: ${fmtNum(r.risk_score, 1)}`,
            `RAA Score: ${fmtNum(r.raa_score, 1)}`,
            `Quadrant: ${r.quadrant}`,
            `Coverage: ${fmtNum(r.overall_coverage_pct, 1, "%")}`,
          ].join("<br/>");
        },
      },
      grid: { left: 56, right: 28, top: 32, bottom: 52 },
      xAxis: {
        type: "value",
        min: 0,
        max: 100,
        name: "Country Risk Score (0-100, higher = riskier)",
        nameLocation: "middle",
        nameGap: 32,
        nameTextStyle: { color: ct.textMuted, fontSize: 11 },
        axisLine: { lineStyle: { color: ct.axisLine } },
        axisLabel: { color: ct.textMuted, fontFamily: "IBM Plex Mono", fontSize: 11 },
        splitLine: { lineStyle: { color: ct.gridLine } },
      },
      yAxis: {
        type: "value",
        min: 0,
        max: 100,
        name: "Market Attractiveness (0-100)",
        nameTextStyle: { color: ct.textMuted, fontSize: 11 },
        axisLine: { lineStyle: { color: ct.axisLine } },
        axisLabel: { color: ct.textMuted, fontFamily: "IBM Plex Mono", fontSize: 11 },
        splitLine: { lineStyle: { color: ct.gridLine } },
      },
      series: [
        {
          type: "scatter",
          data: assessed.map((r) => ({
            name: r.country_name,
            value: [r.risk_score, r.attractiveness_score],
            symbolSize: Math.max(20, Math.min(52, r.raa_score * 0.95)),
            itemStyle: {
              color: COUNTRY_COLORS[r.country_name] ?? ct.accent,
              opacity: 0.9,
              borderColor: ct.surfaceBorder,
              borderWidth: 2,
            },
            label: {
              show: true,
              position: "top",
              formatter: `${r.country_name} (${r.raa_score.toFixed(1)})`,
              color: ct.textPrimary,
              fontSize: 12,
              fontWeight: 500,
            },
            row: r,
          })),
          markLine: {
            silent: true,
            symbol: "none",
            lineStyle: { color: ct.textMuted, type: "dashed", width: 1 },
            data: [
              {
                yAxis: attrCut,
                label: {
                  formatter: `Median attr (${attrCut.toFixed(1)})`,
                  position: "insideEndTop",
                  color: ct.textMuted,
                },
              },
              {
                xAxis: riskCut,
                label: {
                  formatter: `Median risk (${riskCut.toFixed(1)})`,
                  position: "insideEndTop",
                  color: ct.textMuted,
                },
              },
            ],
          },
          markArea: {
            silent: true,
            itemStyle: { color: ct.quadrantShade },
            label: {
              show: true,
              position: "insideTopLeft",
              color: ct.good,
              fontSize: 11,
              fontWeight: 600,
            },
            data: [
              [
                { name: "Strong Candidate", xAxis: 0, yAxis: attrCut },
                { xAxis: riskCut, yAxis: 100 },
              ],
            ],
          },
        },
      ],
    };
  }, [assessed, ct, attrCut, riskCut]);

  const raaBarOption: EChartsOption = useMemo(() => {
    const ordered = [...assessed].sort((a, b) => a.raa_score - b.raa_score);
    return {
      tooltip: {
        trigger: "axis",
        axisPointer: { type: "shadow" },
        backgroundColor: ct.tooltipBg,
        borderColor: ct.tooltipBorder,
        textStyle: { color: ct.tooltipText, fontSize: 12 },
      },
      grid: { left: 96, right: 44, top: 16, bottom: 24 },
      xAxis: {
        type: "value",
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
          barMaxWidth: 22,
          data: ordered.map((r) => ({
            value: Number(r.raa_score.toFixed(1)),
            itemStyle: {
              color: r.raa_rank === 1 ? ct.good : ct.neutralBar,
              borderRadius: [0, 3, 3, 0],
            },
          })),
          label: {
            show: true,
            position: "right",
            formatter: "{c}",
            color: ct.textPrimary,
            fontFamily: "IBM Plex Mono",
          },
        },
      ],
    };
  }, [assessed, ct]);

  const contribOption: EChartsOption = useMemo(() => {
    return {
      tooltip: {
        trigger: "axis",
        axisPointer: { type: "shadow" },
        backgroundColor: ct.tooltipBg,
        borderColor: ct.tooltipBorder,
        textStyle: { color: ct.tooltipText, fontSize: 12 },
      },
      legend: { bottom: 0, textStyle: { color: ct.textMuted, fontSize: 12 } },
      grid: { left: 48, right: 20, top: 20, bottom: 54 },
      xAxis: {
        type: "category",
        data: assessed.map((r) => r.country_name),
        axisLine: { lineStyle: { color: ct.axisLine } },
        axisLabel: { color: ct.textPrimary, fontSize: 12 },
      },
      yAxis: {
        type: "value",
        max: 100,
        name: "Weighted points",
        nameTextStyle: { color: ct.textMuted, fontSize: 11 },
        axisLabel: { color: ct.textMuted, fontFamily: "IBM Plex Mono", fontSize: 11 },
        splitLine: { lineStyle: { color: ct.gridLine } },
      },
      series: DIMS.map((dim) => ({
        name: DIMENSION_LABELS[dim],
        type: "bar",
        stack: "attr",
        barMaxWidth: 42,
        itemStyle: { color: DIMENSION_COLORS[dim] },
        data: assessed.map((r) => Number(r.contributions[dim].toFixed(1))),
      })),
    };
  }, [assessed, ct]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Market Assessment"
        subtitle="Independent Attractiveness and Country Risk scores (0-100) combined via RAA = Attractiveness x (1 - Risk / 100)"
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
                {m === "percentile" ? "Percentile (default)" : "Min-Max"}
              </button>
            ))}
          </div>
        }
      />

      {/* Layer 1: Anchored KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-[var(--app-surface)] border border-[var(--app-border)] rounded-xl p-4">
          <p className="text-xs text-[var(--app-ink-muted)]">Top RAA Score</p>
          <div className="mt-1 flex items-baseline justify-between gap-2">
            <p className="text-xl font-semibold text-[var(--app-ink-primary)]">
              {topRaa?.country_name ?? "N/A"}
            </p>
            <span className="text-lg font-semibold tabular-nums text-[var(--app-good)]">
              {fmtNum(topRaa?.raa_score, 1)}
            </span>
          </div>
          <p className="mt-1 text-xs tabular-nums text-[var(--app-ink-muted)]">
            {topRaa?.quadrant ?? ""} · {fmtNum(topRaa?.overall_coverage_pct, 1, "%")} coverage
          </p>
        </div>

        <div className="bg-[var(--app-surface)] border border-[var(--app-border)] rounded-xl p-4">
          <p className="text-xs text-[var(--app-ink-muted)]">Highest Attractiveness</p>
          <div className="mt-1 flex items-baseline justify-between gap-2">
            <p className="text-xl font-semibold text-[var(--app-ink-primary)]">
              {highestAttr?.country_name ?? "N/A"}
            </p>
            <span className="text-lg font-semibold tabular-nums text-[var(--app-accent)]">
              {fmtNum(highestAttr?.attractiveness_score, 1)}
            </span>
          </div>
          <p className="mt-1 text-xs tabular-nums text-[var(--app-ink-muted)]">
            +{fmtNum((highestAttr?.attractiveness_score ?? 0) - attrCut, 1)} vs. median ({fmtNum(attrCut, 1)})
          </p>
        </div>

        <div className="bg-[var(--app-surface)] border border-[var(--app-border)] rounded-xl p-4">
          <p className="text-xs text-[var(--app-ink-muted)]">Lowest Country Risk</p>
          <div className="mt-1 flex items-baseline justify-between gap-2">
            <p className="text-xl font-semibold text-[var(--app-ink-primary)]">
              {lowestRisk?.country_name ?? "N/A"}
            </p>
            <span className="text-lg font-semibold tabular-nums text-[var(--app-good)]">
              {fmtNum(lowestRisk?.risk_score, 1)}
            </span>
          </div>
          <p className="mt-1 text-xs tabular-nums text-[var(--app-ink-muted)]">
            {fmtNum((lowestRisk?.risk_score ?? 0) - riskCut, 1)} vs. median risk ({fmtNum(riskCut, 1)})
          </p>
        </div>

        <div className="bg-[var(--app-surface)] border border-[var(--app-border)] rounded-xl p-4">
          <p className="text-xs text-[var(--app-ink-muted)]">Strong Candidates</p>
          <p className="mt-1 text-xl font-semibold tabular-nums text-[var(--app-ink-primary)]">
            {strongCount} / {assessed.length}
          </p>
          <p className="mt-1 text-xs text-[var(--app-ink-muted)]">
            Above-median attractiveness & below-median risk
          </p>
        </div>
      </div>

      {/* Layer 2: Diagnostic Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-7 bg-[var(--app-surface)] border border-[var(--app-border)] rounded-xl p-5">
          <h2 className="text-sm font-semibold text-[var(--app-ink-primary)] mb-1">
            Strategic positioning matrix
          </h2>
          <p className="text-xs text-[var(--app-ink-muted)] mb-2">
            Upper-left shaded area marks Strong Candidates (above-median attractiveness, below-median
            risk)
          </p>
          <EChart option={matrixOption} height={380} />
        </div>

        <div className="lg:col-span-5 bg-[var(--app-surface)] border border-[var(--app-border)] rounded-xl p-5">
          <h2 className="text-sm font-semibold text-[var(--app-ink-primary)] mb-1">
            Risk-Adjusted Attractiveness (RAA)
          </h2>
          <p className="text-xs text-[var(--app-ink-muted)] mb-2">
            Screening index discounting market opportunity by macroeconomic risk
          </p>
          <EChart option={raaBarOption} height={380} />
        </div>
      </div>

      <div className="bg-[var(--app-surface)] border border-[var(--app-border)] rounded-xl p-5">
        <h2 className="text-sm font-semibold text-[var(--app-ink-primary)] mb-1">
          Attractiveness dimension contributions
        </h2>
        <p className="text-xs text-[var(--app-ink-muted)] mb-3">
          Weighted point breakdown showing which pillars drive each market's Attractiveness score
        </p>
        <EChart option={contribOption} height={330} />
      </div>

      {/* Layer 3: Sortable Assessment Table */}
      <div className="bg-[var(--app-surface)] border border-[var(--app-border)] rounded-xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-[var(--app-border)] flex items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-[var(--app-ink-primary)]">
            Market assessment scorecard
          </h2>
          <span className="text-xs text-[var(--app-ink-muted)]">
            Click headers to sort · Click a row for country deep dive
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-[var(--app-surface-subtle)] text-[var(--app-ink-secondary)] border-b border-[var(--app-border)]">
              <tr>
                <SortableTh
                  label="Rank"
                  sortKey="raa_rank"
                  activeKey={sortKey}
                  direction={sortDir}
                  onSort={handleSort}
                />
                <SortableTh
                  label="Country"
                  sortKey="country_name"
                  activeKey={sortKey}
                  direction={sortDir}
                  onSort={handleSort}
                />
                <SortableTh
                  label="Attractiveness"
                  sortKey="attractiveness_score"
                  activeKey={sortKey}
                  direction={sortDir}
                  align="right"
                  onSort={handleSort}
                />
                <SortableTh
                  label="Country risk"
                  sortKey="risk_score"
                  activeKey={sortKey}
                  direction={sortDir}
                  align="right"
                  onSort={handleSort}
                />
                <SortableTh
                  label="RAA"
                  sortKey="raa_score"
                  activeKey={sortKey}
                  direction={sortDir}
                  align="right"
                  onSort={handleSort}
                />
                <th className="py-2.5 px-4 font-medium">Quadrant</th>
                <SortableTh
                  label="Coverage"
                  sortKey="overall_coverage_pct"
                  activeKey={sortKey}
                  direction={sortDir}
                  align="right"
                  onSort={handleSort}
                />
                <th className="py-2.5 px-4 font-medium">Fiscal debt source</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--app-border)]">
              {sortedRows.map((r) => (
                <tr
                  key={r.country_iso3}
                  onClick={() => onDrillCountry(r.country_iso3)}
                  className="hover:bg-[var(--app-surface-subtle)] cursor-pointer transition-colors"
                >
                  <td className="py-2.5 px-4 tabular-nums font-semibold">#{r.raa_rank}</td>
                  <td className="py-2.5 px-4 font-medium">{r.country_name}</td>
                  <td className="py-2.5 px-4 text-right tabular-nums">
                    {fmtNum(r.attractiveness_score, 1)}
                  </td>
                  <td className="py-2.5 px-4 text-right tabular-nums">{fmtNum(r.risk_score, 1)}</td>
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
                  <td className="py-2.5 px-4 text-right tabular-nums text-[var(--app-ink-muted)]">
                    {fmtNum(r.overall_coverage_pct, 1, "%")}
                  </td>
                  <td className="py-2.5 px-4 text-xs text-[var(--app-ink-muted)]">
                    {r.fiscal_debt_source}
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
