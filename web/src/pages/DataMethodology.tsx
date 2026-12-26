import { useMemo, useState } from "react";
import type { EChartsOption } from "echarts";
import { EChart } from "../components/EChart";
import type { MarketIntelligenceBundle } from "../types/data";

interface Props {
  bundle: MarketIntelligenceBundle;
}

export function DataMethodology({ bundle }: Props) {
  const [search, setSearch] = useState("");

  const heatmapOption: EChartsOption = useMemo(() => {
    const countries = Array.from(new Set(bundle.coverage.map((c) => c.country_name))).sort();
    const indicators = Array.from(new Set(bundle.coverage.map((c) => c.indicator_name))).sort();

    const data: [number, number, number][] = [];
    bundle.coverage.forEach((row) => {
      const ci = countries.indexOf(row.country_name);
      const ii = indicators.indexOf(row.indicator_name);
      if (ci >= 0 && ii >= 0) {
        data.push([ci, ii, row.coverage_pct]);
      }
    });

    return {
      tooltip: {
        position: "top",
        formatter: (params: unknown) => {
          const p = params as { value: [number, number, number] };
          return `${countries[p.value[0]]}<br/>${indicators[p.value[1]]}<br/>Coverage: <strong>${p.value[2]}%</strong>`;
        },
      },
      grid: { left: 280, right: 24, top: 16, bottom: 56 },
      xAxis: {
        type: "category",
        data: countries,
        splitArea: { show: true },
        axisLabel: { fontSize: 12, color: "#0F172A" },
      },
      yAxis: {
        type: "category",
        data: indicators,
        splitArea: { show: true },
        axisLabel: { fontSize: 11, color: "#334155", width: 260, overflow: "truncate" },
      },
      visualMap: {
        min: 0,
        max: 100,
        calculable: false,
        orient: "horizontal",
        left: "center",
        bottom: 4,
        inRange: {
          color: ["#FEE2E2", "#FEF3C7", "#A7F3D0", "#0F5132"],
        },
      },
      series: [
        {
          type: "heatmap",
          data,
          label: {
            show: true,
            formatter: (params: unknown) => {
              const p = params as { value: [number, number, number] };
              return `${Math.round(p.value[2])}%`;
            },
            fontSize: 10,
          },
        },
      ],
    };
  }, [bundle.coverage]);

  const filteredIndicators = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return bundle.indicators;
    return bundle.indicators.filter(
      (i) =>
        i.name.toLowerCase().includes(q) ||
        i.code.toLowerCase().includes(q) ||
        i.category.toLowerCase().includes(q),
    );
  }, [bundle.indicators, search]);

  return (
    <div className="space-y-6">
      <div className="border-b border-[#DDE3EA] pb-5">
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
          Data & Methodology
        </h1>
        <p className="mt-1 text-sm text-slate-600 max-w-2xl">
          Audit trail for upstream API snapshots, observation completeness across the 2015-2024
          window, indicator definitions, and active scoring assumptions.
        </p>
      </div>

      <div className="bg-white border border-[#DDE3EA] rounded-md overflow-hidden">
        <div className="px-5 py-4 border-b border-[#DDE3EA]">
          <h2 className="text-base font-semibold text-slate-900">
            Ingestion Snapshots & Freshness
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 text-slate-600 border-b border-[#DDE3EA]">
              <tr>
                <th className="py-2.5 px-4 font-medium">Source</th>
                <th className="py-2.5 px-4 font-medium">Snapshot ID</th>
                <th className="py-2.5 px-4 font-medium">Retrieved (UTC)</th>
                <th className="py-2.5 px-4 font-medium text-right">Rows</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {bundle.ingestion_metadata.map((m) => (
                <tr key={m.source}>
                  <td className="py-2.5 px-4 font-medium text-slate-900">{m.source}</td>
                  <td className="py-2.5 px-4 font-num text-slate-700">{m.snapshot_id}</td>
                  <td className="py-2.5 px-4 font-num text-slate-600">{m.retrieved_at_utc}</td>
                  <td className="py-2.5 px-4 text-right font-num">
                    {m.observation_rows.toLocaleString("en-US")}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="bg-white border border-[#DDE3EA] rounded-md p-5">
        <h2 className="text-base font-semibold text-slate-900 mb-1">
          Non-Null Observation Coverage Heatmap (2015-2024)
        </h2>
        <p className="text-xs text-slate-500 mb-3">
          Missing values stay NULL in DuckDB. Where World Bank central government debt is absent,
          the fiscal risk proxy transparently falls back to IMF General Government Gross Debt.
        </p>
        <EChart option={heatmapOption} height={640} />
      </div>

      <div className="bg-white border border-[#DDE3EA] rounded-md overflow-hidden">
        <div className="px-5 py-4 border-b border-[#DDE3EA] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <h2 className="text-base font-semibold text-slate-900">
            Indicator Dictionary ({filteredIndicators.length})
          </h2>
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter by code, name, or category..."
            className="text-sm border border-slate-300 rounded-md px-3 py-1.5 w-full sm:w-72"
          />
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 text-slate-600 border-b border-[#DDE3EA]">
              <tr>
                <th className="py-2.5 px-4 font-medium">Code</th>
                <th className="py-2.5 px-4 font-medium">Indicator</th>
                <th className="py-2.5 px-4 font-medium">Category</th>
                <th className="py-2.5 px-4 font-medium">Unit</th>
                <th className="py-2.5 px-4 font-medium">Group</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredIndicators.map((ind) => (
                <tr key={ind.code} className="hover:bg-slate-50/70">
                  <td className="py-2.5 px-4 font-num text-xs text-slate-800">{ind.code}</td>
                  <td className="py-2.5 px-4 text-slate-900">{ind.name}</td>
                  <td className="py-2.5 px-4 text-slate-600">{ind.category}</td>
                  <td className="py-2.5 px-4 font-num text-xs text-slate-600">{ind.unit}</td>
                  <td className="py-2.5 px-4 text-slate-600">{ind.scoring_group}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
