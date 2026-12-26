import { Suspense, lazy, useEffect, useMemo, useState } from "react";
import {
  BarChart3,
  Compass,
  Database,
  Github,
  Globe2,
  Moon,
  SlidersHorizontal,
  Sun,
} from "lucide-react";
import { computeMarketAssessment, computeWindowSummary } from "./lib/scoring";
import type { MarketIntelligenceBundle, NormalizationMethod } from "./types/data";

const RegionalOverview = lazy(() =>
  import("./pages/RegionalOverview").then((m) => ({ default: m.RegionalOverview })),
);
const CountryIntelligence = lazy(() =>
  import("./pages/CountryIntelligence").then((m) => ({ default: m.CountryIntelligence })),
);
const MarketAssessment = lazy(() =>
  import("./pages/MarketAssessment").then((m) => ({ default: m.MarketAssessment })),
);
const ScenarioLab = lazy(() =>
  import("./pages/ScenarioLab").then((m) => ({ default: m.ScenarioLab })),
);
const DataMethodology = lazy(() =>
  import("./pages/DataMethodology").then((m) => ({ default: m.DataMethodology })),
);

type PageKey = "overview" | "country" | "assessment" | "scenario" | "methodology";

const NAV_ITEMS: { key: PageKey; label: string; icon: typeof Globe2 }[] = [
  { key: "overview", label: "Regional Overview", icon: Globe2 },
  { key: "country", label: "Country Intelligence", icon: BarChart3 },
  { key: "assessment", label: "Market Assessment", icon: Compass },
  { key: "scenario", label: "Scenario Lab", icon: SlidersHorizontal },
  { key: "methodology", label: "Data & Methodology", icon: Database },
];

const THEME_STORAGE_KEY = "wtn-theme";

