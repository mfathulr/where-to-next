import { useMemo, useState } from "react";
import type { EChartsOption } from "echarts";
import { EChart } from "../components/EChart";
import { PageHeader } from "../components/PageHeader";
import { getChartTheme } from "../theme";
import type { MarketIntelligenceBundle } from "../types/data";

interface Props {
  bundle: MarketIntelligenceBundle;
  isDark: boolean;
}

export function DataMethodology({ bundle, isDark }: Props) {
  const [search, setSearch] = useState("");
  const ct = useMemo(() => getChartTheme(isDark), [isDark]);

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
        backgroundColor: ct.tooltipBg,
        borderColor: ct.tooltipBorder,
        textStyle: { color: ct.tooltipText, fontSize: 12 },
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
        axisLabel: { fontSize: 12, color: ct.textPrimary },
      },
      yAxis: {
        type: "category",
        data: indicators,
        splitArea: { show: true },
        axisLabel: { fontSize: 11, color: ct.textMuted, width: 260, overflow: "truncate" },
      },
      visualMap: {
        min: 0,
        max: 100,
        calculable: false,
        orient: "horizontal",
        left: "center",
        bottom: 4,
        textStyle: { color: ct.textMuted },
        inRange: {
          color: isDark
            ? ["#7f1d1d", "#92400e", "#065f46", "#10b981"]
            : ["#fee2e2", "#fef3c7", "#a7f3d0", "#047857"],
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
            color: isDark ? "#e6edf3" : "#0f172a",
          },
        },
      ],
    };
  }, [bundle.coverage, ct, isDark]);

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
      <PageHeader
        title="Data & Methodology"
        subtitle="Audit trail for upstream API snapshots, observation completeness across 2016-2025, and indicator dictionary"
      />

      <div className="bg-[var(--app-surface)] border border-[var(--app-border)] rounded-xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-[var(--app-border)]">
          <h2 className="text-sm font-semibold text-[var(--app-ink-primary)]">
            Ingestion snapshots & freshness
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-[var(--app-surface-subtle)] text-[var(--app-ink-secondary)] border-b border-[var(--app-border)]">
              <tr>
                <th className="py-2.5 px-4 font-medium">Source</th>
                <th className="py-2.5 px-4 font-medium">Snapshot ID</th>
                <th className="py-2.5 px-4 font-medium">Retrieved (UTC)</th>
                <th className="py-2.5 px-4 font-medium text-right">Rows</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--app-border)]">
              {bundle.ingestion_metadata.map((m) => (
                <tr key={m.source}>
                  <td className="py-2.5 px-4 font-medium">{m.source}</td>
                  <td className="py-2.5 px-4 tabular-nums text-[var(--app-ink-secondary)]">
                    {m.snapshot_id}
                  </td>
                  <td className="py-2.5 px-4 tabular-nums text-[var(--app-ink-muted)]">
                    {m.retrieved_at_utc}
                  </td>
                  <td className="py-2.5 px-4 text-right tabular-nums">
                    {m.observation_rows.toLocaleString("en-US")}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="bg-[var(--app-surface)] border border-[var(--app-border)] rounded-xl p-5">
        <h2 className="text-sm font-semibold text-[var(--app-ink-primary)] mb-1">
          Non-null observation coverage heatmap (2016-2025)
        </h2>
        <p className="text-xs text-[var(--app-ink-muted)] mb-3">
          Missing values remain NULL in DuckDB. Where World Bank central debt is absent, fiscal risk
          falls back transparently to IMF General Government Gross Debt
        </p>
        <EChart option={heatmapOption} height={640} />
      </div>

      <div className="bg-[var(--app-surface)] border border-[var(--app-border)] rounded-xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-[var(--app-border)] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <h2 className="text-sm font-semibold text-[var(--app-ink-primary)]">
            Indicator dictionary ({filteredIndicators.length})
          </h2>
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search"
            className="text-xs border border-[var(--app-border)] rounded-lg px-3 py-1.5 w-full sm:w-64 bg-[var(--app-bg)] text-[var(--app-ink-primary)]"
          />
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-[var(--app-surface-subtle)] text-[var(--app-ink-secondary)] border-b border-[var(--app-border)]">
              <tr>
                <th className="py-2.5 px-4 font-medium">Code</th>
                <th className="py-2.5 px-4 font-medium">Indicator</th>
                <th className="py-2.5 px-4 font-medium">Category</th>
                <th className="py-2.5 px-4 font-medium">Unit</th>
                <th className="py-2.5 px-4 font-medium">Group</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--app-border)]">
              {filteredIndicators.map((ind) => (
                <tr key={ind.code} className="hover:bg-[var(--app-surface-subtle)]">
                  <td className="py-2.5 px-4 tabular-nums text-xs">{ind.code}</td>
                  <td className="py-2.5 px-4">{ind.name}</td>
                  <td className="py-2.5 px-4 text-[var(--app-ink-secondary)]">{ind.category}</td>
                  <td className="py-2.5 px-4 tabular-nums text-xs text-[var(--app-ink-muted)]">
                    {ind.unit}
                  </td>
                  <td className="py-2.5 px-4 text-[var(--app-ink-secondary)]">
                    {ind.scoring_group}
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
