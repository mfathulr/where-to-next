import { useMemo } from "react";
import type { EChartsOption } from "echarts";
import { EChart } from "../components/EChart";
import {
  COUNTRY_COLORS,
  DIMENSION_COLORS,
  DIMENSION_LABELS,
  fmtNum,
  quadrantBadgeClass,
} from "../lib/palette";
import type {
  AttractivenessDim,
  MarketAssessmentRow,
  NormalizationMethod,
} from "../types/data";

interface Props {
  assessed: MarketAssessmentRow[];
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

export function MarketAssessment({ assessed, method, onChangeMethod }: Props) {
  const matrixOption: EChartsOption = useMemo(() => {
    if (assessed.length === 0) return {};
    const attrCut = assessed[0].attractiveness_cutoff;
    const riskCut = assessed[0].risk_cutoff;

    return {
      tooltip: {
        trigger: "item",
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
        splitLine: { lineStyle: { color: "#E2E8F0" } },
      },
      yAxis: {
        type: "value",
        min: 0,
        max: 100,
        name: "Market Attractiveness (0-100)",
        splitLine: { lineStyle: { color: "#E2E8F0" } },
      },
      series: [
        {
          type: "scatter",
          data: assessed.map((r) => ({
            name: r.country_name,
            value: [r.risk_score, r.attractiveness_score],
            symbolSize: Math.max(20, Math.min(52, r.raa_score * 0.95)),
            itemStyle: {
              color: COUNTRY_COLORS[r.country_name] ?? "#0F5132",
              opacity: 0.9,
              borderColor: "#FFFFFF",
              borderWidth: 2,
            },
            label: {
              show: true,
              position: "top",
              formatter: `${r.country_name} (${r.raa_score.toFixed(1)})`,
              color: "#0F172A",
              fontSize: 12,
              fontWeight: 500,
            },
            row: r,
          })),
          markLine: {
            silent: true,
            symbol: "none",
            lineStyle: { color: "#64748B", type: "dashed", width: 1 },
            data: [
              { yAxis: attrCut, label: { formatter: `Median attr (${attrCut})`, position: "insideEndTop" } },
              { xAxis: riskCut, label: { formatter: `Median risk (${riskCut})`, position: "insideEndTop" } },
            ],
          },
          markArea: {
            silent: true,
            itemStyle: { color: "rgba(15, 81, 50, 0.05)" },
            label: {
              show: true,
              position: "insideTopLeft",
              color: "#0F5132",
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
  }, [assessed]);

  const raaBarOption: EChartsOption = useMemo(() => {
    const ordered = [...assessed].sort((a, b) => a.raa_score - b.raa_score);
    return {
      tooltip: { trigger: "axis", axisPointer: { type: "shadow" } },
      grid: { left: 96, right: 44, top: 16, bottom: 24 },
      xAxis: { type: "value", splitLine: { lineStyle: { color: "#E2E8F0" } } },
      yAxis: { type: "category", data: ordered.map((r) => r.country_name) },
      series: [
        {
          type: "bar",
          barMaxWidth: 24,
          data: ordered.map((r) => ({
            value: r.raa_score,
            itemStyle: {
              color: r.raa_rank === 1 ? "#0F5132" : "#94A3B8",
              borderRadius: [0, 3, 3, 0],
            },
          })),
          label: { show: true, position: "right", formatter: "{c}", fontFamily: "IBM Plex Mono" },
        },
      ],
    };
  }, [assessed]);

  const contribOption: EChartsOption = useMemo(() => {
    return {
      tooltip: { trigger: "axis", axisPointer: { type: "shadow" } },
      legend: { bottom: 0, textStyle: { color: "#475569", fontSize: 12 } },
      grid: { left: 48, right: 20, top: 20, bottom: 54 },
      xAxis: { type: "category", data: assessed.map((r) => r.country_name) },
      yAxis: {
        type: "value",
        max: 100,
        name: "Weighted points",
        splitLine: { lineStyle: { color: "#E2E8F0" } },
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
  }, [assessed]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between border-b border-[#DDE3EA] pb-5">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Market Assessment
          </h1>
          <p className="mt-1 text-sm text-slate-600 max-w-2xl">
            Attractiveness and Country Risk are scored independently (0-100) before calculating
            Risk-Adjusted Attractiveness: RAA = Attractiveness x (1 - Risk / 100).
          </p>
        </div>

        <div className="inline-flex rounded-lg border border-[#DDE3EA] bg-white p-1 text-sm">
          {(["percentile", "min_max"] as NormalizationMethod[]).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => onChangeMethod(m)}
              className={`min-h-[36px] px-3.5 py-1.5 rounded-md transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F5132] ${
                method === m
                  ? "bg-[#0F5132] text-white font-medium"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              {m === "percentile" ? "Percentile (default)" : "Min-Max"}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-7 bg-white border border-[#DDE3EA] rounded-md p-5">
          <h2 className="text-base font-semibold text-slate-900 mb-1">
            Strategic Positioning Matrix
          </h2>
          <p className="text-xs text-slate-500 mb-2">
            Shaded upper-left quadrant marks Strong Candidates (above-median attractiveness and
            below-median risk).
          </p>
          <EChart option={matrixOption} height={410} />
        </div>

        <div className="lg:col-span-5 bg-white border border-[#DDE3EA] rounded-md p-5">
          <h2 className="text-base font-semibold text-slate-900 mb-1">
            Risk-Adjusted Attractiveness (RAA)
          </h2>
          <p className="text-xs text-slate-500 mb-2">
            Internal screening index penalizing high-opportunity markets that carry elevated macro
            volatility or fiscal pressure.
          </p>
          <EChart option={raaBarOption} height={410} />
        </div>
      </div>

      <div className="bg-white border border-[#DDE3EA] rounded-md overflow-hidden">
        <div className="px-5 py-4 border-b border-[#DDE3EA]">
          <h2 className="text-base font-semibold text-slate-900">
            Score Breakdown & Recommended Action
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 text-slate-600 border-b border-[#DDE3EA]">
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
            <tbody className="divide-y divide-slate-100">
              {assessed.map((r) => (
                <tr key={r.country_iso3} className="hover:bg-slate-50/70">
                  <td className="py-2.5 px-4 font-num font-semibold text-slate-900">
                    #{r.raa_rank}
                  </td>
                  <td className="py-2.5 px-4 font-medium text-slate-900">{r.country_name}</td>
                  <td className="py-2.5 px-4 text-right font-num">
                    {fmtNum(r.attractiveness_score, 2)}
                  </td>
                  <td className="py-2.5 px-4 text-right font-num">{fmtNum(r.risk_score, 2)}</td>
                  <td className="py-2.5 px-4 text-right font-num font-semibold text-slate-900">
                    {fmtNum(r.raa_score, 2)}
                  </td>
                  <td className="py-2.5 px-4">
                    <span
                      className={`inline-block px-2 py-0.5 text-xs font-medium rounded border ${quadrantBadgeClass(r.quadrant)}`}
                    >
                      {r.quadrant}
                    </span>
                  </td>
                  <td className="py-2.5 px-4 text-slate-600">{r.suggested_action}</td>
                  <td className="py-2.5 px-4 text-right font-num text-slate-600">
                    {fmtNum(r.overall_coverage_pct, 1, "%")}
                  </td>
                  <td className="py-2.5 px-4 text-xs text-slate-500">{r.fiscal_debt_source}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="bg-white border border-[#DDE3EA] rounded-md p-5">
        <h2 className="text-base font-semibold text-slate-900 mb-1">
          Attractiveness Dimension Contributions
        </h2>
        <p className="text-xs text-slate-500 mb-3">
          Weighted point breakdown showing exactly which pillars drive each market's Attractiveness
          score.
        </p>
        <EChart option={contribOption} height={360} />
      </div>
    </div>
  );
}
