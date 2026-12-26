import { useMemo, useState } from "react";
import type { EChartsOption } from "echarts";
import { EChart } from "../components/EChart";
import { PageHeader } from "../components/PageHeader";
import { SortableTh, type SortDir } from "../components/SortableTh";
import { fmtNum } from "../lib/palette";
import { getChartTheme } from "../theme";
import type { MarketIntelligenceBundle } from "../types/data";

interface Props {
  bundle: MarketIntelligenceBundle;
  isDark: boolean;
}

type DictSortKey = "code" | "name" | "category" | "unit" | "group";

export function DataMethodology({ bundle, isDark }: Props) {
  const [search, setSearch] = useState("");
  const [sortKey, setSortKey] = useState<DictSortKey>("category");
  const [sortDir, setSortDir] = useState<SortDir>("asc");
  const ct = useMemo(() => getChartTheme(isDark), [isDark]);

  const handleSort = (key: DictSortKey) => {
    if (key === sortKey) {
      setSortDir((prev) => (prev === "asc" ? "desc" : "asc"));
    } else {
      setSortKey(key);
      setSortDir("asc");
    }
  };

  const avgCoveragePct = useMemo(() => {
    if (bundle.coverage.length === 0) return 0;
    return (
      bundle.coverage.reduce((acc, row) => acc + row.coverage_pct, 0) / bundle.coverage.length
    );
  }, [bundle.coverage]);

  const fullCoverageSeriesCount = useMemo(
    () => bundle.coverage.filter((row) => row.coverage_pct >= 100).length,
    [bundle.coverage],
  );

  const totalObsRows = useMemo(
    () => bundle.ingestion_metadata.reduce((acc, m) => acc + m.observation_rows, 0),
    [bundle.ingestion_metadata],
  );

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
    const list = q
      ? bundle.indicators.filter(
          (i) =>
            i.name.toLowerCase().includes(q) ||
            i.code.toLowerCase().includes(q) ||
            (i.category_label ?? i.category).toLowerCase().includes(q),
        )
      : [...bundle.indicators];

    const factor = sortDir === "asc" ? 1 : -1;
    return list.sort((a, b) => {
      const getStr = (i: (typeof list)[number]) => {
        switch (sortKey) {
          case "code":
            return i.code;
          case "name":
            return i.name;
          case "category":
            return i.category_label ?? i.category;
          case "unit":
            return i.unit_label ?? i.unit;
          case "group":
            return i.scoring_group_label ?? i.scoring_group;
        }
      };
      return getStr(a).localeCompare(getStr(b)) * factor;
    });
  }, [bundle.indicators, search, sortKey, sortDir]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Data & Methodology"
        subtitle="Upstream source freshness, 2016-2025 observation completeness, and indicator definitions"
      />

      {/* Layer 1: Governance KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-[var(--app-surface)] border border-[var(--app-border)] rounded-xl p-4">
          <p className="text-xs text-[var(--app-ink-muted)]">Mean 10Y Completeness</p>
          <p className="mt-1 text-xl font-semibold tabular-nums text-[var(--app-good)]">
            {fmtNum(avgCoveragePct, 1, "%")}
          </p>
          <p className="mt-1 text-xs tabular-nums text-[var(--app-ink-muted)]">
            {fullCoverageSeriesCount} of {bundle.coverage.length} series at 100%
          </p>
        </div>
        <div className="bg-[var(--app-surface)] border border-[var(--app-border)] rounded-xl p-4">
          <p className="text-xs text-[var(--app-ink-muted)]">Tracked Indicators</p>
          <p className="mt-1 text-xl font-semibold tabular-nums text-[var(--app-ink-primary)]">
            {bundle.indicators.length}
          </p>
          <p className="mt-1 text-xs text-[var(--app-ink-muted)]">Across 6 business pillars</p>
        </div>
        <div className="bg-[var(--app-surface)] border border-[var(--app-border)] rounded-xl p-4">
          <p className="text-xs text-[var(--app-ink-muted)]">Total Observations</p>
          <p className="mt-1 text-xl font-semibold tabular-nums text-[var(--app-ink-primary)]">
            {totalObsRows.toLocaleString("en-US")}
          </p>
          <p className="mt-1 text-xs text-[var(--app-ink-muted)]">
            {bundle.ingestion_metadata.length} official macro feeds
          </p>
        </div>
        <div className="bg-[var(--app-surface)] border border-[var(--app-border)] rounded-xl p-4">
          <p className="text-xs text-[var(--app-ink-muted)]">Imputation Policy</p>
          <p className="mt-1 text-xl font-semibold text-[var(--app-ink-primary)]">None</p>
          <p className="mt-1 text-xs text-[var(--app-ink-muted)]">
            Missing values kept blank & disclosed
          </p>
        </div>
      </div>

      {/* Layer 2: Coverage Heatmap */}
      <div className="bg-[var(--app-surface)] border border-[var(--app-border)] rounded-xl p-5">
        <h2 className="text-sm font-semibold text-[var(--app-ink-primary)] mb-1">
          Observation completeness heatmap (2016-2025)
        </h2>
        <p className="text-xs text-[var(--app-ink-muted)] mb-3">
          Missing observations are kept blank without imputation. Where World Bank central debt is
          unavailable, fiscal risk falls back transparently to IMF General Government Gross Debt
        </p>
        <EChart option={heatmapOption} height={620} />
      </div>

      {/* Layer 3: Source Freshness & Sortable Indicator Dictionary */}
      <div className="bg-[var(--app-surface)] border border-[var(--app-border)] rounded-xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-[var(--app-border)]">
          <h2 className="text-sm font-semibold text-[var(--app-ink-primary)]">
            Source refresh history
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-[var(--app-surface-subtle)] text-[var(--app-ink-secondary)] border-b border-[var(--app-border)]">
              <tr>
                <th className="py-2.5 px-4 font-medium">Source</th>
                <th className="py-2.5 px-4 font-medium">Snapshot</th>
                <th className="py-2.5 px-4 font-medium">Retrieved (UTC)</th>
                <th className="py-2.5 px-4 font-medium text-right">Records</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--app-border)]">
              {bundle.ingestion_metadata.map((m) => (
                <tr key={m.source}>
                  <td className="py-2.5 px-4 font-medium">{m.source_label ?? m.source}</td>
                  <td className="py-2.5 px-4 tabular-nums text-[var(--app-ink-secondary)]">
                    {m.snapshot_id}
                  </td>
                  <td className="py-2.5 px-4 tabular-nums text-[var(--app-ink-muted)]">
                    {m.retrieved_at_utc.slice(0, 19).replace("T", " ")}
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
                <SortableTh
                  label="Code"
                  sortKey="code"
                  activeKey={sortKey}
                  direction={sortDir}
                  onSort={handleSort}
                />
                <SortableTh
                  label="Indicator"
                  sortKey="name"
                  activeKey={sortKey}
                  direction={sortDir}
                  onSort={handleSort}
                />
                <SortableTh
                  label="Category"
                  sortKey="category"
                  activeKey={sortKey}
                  direction={sortDir}
                  onSort={handleSort}
                />
                <SortableTh
                  label="Unit"
                  sortKey="unit"
                  activeKey={sortKey}
                  direction={sortDir}
                  onSort={handleSort}
                />
                <SortableTh
                  label="Role"
                  sortKey="group"
                  activeKey={sortKey}
                  direction={sortDir}
                  onSort={handleSort}
                />
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--app-border)]">
              {filteredIndicators.map((ind) => (
                <tr key={ind.code} className="hover:bg-[var(--app-surface-subtle)]">
                  <td className="py-2.5 px-4 tabular-nums text-xs">{ind.code}</td>
                  <td className="py-2.5 px-4">{ind.name}</td>
                  <td className="py-2.5 px-4 text-[var(--app-ink-secondary)]">
                    {ind.category_label ?? ind.category}
                  </td>
                  <td className="py-2.5 px-4 text-xs text-[var(--app-ink-muted)]">
                    {ind.unit_label ?? ind.unit}
                  </td>
                  <td className="py-2.5 px-4 text-[var(--app-ink-secondary)]">
                    {ind.scoring_group_label ?? ind.scoring_group}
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