export default function App() {
  const [bundle, setBundle] = useState<MarketIntelligenceBundle | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [page, setPage] = useState<PageKey>("overview");
  const [drillCountry, setDrillCountry] = useState<string>("VNM");
  const [startYear, setStartYear] = useState(2016);
  const [endYear, setEndYear] = useState(2025);
  const [method, setMethod] = useState<NormalizationMethod>("percentile");
  const [isDark, setIsDark] = useState<boolean>(() => {
    try {
      return localStorage.getItem(THEME_STORAGE_KEY) === "dark";
    } catch {
      return false;
    }
  });

  useEffect(() => {
    const root = document.documentElement;
    if (isDark) {
      root.classList.add("dark");
    } else {
      root.classList.remove("dark");
    }
    try {
      localStorage.setItem(THEME_STORAGE_KEY, isDark ? "dark" : "light");
    } catch {
      // ignore storage restrictions
    }
  }, [isDark]);

  useEffect(() => {
    fetch("./data/market_intelligence.json")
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
          `Could not load ./data/market_intelligence.json (${String(err)}). ` +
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

  const handleDrillToCountry = (iso3: string) => {
    setDrillCountry(iso3);
    setPage("country");
  };

  return (
    <div className="min-h-screen flex flex-col bg-[var(--app-bg)] text-[var(--app-ink-primary)] transition-colors">
      {/* Two-Tier Dark Top Bar */}
      <header className="bg-[var(--app-header-bg)] text-white">
        {/* Tier 1: Identity & Utility Bar */}
        <div className="max-w-[1400px] mx-auto px-6 py-3 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <span
              className="w-2 h-2 rounded-full bg-[#34D399] shrink-0"
              aria-hidden="true"
            />
            <div className="min-w-0">
              <div className="text-base font-semibold tracking-tight leading-tight truncate">
                Where to Next?
              </div>
              <div className="text-xs text-slate-300 truncate">
                ASEAN-6 Macroeconomic & Market Intelligence
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <div className="hidden md:block tabular-nums text-xs text-slate-300 mr-2">
              Window {startYear}-{endYear} · IMF 2026-2030 · 6 markets
            </div>

            <a
              href="https://github.com/mfathulr/where-to-next"
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Open GitHub repository"
              className="w-8 h-8 rounded-lg inline-flex items-center justify-center bg-white/10 hover:bg-white/15 border border-white/15 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-white/60"
            >
              <Github className="w-4 h-4" strokeWidth={1.5} aria-hidden="true" />
            </a>

            <button
              type="button"
              onClick={() => setIsDark((prev) => !prev)}
              aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
              className="h-8 px-2.5 rounded-lg inline-flex items-center gap-1.5 text-xs font-medium bg-white/10 hover:bg-white/15 border border-white/15 transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-white/60"
            >
              {isDark ? (
                <>
                  <Sun className="w-3.5 h-3.5" strokeWidth={1.5} aria-hidden="true" />
                  <span className="hidden sm:inline">Light</span>
                </>
              ) : (
                <>
                  <Moon className="w-3.5 h-3.5" strokeWidth={1.5} aria-hidden="true" />
                  <span className="hidden sm:inline">Dark</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Tier 2: Horizontal Navigation Tabs */}
        <div className="border-t border-white/10">
          <nav
            aria-label="Primary navigation"
            className="max-w-[1400px] mx-auto px-6 flex overflow-x-auto gap-1"
          >
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = page === item.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => setPage(item.key)}
                  className={`flex items-center gap-2 px-3.5 py-2.5 text-sm whitespace-nowrap border-b-2 transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-white/60 ${
                    active
                      ? "border-white text-white bg-white/10 font-medium"
                      : "border-transparent text-slate-300 hover:text-white hover:bg-white/5"
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" strokeWidth={1.5} aria-hidden="true" />
                  {item.label}
                </button>
              );
            })}
          </nav>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 w-full max-w-[1400px] mx-auto px-6 py-6">
        {error ? (
          <div className="max-w-lg mx-auto mt-12 bg-[var(--app-surface)] border border-[var(--app-border)] rounded-xl p-6">
            <h1 className="text-base font-semibold text-[var(--app-alert)]">
              Data bundle not available
            </h1>
            <p className="mt-2 text-sm text-[var(--app-ink-secondary)]">{error}</p>
          </div>
        ) : !bundle ? (
          <div className="py-24 text-center text-sm text-[var(--app-ink-muted)]">
            Loading ASEAN-6 macroeconomic dataset...
          </div>
        ) : (
          <Suspense
            fallback={
              <div className="py-16 text-center text-sm text-[var(--app-ink-muted)]">
                Loading view...
              </div>
            }
          >
            {page === "overview" && (
              <RegionalOverview
                bundle={bundle}
                summaries={summaries}
                assessed={assessed}
                startYear={startYear}
                endYear={endYear}
                isDark={isDark}
                onChangeWindow={(s, e) => {
                  setStartYear(s);
                  setEndYear(e);
                }}
                onDrillCountry={handleDrillToCountry}
              />
            )}
            {page === "country" && (
              <CountryIntelligence
                bundle={bundle}
                summaries={summaries}
                selectedIso={drillCountry}
                onSelectIso={setDrillCountry}
                isDark={isDark}
              />
            )}
            {page === "assessment" && (
              <MarketAssessment
                assessed={assessed}
                method={method}
                isDark={isDark}
                onChangeMethod={setMethod}
                onDrillCountry={handleDrillToCountry}
              />
            )}
            {page === "scenario" && (
              <ScenarioLab
                bundle={bundle}
                summaries={summaries}
                method={method}
                isDark={isDark}
                onChangeMethod={setMethod}
              />
            )}
            {page === "methodology" && <DataMethodology bundle={bundle} isDark={isDark} />}
          </Suspense>
        )}
      </main>

      {/* Sticky-Bottom Footer */}
      <footer className="bg-[var(--app-surface)] border-t border-[var(--app-border)]">
        <div className="max-w-[1400px] mx-auto px-6 py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-xs text-[var(--app-ink-muted)]">
          <div>
            Where to Next? (DA05) · Level 1 macroeconomic screening (World Bank WDI + IMF WEO)
          </div>
          <div>Shortlisted markets still require Level 2 commercial due diligence before entry</div>
        </div>
      </footer>
    </div>
  );
}
