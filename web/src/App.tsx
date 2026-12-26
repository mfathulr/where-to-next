import { useEffect, useMemo, useState } from "react";
import {
  BarChart3,
  Compass,
  Database,
  Globe2,
  SlidersHorizontal,
} from "lucide-react";
import { computeMarketAssessment, computeWindowSummary } from "./lib/scoring";
import { CountryIntelligence } from "./pages/CountryIntelligence";
import { DataMethodology } from "./pages/DataMethodology";
import { MarketAssessment } from "./pages/MarketAssessment";
import { RegionalOverview } from "./pages/RegionalOverview";
import { ScenarioLab } from "./pages/ScenarioLab";
import type { MarketIntelligenceBundle, NormalizationMethod } from "./types/data";

type PageId = "overview" | "country" | "assessment" | "scenario" | "methodology";

const NAV_ITEMS: { id: PageId; label: string; icon: typeof Globe2 }[] = [
  { id: "overview", label: "Regional Overview", icon: Globe2 },
  { id: "country", label: "Country Intelligence", icon: BarChart3 },
  { id: "assessment", label: "Market Assessment", icon: Compass },
  { id: "scenario", label: "Scenario Lab", icon: SlidersHorizontal },
  { id: "methodology", label: "Data & Methodology", icon: Database },
];

export default function App() {
  const [bundle, setBundle] = useState<MarketIntelligenceBundle | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [page, setPage] = useState<PageId>("overview");
  const [startYear, setStartYear] = useState(2016);
  const [endYear, setEndYear] = useState(2025);
  const [method, setMethod] = useState<NormalizationMethod>("percentile");

  useEffect(() => {
    fetch("/data/market_intelligence.json")
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json() as Promise<MarketIntelligenceBundle>;
      })
      .then((data) => {
        setBundle(data);
        setStartYear(data.settings.data_window.default_analysis_start_year);
        setEndYear(data.settings.data_window.default_analysis_end_year);
      })
      .catch((err: unknown) => {
        setError(
          `Could not load /data/market_intelligence.json (${String(err)}). ` +
            "Run `uv run python -m where_to_next.export.web_data` first.",
        );
      });
  }, []);

  const summaries = useMemo(
    () => (bundle ? computeWindowSummary(bundle, startYear, endYear) : []),
    [bundle, startYear, endYear],
  );

  const assessed = useMemo(() => {
    if (!bundle || summaries.length === 0) return [];
    return computeMarketAssessment(
      summaries,
      bundle.scoring_weights.market_attractiveness,
      bundle.scoring_weights.country_risk,
      bundle.scoring_weights.parameters,
      method,
    );
  }, [bundle, summaries, method]);

  if (error) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6">
        <div className="max-w-lg bg-white border border-rose-200 rounded-md p-6">
          <h1 className="text-lg font-semibold text-rose-900">Data bundle not available</h1>
          <p className="mt-2 text-sm text-slate-700">{error}</p>
        </div>
      </div>
    );
  }

  if (!bundle) {
    return (
      <div className="min-h-screen flex items-center justify-center text-sm text-slate-500">
        Loading ASEAN-6 macroeconomic dataset...
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col md:flex-row bg-[#F7F8FA]">
      <aside className="w-full md:w-64 md:shrink-0 bg-white border-b md:border-b-0 md:border-r border-[#DDE3EA] flex flex-col">
        <div className="px-5 py-5 border-b border-[#DDE3EA]">
          <p className="text-base font-semibold tracking-tight text-slate-900 leading-tight">
            Where to Next?
          </p>
          <p className="mt-0.5 text-xs text-slate-500">ASEAN-6 screening desk</p>
        </div>

        <nav className="p-3 flex md:flex-col gap-1 overflow-x-auto">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = page === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setPage(item.id)}
                className={`min-h-[40px] flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm whitespace-nowrap transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F5132] ${
                  active
                    ? "bg-emerald-50/80 text-[#0F5132] font-medium border border-emerald-200/70"
                    : "text-slate-600 hover:bg-slate-50 hover:text-slate-900 border border-transparent"
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" strokeWidth={1.5} />
                {item.label}
              </button>
            );
          })}
        </nav>

        <div className="hidden md:block mt-auto p-4 border-t border-[#DDE3EA] text-xs text-slate-500 space-y-1.5">
          <p className="font-medium text-slate-700">Scope note</p>
          <p className="leading-relaxed">
            Level 1 macroeconomic screening (World Bank WDI + IMF WEO). Shortlisted markets still
            require Level 2 commercial due diligence.
          </p>
        </div>
      </aside>

      <main className="flex-1 min-w-0 p-5 md:p-8 max-w-[1400px] mx-auto w-full">
        {page === "overview" && (
          <RegionalOverview
            bundle={bundle}
            summaries={summaries}
            assessed={assessed}
            startYear={startYear}
            endYear={endYear}
            onChangeWindow={(s, e) => {
              setStartYear(s);
              setEndYear(e);
            }}
          />
        )}
        {page === "country" && <CountryIntelligence bundle={bundle} summaries={summaries} />}
        {page === "assessment" && (
          <MarketAssessment assessed={assessed} method={method} onChangeMethod={setMethod} />
        )}
        {page === "scenario" && (
          <ScenarioLab
            bundle={bundle}
            summaries={summaries}
            method={method}
            onChangeMethod={setMethod}
          />
        )}
        {page === "methodology" && <DataMethodology bundle={bundle} />}
      </main>
    </div>
  );
}
