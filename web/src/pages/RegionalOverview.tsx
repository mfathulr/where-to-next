import { useMemo } from "react";
import type { EChartsOption } from "echarts";
import { EChart } from "../components/EChart";
import { COUNTRY_COLORS, fmtNum } from "../lib/palette";
import type { CountryWindowSummary } from "../types/data";

interface Props {
  summaries: CountryWindowSummary[];
  startYear: number;
  endYear: number;
  onChangeWindow: (start: number, end: number) => void;
}

export function RegionalOverview({ summaries, startYear, endYear, onChangeWindow }: Props) {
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
      [...summaries].sort((a, b) => (b.gdp_growth_avg_pct ?? -99) - (a.gdp_growth_avg_pct ?? -99))[0],
    [summaries],
  );
  const lowestCpi = useMemo(
    () =>
      [...summaries].sort((a, b) => (a.inflation_avg_pct ?? 99) - (b.inflation_avg_pct ?? 99))[0],
    [summaries],
  );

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
          return [
            `<strong>${s.country_name}</strong> (${s.analysis_role})`,
            `GDP per capita PPP: Intl$ ${fmtNum(s.gdp_per_capita_ppp_latest, 0)}`,
            `Avg real GDP growth: ${fmtNum(s.gdp_growth_avg_pct, 2, "%")}`,
            `Growth volatility: ${fmtNum(s.gdp_growth_volatility_pct, 2, " pp")}`,
            `Nominal GDP: US$ ${fmtNum(gdpBn, 1, " Bn")}`,
            `Data coverage: ${fmtNum(s.overall_coverage_pct, 1, "%")}`,
          ].join("<br/>");
        },
      },
      grid: { left: 64, right: 32, top: 28, bottom: 52 },
      xAxis: {
        type: "value",
        name: "GDP per capita, PPP (Intl $)",
        nameLocation: "middle",
        nameGap: 32,
        splitLine: { lineStyle: { color: "#E2E8F0" } },
      },
      yAxis: {
        type: "value",
        name: "Avg real GDP growth (%)",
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
              symbolSize: Math.max(18, Math.min(54, Math.sqrt(gdpBn) * 1.45)),
              itemStyle: {
                color: COUNTRY_COLORS[s.country_name] ?? "#0F5132",
                opacity: 0.88,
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
  }, [summaries]);

  const growthBarOption: EChartsOption = useMemo(() => {
    const ordered = [...summaries].sort(
      (a, b) => (a.gdp_growth_avg_pct ?? 0) - (b.gdp_growth_avg_pct ?? 0),
    );
    return {
      tooltip: {
        trigger: "axis",
        axisPointer: { type: "shadow" },
      },
      legend: { bottom: 0, textStyle: { color: "#475569", fontSize: 12 } },
      grid: { left: 96, right: 24, top: 16, bottom: 42 },
      xAxis: {
        type: "value",
        name: "%",
        splitLine: { lineStyle: { color: "#E2E8F0" } },
      },
      yAxis: {
        type: "category",
        data: ordered.map((s) => s.country_name),
        axisLine: { lineStyle: { color: "#CBD5E1" } },
      },
      series: [
        {
          name: "Avg GDP growth (%)",
          type: "bar",
          barMaxWidth: 18,
          data: ordered.map((s) => ({
            value: s.gdp_growth_avg_pct !== null ? Number(s.gdp_growth_avg_pct.toFixed(2)) : 0,
            itemStyle: { color: COUNTRY_COLORS[s.country_name] ?? "#0F5132", borderRadius: [0, 3, 3, 0] },
          })),
        },
        {
          name: "Growth volatility (StdDev pp)",
          type: "bar",
          barMaxWidth: 14,
          data: ordered.map((s) => ({
            value:
              s.gdp_growth_volatility_pct !== null
                ? Number(s.gdp_growth_volatility_pct.toFixed(2))
                : 0,
            itemStyle: { color: "#94A3B8", borderRadius: [0, 3, 3, 0] },
          })),
        },
      ],
    };
  }, [summaries]);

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
          barMaxWidth: 22,
          data: ordered.map((s) => ({
            value: s.inflation_avg_pct !== null ? Number(s.inflation_avg_pct.toFixed(2)) : 0,
            itemStyle: {
              color:
                (s.inflation_avg_pct ?? 0) > 4.0
                  ? "#B42318"
                  : COUNTRY_COLORS[s.country_name] ?? "#0F5132",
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
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Regional Overview (ASEAN-6)
          </h1>
          <p className="mt-1 text-sm text-slate-600 max-w-2xl">
            Macroeconomic scale, growth consistency, purchasing power, and price stability
            evaluated over an identical multi-year observation window.
          </p>
        </div>

        <div className="flex items-center gap-3 bg-white border border-[#DDE3EA] rounded-md px-3.5 py-2 text-sm">
          <span className="text-slate-600 font-medium">Window</span>
          <select
            aria-label="Start year"
            value={startYear}
            onChange={(e) => onChangeWindow(Number(e.target.value), Math.max(Number(e.target.value) + 1, endYear))}
            className="font-num border border-slate-300 rounded px-2 py-1 text-slate-900 bg-white"
          >
            {Array.from({ length: 16 }, (_, i) => 2005 + i).map((yr) => (
              <option key={yr} value={yr}>
                {yr}
              </option>
            ))}
          </select>
          <span className="text-slate-400">to</span>
          <select
            aria-label="End year"
            value={endYear}
            onChange={(e) => onChangeWindow(Math.min(startYear, Number(e.target.value) - 1), Number(e.target.value))}
            className="font-num border border-slate-300 rounded px-2 py-1 text-slate-900 bg-white"
          >
            {Array.from({ length: 15 }, (_, i) => 2010 + i).map((yr) => (
              <option key={yr} value={yr}>
                {yr}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-[#DDE3EA] rounded-md p-4">
          <p className="text-xs font-medium text-slate-500">Combined ASEAN-6 GDP</p>
          <p className="mt-1.5 text-2xl font-semibold font-num text-slate-900">
            US$ {fmtNum(totalGdpTn, 2)}T
          </p>
          <p className="mt-1 text-xs text-slate-500">Latest nominal GDP in window</p>
        </div>
        <div className="bg-white border border-[#DDE3EA] rounded-md p-4">
          <p className="text-xs font-medium text-slate-500">Combined Population</p>
          <p className="mt-1.5 text-2xl font-semibold font-num text-slate-900">
            {fmtNum(totalPopM, 0)}M
          </p>
          <p className="mt-1 text-xs text-slate-500">Total addressable consumer base</p>
        </div>
        <div className="bg-white border border-[#DDE3EA] rounded-md p-4">
          <p className="text-xs font-medium text-slate-500">Fastest Average Growth</p>
          <p className="mt-1.5 text-2xl font-semibold text-slate-900">
            {fastest?.country_name ?? "N/A"}
          </p>
          <p className="mt-1 text-xs font-num text-emerald-700">
            {fmtNum(fastest?.gdp_growth_avg_pct, 2, "% / yr")} (vol{" "}
            {fmtNum(fastest?.gdp_growth_volatility_pct, 2, " pp")})
          </p>
        </div>
        <div className="bg-white border border-[#DDE3EA] rounded-md p-4">
          <p className="text-xs font-medium text-slate-500">Lowest Average Inflation</p>
          <p className="mt-1.5 text-2xl font-semibold text-slate-900">
            {lowestCpi?.country_name ?? "N/A"}
          </p>
          <p className="mt-1 text-xs font-num text-slate-600">
            {fmtNum(lowestCpi?.inflation_avg_pct, 2, "% / yr")} avg CPI
          </p>
        </div>
      </div>

      <div className="bg-white border border-[#DDE3EA] rounded-md p-5">
        <div className="mb-2">
          <h2 className="text-base font-semibold text-slate-900">
            Purchasing Power (PPP) vs. Real GDP Growth ({startYear}-{endYear})
          </h2>
          <p className="text-xs text-slate-500">
            Bubble area scales with nominal GDP (US$). GDP per capita PPP adjusts for local price
            levels but does not represent median household income.
          </p>
        </div>
        <EChart option={scatterOption} height={380} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-white border border-[#DDE3EA] rounded-md p-5">
          <h2 className="text-base font-semibold text-slate-900 mb-1">
            Growth Rate vs. Growth Volatility
          </h2>
          <p className="text-xs text-slate-500 mb-3">
            Pairing mean growth with sample standard deviation separates steady expanders from
            cyclical markets.
          </p>
          <EChart option={growthBarOption} height={320} />
        </div>

        <div className="bg-white border border-[#DDE3EA] rounded-md p-5">
          <h2 className="text-base font-semibold text-slate-900 mb-1">
            Average Annual CPI Inflation
          </h2>
          <p className="text-xs text-slate-500 mb-3">
            Dashed line marks the 4% upper comfort threshold used in the inflation risk model.
          </p>
          <EChart option={cpiBarOption} height={320} />
        </div>
      </div>

      <div className="bg-white border border-[#DDE3EA] rounded-md overflow-hidden">
        <div className="px-5 py-4 border-b border-[#DDE3EA]">
          <h2 className="text-base font-semibold text-slate-900">
            ASEAN-6 Comparison Table ({startYear}-{endYear})
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 text-slate-600 border-b border-[#DDE3EA]">
              <tr>
                <th className="py-2.5 px-4 font-medium">Country</th>
                <th className="py-2.5 px-4 font-medium">Role</th>
                <th className="py-2.5 px-4 font-medium text-right">GDP (US$ Bn)</th>
                <th className="py-2.5 px-4 font-medium text-right">GDP/Cap PPP</th>
                <th className="py-2.5 px-4 font-medium text-right">Avg Growth</th>
                <th className="py-2.5 px-4 font-medium text-right">Volatility</th>
                <th className="py-2.5 px-4 font-medium text-right">Avg CPI</th>
                <th className="py-2.5 px-4 font-medium text-right">Internet</th>
                <th className="py-2.5 px-4 font-medium text-right">Coverage</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {[...summaries]
                .sort((a, b) => (b.gdp_current_usd_latest ?? 0) - (a.gdp_current_usd_latest ?? 0))
                .map((s) => (
                  <tr key={s.country_iso3} className="hover:bg-slate-50/70">
                    <td className="py-2.5 px-4 font-medium text-slate-900 flex items-center gap-2">
                      <span
                        className="inline-block w-2.5 h-2.5 rounded-full"
                        style={{ backgroundColor: COUNTRY_COLORS[s.country_name] ?? "#0F5132" }}
                      />
                      {s.country_name}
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
                    <td className="py-2.5 px-4 text-right font-num">
                      {fmtNum(s.gdp_growth_volatility_pct, 2, " pp")}
                    </td>
                    <td className="py-2.5 px-4 text-right font-num">
                      {fmtNum(s.inflation_avg_pct, 2, "%")}
                    </td>
                    <td className="py-2.5 px-4 text-right font-num">
                      {fmtNum(s.internet_users_pct_latest, 1, "%")}
                    </td>
                    <td className="py-2.5 px-4 text-right font-num text-slate-600">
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
