import { useMemo } from "react";
import type { EChartsOption } from "echarts";
import { EChart } from "../components/EChart";
import { PageHeader } from "../components/PageHeader";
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

  const matrixOption: EChartsOption = useMemo(() => {
    if (assessed.length === 0) return {};
    const attrCut = assessed[0].attractiveness_cutoff;
    const riskCut = assessed[0].risk_cutoff;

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
            `Attractiveness: ${fmtNum(r.attractiveness_score, 2)}`,
            `Country Risk: ${fmtNum(r.risk_score, 2)}`,
            `RAA Score: ${fmtNum(r.raa_score, 2)}`,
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
                  formatter: `Median attr (${attrCut})`,
                  position: "insideEndTop",
                  color: ct.textMuted,
                },
              },
              {
                xAxis: riskCut,
                label: {
                  formatter: `Median risk (${riskCut})`,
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
  }, [assessed, ct]);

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
            value: r.raa_score,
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
        data: assessed.map((r) => r.contributions[dim]),
      })),
    };
  }, [assessed, ct]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Market Assessment"
        subtitle="Attractiveness and Country Risk scored independently (0-100) before RAA = Attractiveness x (1 - Risk / 100)"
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

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-7 bg-[var(--app-surface)] border border-[var(--app-border)] rounded-xl p-5">
          <h2 className="text-sm font-semibold text-[var(--app-ink-primary)] mb-1">
            Strategic positioning matrix
          </h2>
          <p className="text-xs text-[var(--app-ink-muted)] mb-2">
            Upper-left shaded area marks Strong Candidates (above-median attractiveness and
            below-median risk)
          </p>
          <EChart option={matrixOption} height={400} />
        </div>

        <div className="lg:col-span-5 bg-[var(--app-surface)] border border-[var(--app-border)] rounded-xl p-5">
          <h2 className="text-sm font-semibold text-[var(--app-ink-primary)] mb-1">
            Risk-Adjusted Attractiveness (RAA)
          </h2>
          <p className="text-xs text-[var(--app-ink-muted)] mb-2">
            Internal screening index discounting opportunity by macroeconomic risk
          </p>
          <EChart option={raaBarOption} height={400} />
        </div>
      </div>

      <div className="bg-[var(--app-surface)] border border-[var(--app-border)] rounded-xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-[var(--app-border)] flex items-center justify-between">
          <h2 className="text-sm font-semibold text-[var(--app-ink-primary)]">
            Score breakdown & recommended action
          </h2>
          <span className="text-xs text-[var(--app-ink-muted)]">
            Click a row for country deep dive
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-[var(--app-surface-subtle)] text-[var(--app-ink-secondary)] border-b border-[var(--app-border)]">
              <tr>
                <th className="py-2.5 px-4 font-medium">Rank</th>
                <th className="py-2.5 px-4 font-medium">Country</th>
                <th className="py-2.5 px-4 font-medium text-right">Attractiveness</th>
                <th className="py-2.5 px-4 font-medium text-right">Risk</th>
                <th className="py-2.5 px-4 font-medium text-right">RAA</th>
                <th className="py-2.5 px-4 font-medium">Quadrant</th>
                <th className="py-2.5 px-4 font-medium">Suggested action</th>
                <th className="py-2.5 px-4 font-medium text-right">Coverage</th>
                <th className="py-2.5 px-4 font-medium">Fiscal debt source</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--app-border)]">
              {assessed.map((r) => (
                <tr
                  key={r.country_iso3}
                  onClick={() => onDrillCountry(r.country_iso3)}
                  className="hover:bg-[var(--app-surface-subtle)] cursor-pointer transition-colors"
                >
                  <td className="py-2.5 px-4 tabular-nums font-semibold">#{r.raa_rank}</td>
                  <td className="py-2.5 px-4 font-medium">{r.country_name}</td>
                  <td className="py-2.5 px-4 text-right tabular-nums">
                    {fmtNum(r.attractiveness_score, 2)}
                  </td>
                  <td className="py-2.5 px-4 text-right tabular-nums">{fmtNum(r.risk_score, 2)}</td>
                  <td className="py-2.5 px-4 text-right tabular-nums font-semibold">
                    {fmtNum(r.raa_score, 2)}
                  </td>
                  <td className="py-2.5 px-4">
                    <span
                      className="inline-block px-2 py-0.5 text-xs font-medium rounded"
                      style={quadrantBadgeStyle(r.quadrant)}
                    >
                      {r.quadrant}
                    </span>
                  </td>
                  <td className="py-2.5 px-4 text-[var(--app-ink-secondary)]">
                    {r.suggested_action}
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

      <div className="bg-[var(--app-surface)] border border-[var(--app-border)] rounded-xl p-5">
        <h2 className="text-sm font-semibold text-[var(--app-ink-primary)] mb-1">
          Attractiveness dimension contributions
        </h2>
        <p className="text-xs text-[var(--app-ink-muted)] mb-3">
          Weighted point breakdown showing which pillars drive each market's Attractiveness score
        </p>
        <EChart option={contribOption} height={350} />
      </div>
    </div>
  );
}
