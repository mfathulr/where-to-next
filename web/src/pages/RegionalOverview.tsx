import { useMemo } from "react";
import type { EChartsOption } from "echarts";
import { EChart } from "../components/EChart";
import { COUNTRY_COLORS, fmtNum } from "../lib/palette";
import type {
  CountryWindowSummary,
  MarketAssessmentRow,
  MarketIntelligenceBundle,
} from "../types/data";

interface Props {
  bundle: MarketIntelligenceBundle;
  summaries: CountryWindowSummary[];
  assessed: MarketAssessmentRow[];
  startYear: number;
  endYear: number;
  onChangeWindow: (start: number, end: number) => void;
}

export function RegionalOverview({
  bundle,
  summaries,
  assessed,
  startYear,
  endYear,
  onChangeWindow,
}: Props) {
  const totalGdpTn = useMemo(
    () => summaries.reduce((acc, s) => acc + (s.gdp_current_usd_latest ?? 0), 0) / 1e12,
    [summaries],
  );
  const totalPopM = useMemo(
    () => summaries.reduce((acc, s) => acc + (s.population_latest ?? 0), 0) / 1e6,
    [summaries],
  );
  const fastest = useMemo(
    () =>
      [...summaries].sort(
        (a, b) => (b.gdp_growth_avg_pct ?? -99) - (a.gdp_growth_avg_pct ?? -99),
      )[0],
    [summaries],
  );
  const lowestCpi = useMemo(
    () =>
      [...summaries].sort((a, b) => (a.inflation_avg_pct ?? 99) - (b.inflation_avg_pct ?? 99))[0],
    [summaries],
  );

  const imfProjectedGdp = useMemo(() => {
    const map = new Map<string, number>();
    summaries.forEach((s) => {
      const vals = bundle.imf_outlook
        .filter(
          (r) =>
            r.country_iso3 === s.country_iso3 &&
            r.indicator_code === "NGDP_RPCH" &&
            r.year >= 2026 &&
            r.year <= 2030 &&
            r.value !== null,
        )
        .map((r) => r.value as number);
      if (vals.length > 0) {
        map.set(s.country_iso3, vals.reduce((a, b) => a + b, 0) / vals.length);
      }
    });
    return map;
  }, [bundle.imf_outlook, summaries]);

  const topCandidate = assessed[0];
  const topSummary = summaries.find((s) => s.country_iso3 === topCandidate?.country_iso3);
  const topImfProj = topCandidate ? imfProjectedGdp.get(topCandidate.country_iso3) : undefined;

  const scatterOption: EChartsOption = useMemo(() => {
    const valid = summaries.filter(
      (s) => s.gdp_per_capita_ppp_latest !== null && s.gdp_growth_avg_pct !== null,
    );
    return {
      tooltip: {
        trigger: "item",
        formatter: (params: unknown) => {
          const p = params as { data: { summary: CountryWindowSummary } };
          const s = p.data.summary;
          const gdpBn = s.gdp_current_usd_latest ? s.gdp_current_usd_latest / 1e9 : null;
          const proj = imfProjectedGdp.get(s.country_iso3);
          return [
            `<strong>${s.country_name}</strong> (${s.analysis_role})`,
            `GDP per capita PPP: Intl$ ${fmtNum(s.gdp_per_capita_ppp_latest, 0)}`,
            `Avg real GDP growth (${startYear}-${endYear}): ${fmtNum(s.gdp_growth_avg_pct, 2, "%")}`,
            `IMF 2026-2030 proj growth: ${fmtNum(proj, 2, "%")}`,
            `Growth volatility: ${fmtNum(s.gdp_growth_volatility_pct, 2, " pp")}`,
            `Nominal GDP: US$ ${fmtNum(gdpBn, 1, " Bn")}`,
            `Coverage: ${fmtNum(s.overall_coverage_pct, 1, "%")}`,
          ].join("<br/>");
        },
      },
      grid: { left: 60, right: 28, top: 24, bottom: 50 },
      xAxis: {
        type: "value",
        name: "GDP per capita, PPP (Intl $)",
        nameLocation: "middle",
        nameGap: 32,
        axisLabel: { color: "#475569", fontFamily: "IBM Plex Mono", fontSize: 11 },
        splitLine: { lineStyle: { color: "#E2E8F0" } },
      },
      yAxis: {
        type: "value",
        name: "Avg real GDP growth (%)",
        axisLabel: { color: "#475569", fontFamily: "IBM Plex Mono", fontSize: 11 },
        splitLine: { lineStyle: { color: "#E2E8F0" } },
      },
      series: [
        {
          type: "scatter",
          data: valid.map((s) => {
            const gdpBn = (s.gdp_current_usd_latest ?? 200e9) / 1e9;
            return {
              name: s.country_name,
              value: [s.gdp_per_capita_ppp_latest, s.gdp_growth_avg_pct],
              symbolSize: Math.max(18, Math.min(52, Math.sqrt(gdpBn) * 1.4)),
              itemStyle: {
                color: COUNTRY_COLORS[s.country_name] ?? "#0F5132",
                opacity: 0.9,
                borderColor: "#FFFFFF",
                borderWidth: 1.5,
              },
              label: {
                show: true,
                position: "top",
                formatter: s.country_name,
                color: "#0F172A",
                fontSize: 12,
                fontWeight: 500,
              },
              summary: s,
            };
          }),
        },
      ],
    };
  }, [summaries, imfProjectedGdp, startYear, endYear]);

  const outlookOption: EChartsOption = useMemo(() => {
    const ordered = [...summaries].sort(
      (a, b) => (imfProjectedGdp.get(a.country_iso3) ?? 0) - (imfProjectedGdp.get(b.country_iso3) ?? 0),
    );
    return {
      tooltip: { trigger: "axis", axisPointer: { type: "shadow" } },
      legend: { bottom: 0, textStyle: { color: "#475569", fontSize: 12 } },
      grid: { left: 96, right: 24, top: 16, bottom: 42 },
      xAxis: {
        type: "value",
        name: "% / yr",
        axisLabel: { color: "#475569", fontFamily: "IBM Plex Mono", fontSize: 11 },
        splitLine: { lineStyle: { color: "#E2E8F0" } },
      },
      yAxis: {
        type: "category",
        data: ordered.map((s) => s.country_name),
        axisLine: { lineStyle: { color: "#CBD5E1" } },
      },
      series: [
        {
          name: `Historical (${startYear}-${endYear})`,
          type: "bar",
          barMaxWidth: 14,
          itemStyle: { color: "#94A3B8", borderRadius: [0, 3, 3, 0] },
          data: ordered.map((s) =>
            s.gdp_growth_avg_pct !== null ? Number(s.gdp_growth_avg_pct.toFixed(2)) : 0,
          ),
        },
        {
          name: "IMF Outlook (2026-2030)",
          type: "bar",
          barMaxWidth: 14,
          itemStyle: { color: "#0F5132", borderRadius: [0, 3, 3, 0] },
          data: ordered.map((s) => {
            const v = imfProjectedGdp.get(s.country_iso3);
            return v !== undefined ? Number(v.toFixed(2)) : 0;
          }),
        },
      ],
    };
  }, [summaries, imfProjectedGdp, startYear, endYear]);

  const cpiBarOption: EChartsOption = useMemo(() => {
    const ordered = [...summaries].sort(
      (a, b) => (a.inflation_avg_pct ?? 0) - (b.inflation_avg_pct ?? 0),
    );
    return {
      tooltip: { trigger: "axis", axisPointer: { type: "shadow" } },
      grid: { left: 96, right: 24, top: 20, bottom: 32 },
      xAxis: {
        type: "value",
        name: "Avg CPI (%)",
        axisLabel: { color: "#475569", fontFamily: "IBM Plex Mono", fontSize: 11 },
        splitLine: { lineStyle: { color: "#E2E8F0" } },
      },
      yAxis: {
        type: "category",
        data: ordered.map((s) => s.country_name),
        axisLine: { lineStyle: { color: "#CBD5E1" } },
      },
      series: [
        {
          type: "bar",
          barMaxWidth: 20,
          data: ordered.map((s) => ({
            value: s.inflation_avg_pct !== null ? Number(s.inflation_avg_pct.toFixed(2)) : 0,
            itemStyle: {
              color: (s.inflation_avg_pct ?? 0) > 4.0 ? "#B42318" : "#64748B",
              borderRadius: [0, 3, 3, 0],
            },
          })),
          markLine: {
            silent: true,
            symbol: "none",
            lineStyle: { color: "#B42318", type: "dashed" },
            label: { formatter: "4% comfort ceiling", color: "#B42318", fontSize: 11 },
            data: [{ xAxis: 4.0 }],
          },
        },
      ],
    };
  }, [summaries]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between border-b border-[#DDE3EA] pb-5">
        <div>
          <h1 className="text-2xl font-medium tracking-tight text-slate-900">
            Regional overview ({startYear}-{endYear})
          </h1>
          <p className="mt-1 text-sm text-slate-600 max-w-2xl">
            Economic scale, growth stability, purchasing power, and IMF 2026-2030 projections across
            ASEAN-6
          </p>
        </div>

        <div className="flex items-center gap-3 bg-white border border-[#DDE3EA] rounded-lg px-3.5 py-2 text-sm">
          <span className="text-slate-600 font-medium">Window</span>
          <select
            aria-label="Start year"
            value={startYear}
            onChange={(e) =>
              onChangeWindow(
                Number(e.target.value),
                Math.max(Number(e.target.value) + 1, endYear),
              )
            }
            className="font-num border border-slate-300 rounded px-2 py-1.5 text-slate-900 bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F5132]"
          >
            {Array.from({ length: 17 }, (_, i) => 2005 + i).map((yr) => (
              <option key={yr} value={yr}>
                {yr}
              </option>
            ))}
          </select>
          <span className="text-slate-400">to</span>
          <select
            aria-label="End year"
            value={endYear}
            onChange={(e) =>
              onChangeWindow(
                Math.min(startYear, Number(e.target.value) - 1),
                Number(e.target.value),
              )
            }
            className="font-num border border-slate-300 rounded px-2 py-1.5 text-slate-900 bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F5132]"
          >
            {Array.from({ length: 16 }, (_, i) => 2010 + i).map((yr) => (
              <option key={yr} value={yr}>
                {yr}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Asymmetric Executive Lead Strip */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-7 bg-white border border-[#DDE3EA] rounded-xl p-5 flex flex-col justify-between">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-xs text-slate-500">Current screening leader (Balanced RAA)</p>
              <div className="mt-1 flex items-baseline gap-2.5">
                <h2 className="text-2xl font-semibold text-slate-900">
                  {topCandidate?.country_name ?? "N/A"}
                </h2>
                <span className="font-num text-xs px-2 py-0.5 rounded bg-emerald-50 text-[#0F5132] border border-emerald-200">
                  #1 · {topCandidate?.country_iso3}
                </span>
              </div>
            </div>
            <div className="text-right">
              <p className="text-xs text-slate-500">RAA score</p>
              <p className="text-2xl font-semibold font-num text-[#0F5132]">
                {fmtNum(topCandidate?.raa_score, 1)}
              </p>
            </div>
          </div>

          <p className="mt-3 text-sm text-slate-600 leading-relaxed">
            {topCandidate?.country_name} combines {fmtNum(topSummary?.gdp_growth_avg_pct, 2, "%")}{" "}
            average real GDP growth ({startYear}-{endYear}) with{" "}
            {fmtNum(topSummary?.gdp_growth_volatility_pct, 2, " pp")} volatility and an IMF
            2026-2030 growth projection of {fmtNum(topImfProj, 2, "%")}. Shortlisted markets still
            require Level 2 commercial due diligence before entry.
          </p>

          <div className="mt-4 pt-3 border-t border-slate-100 flex flex-wrap gap-x-6 gap-y-1 text-xs text-slate-500 font-num">
            <span>Attractiveness: {fmtNum(topCandidate?.attractiveness_score, 1)}</span>
            <span>Country risk: {fmtNum(topCandidate?.risk_score, 1)}</span>
            <span>Coverage: {fmtNum(topCandidate?.overall_coverage_pct, 1, "%")}</span>
          </div>
        </div>

        <div className="lg:col-span-5 grid grid-cols-2 gap-3">
          <div className="bg-white border border-[#DDE3EA] rounded-xl p-4">
            <p className="text-xs text-slate-500">Combined ASEAN-6 GDP</p>
            <p className="mt-1.5 text-xl font-semibold font-num text-slate-900">
              US$ {fmtNum(totalGdpTn, 2)}T
            </p>
            <p className="mt-1 text-xs text-slate-500">Latest nominal in window</p>
          </div>
          <div className="bg-white border border-[#DDE3EA] rounded-xl p-4">
            <p className="text-xs text-slate-500">Combined population</p>
            <p className="mt-1.5 text-xl font-semibold font-num text-slate-900">
              {fmtNum(totalPopM, 0)}M
            </p>
            <p className="mt-1 text-xs text-slate-500">Six-market total</p>
          </div>
          <div className="bg-white border border-[#DDE3EA] rounded-xl p-4">
            <p className="text-xs text-slate-500">Fastest 10Y growth</p>
            <p className="mt-1.5 text-lg font-semibold text-slate-900">
              {fastest?.country_name ?? "N/A"}
            </p>
            <p className="mt-0.5 text-xs font-num text-[#0F5132]">
              {fmtNum(fastest?.gdp_growth_avg_pct, 2, "% / yr")}
            </p>
          </div>
          <div className="bg-white border border-[#DDE3EA] rounded-xl p-4">
            <p className="text-xs text-slate-500">Lowest average CPI</p>
            <p className="mt-1.5 text-lg font-semibold text-slate-900">
              {lowestCpi?.country_name ?? "N/A"}
            </p>
            <p className="mt-0.5 text-xs font-num text-slate-600">
              {fmtNum(lowestCpi?.inflation_avg_pct, 2, "% / yr")}
            </p>
          </div>
        </div>
      </div>

      {/* Primary Hero Visual */}
      <div className="bg-white border border-[#DDE3EA] rounded-xl p-5">
        <div className="mb-2">
          <h2 className="text-base font-medium text-slate-900">
            Purchasing power (PPP) vs. real GDP growth ({startYear}-{endYear})
          </h2>
          <p className="text-xs text-slate-500">
            Bubble area scales with nominal GDP (US$). Hover any market to inspect its IMF 2026-2030
            projection and growth volatility
          </p>
        </div>
        <EChart option={scatterOption} height={380} />
      </div>

      {/* Asymmetric Secondary Visuals: Forward Outlook vs. Inflation */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-7 bg-white border border-[#DDE3EA] rounded-xl p-5">
          <h2 className="text-base font-medium text-slate-900 mb-1">
            Historical growth vs. IMF 2026-2030 outlook
          </h2>
          <p className="text-xs text-slate-500 mb-3">
            Compares realized World Bank growth against official IMF World Economic Outlook
            medium-term projections
          </p>
          <EChart option={outlookOption} height={310} />
        </div>

        <div className="lg:col-span-5 bg-white border border-[#DDE3EA] rounded-xl p-5">
          <h2 className="text-base font-medium text-slate-900 mb-1">Average annual CPI inflation</h2>
          <p className="text-xs text-slate-500 mb-3">
            Dashed line marks the 4% comfort ceiling used in the risk score
          </p>
          <EChart option={cpiBarOption} height={310} />
        </div>
      </div>

      {/* Comparison Table */}
      <div className="bg-white border border-[#DDE3EA] rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-[#DDE3EA]">
          <h2 className="text-base font-medium text-slate-900">
            ASEAN-6 comparison table ({startYear}-{endYear} + IMF outlook)
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 text-slate-600 border-b border-[#DDE3EA]">
              <tr>
                <th className="py-2.5 px-4 font-medium">Country</th>
                <th className="py-2.5 px-4 font-medium">Role</th>
                <th className="py-2.5 px-4 font-medium text-right">GDP ($Bn)</th>
                <th className="py-2.5 px-4 font-medium text-right">GDP/Cap PPP</th>
                <th className="py-2.5 px-4 font-medium text-right">Hist growth</th>
                <th className="py-2.5 px-4 font-medium text-right">IMF 26-30</th>
                <th className="py-2.5 px-4 font-medium text-right">Volatility</th>
                <th className="py-2.5 px-4 font-medium text-right">Avg CPI</th>
                <th className="py-2.5 px-4 font-medium text-right">Coverage</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {[...summaries]
                .sort((a, b) => (b.gdp_current_usd_latest ?? 0) - (a.gdp_current_usd_latest ?? 0))
                .map((s) => (
                  <tr key={s.country_iso3} className="hover:bg-slate-50/70">
                    <td className="py-2.5 px-4 font-medium text-slate-900">
                      <span className="inline-flex items-center gap-2">
                        <span
                          className="inline-block w-2 h-2 rounded-full"
                          style={{ backgroundColor: COUNTRY_COLORS[s.country_name] ?? "#0F5132" }}
                        />
                        {s.country_name}
                        <span className="font-num text-xs text-slate-400">{s.country_iso3}</span>
                      </span>
                    </td>
                    <td className="py-2.5 px-4 text-slate-600">{s.analysis_role}</td>
                    <td className="py-2.5 px-4 text-right font-num">
                      {fmtNum(
                        s.gdp_current_usd_latest ? s.gdp_current_usd_latest / 1e9 : null,
                        1,
                      )}
                    </td>
                    <td className="py-2.5 px-4 text-right font-num">
                      {fmtNum(s.gdp_per_capita_ppp_latest, 0)}
                    </td>
                    <td className="py-2.5 px-4 text-right font-num">
                      {fmtNum(s.gdp_growth_avg_pct, 2, "%")}
                    </td>
                    <td className="py-2.5 px-4 text-right font-num text-[#0F5132] font-medium">
                      {fmtNum(imfProjectedGdp.get(s.country_iso3), 2, "%")}
                    </td>
                    <td className="py-2.5 px-4 text-right font-num">
                      {fmtNum(s.gdp_growth_volatility_pct, 2, " pp")}
                    </td>
                    <td className="py-2.5 px-4 text-right font-num">
                      {fmtNum(s.inflation_avg_pct, 2, "%")}
                    </td>
                    <td className="py-2.5 px-4 text-right font-num text-slate-500">
                      {fmtNum(s.overall_coverage_pct, 1, "%")}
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
