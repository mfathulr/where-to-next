import { useMemo, useState } from "react";
import type { EChartsOption } from "echarts";
import { EChart } from "../components/EChart";
import { COUNTRY_COLORS, fmtNum } from "../lib/palette";
import type { CountryWindowSummary, MarketIntelligenceBundle } from "../types/data";

interface Props {
  bundle: MarketIntelligenceBundle;
  summaries: CountryWindowSummary[];
}

export function CountryIntelligence({ bundle, summaries }: Props) {
  const [selectedIso, setSelectedIso] = useState<string>("VNM");
  const [selectedInd, setSelectedInd] = useState<string>("NY.GDP.MKTP.KD.ZG");

  const activeCountry = useMemo(
    () => summaries.find((s) => s.country_iso3 === selectedIso) ?? summaries[0],
    [summaries, selectedIso],
  );
  const baseline = useMemo(
    () => summaries.find((s) => s.is_baseline) ?? summaries[0],
    [summaries],
  );

  const indicatorMeta = useMemo(
    () => bundle.indicators.find((i) => i.code === selectedInd) ?? bundle.indicators[0],
    [bundle.indicators, selectedInd],
  );

  const histOption: EChartsOption = useMemo(() => {
    const rows = bundle.panel
      .filter((r) => r.country_iso3 === selectedIso && r.indicator_code === selectedInd)
      .sort((a, b) => a.year - b.year);
    const color = COUNTRY_COLORS[activeCountry?.country_name ?? ""] ?? "#0F5132";
    return {
      tooltip: { trigger: "axis" },
      grid: { left: 60, right: 24, top: 24, bottom: 36 },
      xAxis: {
        type: "category",
        data: rows.map((r) => r.year),
        axisLine: { lineStyle: { color: "#CBD5E1" } },
      },
      yAxis: {
        type: "value",
        splitLine: { lineStyle: { color: "#E2E8F0" } },
      },
      series: [
        {
          name: indicatorMeta?.name ?? selectedInd,
          type: "line",
          smooth: false,
          symbolSize: 7,
          data: rows.map((r) => (r.value !== null ? Number(r.value.toFixed(2)) : null)),
          lineStyle: { width: 2.5, color },
          itemStyle: { color },
          areaStyle: { color, opacity: 0.08 },
        },
      ],
    };
  }, [bundle.panel, selectedIso, selectedInd, activeCountry, indicatorMeta]);

  const buildImfOption = (code: string, label: string): EChartsOption => {
    const rows = bundle.imf_outlook
      .filter((r) => r.country_iso3 === selectedIso && r.indicator_code === code && r.year >= 2015)
      .sort((a, b) => a.year - b.year);
    const years = rows.map((r) => r.year);
    const lastHistIdx = rows.reduce((acc, r, idx) => (!r.is_projection ? idx : acc), -1);

    const histSeries = rows.map((r) =>
      !r.is_projection && r.value !== null ? Number(r.value.toFixed(2)) : null,
    );
    const projSeries = rows.map((r, idx) => {
      if (idx === lastHistIdx && r.value !== null) return Number(r.value.toFixed(2));
      return r.is_projection && r.value !== null ? Number(r.value.toFixed(2)) : null;
    });

    return {
      tooltip: { trigger: "axis" },
      legend: { bottom: 0, textStyle: { color: "#475569", fontSize: 12 } },
      grid: { left: 52, right: 20, top: 20, bottom: 42 },
      xAxis: { type: "category", data: years },
      yAxis: { type: "value", name: "%", splitLine: { lineStyle: { color: "#E2E8F0" } } },
      series: [
        {
          name: `${label} (Historical)`,
          type: "line",
          data: histSeries,
          symbolSize: 6,
          lineStyle: { width: 2.5, color: "#1D4ED8" },
          itemStyle: { color: "#1D4ED8" },
        },
        {
          name: `${label} (IMF Projection)`,
          type: "line",
          data: projSeries,
          symbolSize: 6,
          lineStyle: { width: 2.5, type: "dashed", color: "#C2410C" },
          itemStyle: { color: "#C2410C" },
        },
      ],
    };
  };

  const imfGdpOption = useMemo(
    () => buildImfOption("NGDP_RPCH", "Real GDP growth"),
    [bundle.imf_outlook, selectedIso],
  );
  const imfCpiOption = useMemo(
    () => buildImfOption("PCPIPCH", "CPI inflation"),
    [bundle.imf_outlook, selectedIso],
  );

  if (!activeCountry) return null;

  const gdpRatio =
    activeCountry.gdp_current_usd_latest && baseline?.gdp_current_usd_latest
      ? activeCountry.gdp_current_usd_latest / baseline.gdp_current_usd_latest
      : null;
  const pppRatio =
    activeCountry.gdp_per_capita_ppp_latest && baseline?.gdp_per_capita_ppp_latest
      ? activeCountry.gdp_per_capita_ppp_latest / baseline.gdp_per_capita_ppp_latest
      : null;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between border-b border-[#DDE3EA] pb-5">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Country Intelligence
          </h1>
          <p className="mt-1 text-sm text-slate-600 max-w-2xl">
            Inspect historical World Bank series, compare against the Indonesia home baseline, and
            verify medium-term IMF World Economic Outlook projections.
          </p>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {summaries.map((s) => {
            const active = s.country_iso3 === selectedIso;
            return (
              <button
                key={s.country_iso3}
                type="button"
                onClick={() => setSelectedIso(s.country_iso3)}
                className={`px-3 py-1.5 text-sm rounded-md border transition-colors cursor-pointer ${
                  active
                    ? "bg-[#0F5132] text-white border-[#0F5132] font-medium"
                    : "bg-white text-slate-700 border-[#DDE3EA] hover:bg-slate-50"
                }`}
              >
                {s.country_name}
              </button>
            );
          })}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-[#DDE3EA] rounded-md p-4">
          <p className="text-xs text-slate-500">Nominal GDP (Latest)</p>
          <p className="mt-1 text-xl font-semibold font-num text-slate-900">
            US$ {fmtNum(activeCountry.gdp_current_usd_latest ? activeCountry.gdp_current_usd_latest / 1e9 : null, 1, " Bn")}
          </p>
          <p className="mt-1 text-xs text-slate-500 font-num">
            {fmtNum(gdpRatio, 2, "x")} vs. Indonesia baseline
          </p>
        </div>
        <div className="bg-white border border-[#DDE3EA] rounded-md p-4">
          <p className="text-xs text-slate-500">GDP per Capita (PPP)</p>
          <p className="mt-1 text-xl font-semibold font-num text-slate-900">
            Intl$ {fmtNum(activeCountry.gdp_per_capita_ppp_latest, 0)}
          </p>
          <p className="mt-1 text-xs text-slate-500 font-num">
            {fmtNum(pppRatio, 2, "x")} vs. Indonesia baseline
          </p>
        </div>
        <div className="bg-white border border-[#DDE3EA] rounded-md p-4">
          <p className="text-xs text-slate-500">Trade Openness & FDI</p>
          <p className="mt-1 text-xl font-semibold font-num text-slate-900">
            {fmtNum(activeCountry.trade_openness_avg_pct_gdp, 1, "% GDP")}
          </p>
          <p className="mt-1 text-xs text-slate-500 font-num">
            FDI inflows: {fmtNum(activeCountry.fdi_inflows_avg_pct_gdp, 2, "% GDP")}
          </p>
        </div>
        <div className="bg-white border border-[#DDE3EA] rounded-md p-4">
          <p className="text-xs text-slate-500">Digital & Fiscal Snapshot</p>
          <p className="mt-1 text-xl font-semibold font-num text-slate-900">
            {fmtNum(activeCountry.internet_users_pct_latest, 1, "% online")}
          </p>
          <p className="mt-1 text-xs text-slate-500 font-num">
            Debt proxy: {fmtNum(activeCountry.fiscal_debt_proxy_pct_gdp, 1, "% GDP")}
          </p>
        </div>
      </div>

      <div className="bg-white border border-[#DDE3EA] rounded-md p-5">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Historical World Bank Series ({activeCountry.country_name})
            </h2>
            <p className="text-xs text-slate-500">{indicatorMeta?.note}</p>
          </div>
          <select
            aria-label="Select indicator"
            value={selectedInd}
            onChange={(e) => setSelectedInd(e.target.value)}
            className="text-sm border border-slate-300 rounded-md px-3 py-1.5 bg-white text-slate-900 max-w-sm"
          >
            {bundle.indicators.map((ind) => (
              <option key={ind.code} value={ind.code}>
                {ind.name} ({ind.code})
              </option>
            ))}
          </select>
        </div>
        <EChart option={histOption} height={350} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-white border border-[#DDE3EA] rounded-md p-5">
          <h2 className="text-base font-semibold text-slate-900 mb-1">
            IMF WEO Real GDP Growth: Actual vs. Projection
          </h2>
          <p className="text-xs text-slate-500 mb-3">
            Solid line marks historical actuals; dashed orange line marks official IMF projections.
          </p>
          <EChart option={imfGdpOption} height={310} />
        </div>

        <div className="bg-white border border-[#DDE3EA] rounded-md p-5">
          <h2 className="text-base font-semibold text-slate-900 mb-1">
            IMF WEO CPI Inflation: Actual vs. Projection
          </h2>
          <p className="text-xs text-slate-500 mb-3">
            Forward-looking inflation trajectory published by the IMF World Economic Outlook.
          </p>
          <EChart option={imfCpiOption} height={310} />
        </div>
      </div>
    </div>
  );
}
