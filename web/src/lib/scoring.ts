import type {
  AttractivenessDim,
  AttractivenessWeights,
  CountryWindowSummary,
  MarketAssessmentRow,
  MarketIntelligenceBundle,
  MonteCarloRow,
  NormalizationMethod,
  RiskDim,
  RiskWeights,
  ScenarioRankRow,
} from "../types/data";

const ATTRACTIVENESS_DIMS: AttractivenessDim[] = [
  "market_size",
  "economic_growth",
  "purchasing_power",
  "demographic_potential",
  "trade_investment",
  "digital_readiness",
];

const RISK_DIMS: RiskDim[] = [
  "inflation_risk",
  "growth_volatility",
  "unemployment_risk",
  "fiscal_risk",
  "external_balance_risk",
];

const DIM_FIELDS: Record<AttractivenessDim, (keyof CountryWindowSummary)[]> = {
  market_size: ["gdp_current_usd_latest", "population_latest", "urban_pop_pct_latest"],
  economic_growth: ["gdp_growth_avg_pct", "gdp_per_capita_growth_avg_pct"],
  purchasing_power: ["gdp_per_capita_ppp_latest", "gni_per_capita_atlas_latest"],
  demographic_potential: [
    "pop_growth_avg_pct",
    "urban_growth_avg_pct",
    "labor_participation_avg_pct",
  ],
  trade_investment: ["trade_openness_avg_pct_gdp", "fdi_inflows_avg_pct_gdp"],
  digital_readiness: ["internet_users_pct_latest"],
};

function mean(values: number[]): number | null {
  if (values.length === 0) return null;
  return values.reduce((a, b) => a + b, 0) / values.length;
}

function sampleStd(values: number[]): number | null {
  if (values.length < 2) return null;
  const avg = mean(values)!;
  const variance =
    values.reduce((acc, v) => acc + (v - avg) * (v - avg), 0) / (values.length - 1);
  return Math.sqrt(variance);
}

function median(values: number[]): number {
  if (values.length === 0) return 50;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[mid];
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

export function normalizeArray(
  values: (number | null)[],
  method: NormalizationMethod,
  inverse = false,
): (number | null)[] {
  const validEntries: { idx: number; val: number }[] = [];
  values.forEach((val, idx) => {
    if (val !== null && Number.isFinite(val)) {
      validEntries.push({ idx, val });
    }
  });

  const out: (number | null)[] = values.map(() => null);
  const n = validEntries.length;
  if (n === 0) return out;

  const uniqueVals = new Set(validEntries.map((e) => e.val));
  if (n === 1 || uniqueVals.size === 1) {
    validEntries.forEach((e) => {
      out[e.idx] = 50;
    });
    return out;
  }

  if (method === "min_max") {
    const minV = Math.min(...validEntries.map((e) => e.val));
    const maxV = Math.max(...validEntries.map((e) => e.val));
    validEntries.forEach((e) => {
      const s = ((e.val - minV) / (maxV - minV)) * 100;
      out[e.idx] = inverse ? 100 - s : s;
    });
    return out;
  }

  // Percentile rank (average rank for ties, matching pandas rank(method="average"))
  const sorted = [...validEntries].sort((a, b) => a.val - b.val);
  let i = 0;
  while (i < n) {
    let j = i;
    while (j + 1 < n && sorted[j + 1].val === sorted[i].val) {
      j += 1;
    }
    const avgRank = (i + 1 + (j + 1)) / 2;
    const scaled = ((avgRank - 1) / (n - 1)) * 100;
    const finalVal = inverse ? 100 - scaled : scaled;
    for (let k = i; k <= j; k += 1) {
      out[sorted[k].idx] = finalVal;
    }
    i = j + 1;
  }
  return out;
}

export function computeWindowSummary(
  bundle: MarketIntelligenceBundle,
  startYear: number,
  endYear: number,
): CountryWindowSummary[] {
  const alertThreshold = bundle.scoring_weights.parameters.inflation_alert_threshold_pct;
  const panelWin = bundle.panel.filter((r) => r.year >= startYear && r.year <= endYear);
  const imfWin = bundle.imf_outlook.filter((r) => r.year >= startYear && r.year <= endYear);

  return bundle.countries
    .map((country) => {
      const iso = country.country_iso3;
      const rows = panelWin.filter((r) => r.country_iso3 === iso);
      const imfRows = imfWin.filter((r) => r.country_iso3 === iso);

      const getVals = (code: string) =>
        rows
          .filter((r) => r.indicator_code === code && r.value !== null)
          .sort((a, b) => a.year - b.year);

      const latest = (code: string): number | null => {
        const list = getVals(code);
        return list.length > 0 ? list[list.length - 1].value : null;
      };

      const avg = (code: string): number | null =>
        mean(getVals(code).map((r) => r.value as number));

      const std = (code: string): number | null =>
        sampleStd(getVals(code).map((r) => r.value as number));

      const maxVal = (code: string): number | null => {
        const list = getVals(code).map((r) => r.value as number);
        return list.length > 0 ? Math.max(...list) : null;
      };

      const imfDebtVals = imfRows
        .filter((r) => r.indicator_code === "GGXWDG_NGDP" && r.value !== null)
        .map((r) => r.value as number);
      const wbDebt = avg("GC.DOD.TOTL.GD.ZS");
      const imfDebt = mean(imfDebtVals);

      const fiscalProxy = wbDebt !== null ? wbDebt : imfDebt;
      const fiscalSource =
        wbDebt !== null
          ? "World Bank (Central Debt)"
          : imfDebt !== null
            ? "IMF WEO (General Govt Gross Debt)"
            : "Missing";

      const nonNullCount = rows.filter((r) => r.value !== null).length;
      const coveragePct = rows.length > 0 ? Math.round((1000 * nonNullCount) / rows.length) / 10 : 0;

      const cpiVals = getVals("FP.CPI.TOTL.ZG").map((r) => r.value as number);

      return {
        country_iso3: iso,
        country_name: country.country_name,
        analysis_role: country.analysis_role,
        is_baseline: Boolean(country.is_baseline),
        income_level: country.income_level || "",
        gdp_current_usd_latest: latest("NY.GDP.MKTP.CD"),
        gdp_per_capita_usd_latest: latest("NY.GDP.PCAP.CD"),
        population_latest: latest("SP.POP.TOTL"),
        urban_pop_pct_latest: latest("SP.URB.TOTL.IN.ZS"),
        gdp_growth_avg_pct: avg("NY.GDP.MKTP.KD.ZG"),
        gdp_growth_volatility_pct: std("NY.GDP.MKTP.KD.ZG"),
        gdp_per_capita_growth_avg_pct: avg("NY.GDP.PCAP.KD.ZG"),
        gdp_per_capita_ppp_latest: latest("NY.GDP.PCAP.PP.CD"),
        gni_per_capita_atlas_latest: latest("NY.GNP.PCAP.CD"),
        inflation_avg_pct: avg("FP.CPI.TOTL.ZG"),
        inflation_volatility_pct: std("FP.CPI.TOTL.ZG"),
        inflation_max_pct: maxVal("FP.CPI.TOTL.ZG"),
        inflation_years_above_threshold: cpiVals.filter((v) => v > alertThreshold).length,
        unemployment_avg_pct: avg("SL.UEM.TOTL.ZS"),
        wb_central_debt_avg_pct_gdp: wbDebt,
        imf_gross_debt_avg_pct_gdp: imfDebt,
        fiscal_debt_proxy_pct_gdp: fiscalProxy,
        fiscal_debt_source: fiscalSource,
        current_account_avg_pct_gdp: avg("BN.CAB.XOKA.GD.ZS"),
        trade_openness_avg_pct_gdp: avg("NE.TRD.GNFS.ZS"),
        fdi_inflows_avg_pct_gdp: avg("BX.KLT.DINV.WD.GD.ZS"),
        pop_growth_avg_pct: avg("SP.POP.GROW"),
        urban_growth_avg_pct: avg("SP.URB.GROW"),
        labor_participation_avg_pct: avg("SL.TLF.CACT.ZS"),
        internet_users_pct_latest: latest("IT.NET.USER.ZS"),
        overall_coverage_pct: coveragePct,
      };
    })
    .sort((a, b) => a.country_name.localeCompare(b.country_name));
}

function assignRanks(values: number[], ascending = false): number[] {
  return values.map((v) => {
    let better = 0;
    for (const other of values) {
      if (ascending ? other < v : other > v) {
        better += 1;
      }
    }
    return better + 1;
  });
}

function assignQuadrant(
  attr: number,
  risk: number,
  attrCut: number,
  riskCut: number,
): [string, string] {
  const highAttr = attr >= attrCut;
  const lowRisk = risk <= riskCut;
  if (highAttr && lowRisk) return ["Strong Candidate", "Prioritize commercial due diligence"];
  if (highAttr && !lowRisk)
    return ["High Potential, Risky", "Conduct deeper macro and risk due diligence"];
  if (!highAttr && lowRisk) return ["Stable but Limited", "Monitor for niche or secondary entry"];
  return ["Weak Candidate", "Deprioritize for current horizon"];
}

export function computeMarketAssessment(
  summaries: CountryWindowSummary[],
  attractivenessWeights: AttractivenessWeights,
  riskWeights: RiskWeights,
  params: MarketIntelligenceBundle["scoring_weights"]["parameters"],
  method: NormalizationMethod = "percentile",
): MarketAssessmentRow[] {
  const n = summaries.length;
  if (n === 0) return [];

  // 1. Attractiveness dimension scores per country
  const dimScores: Record<AttractivenessDim, (number | null)[]> = {} as Record<
    AttractivenessDim,
    (number | null)[]
  >;

  for (const dim of ATTRACTIVENESS_DIMS) {
    const normSeriesList = DIM_FIELDS[dim].map((field) =>
      normalizeArray(
        summaries.map((s) => s[field] as number | null),
        method,
        false,
      ),
    );
    dimScores[dim] = summaries.map((_, i) => {
      const vals = normSeriesList.map((arr) => arr[i]).filter((v): v is number => v !== null);
      return mean(vals);
    });
  }

  // 2. Country Risk dimension scores per country (higher = riskier)
  const cpiDist = summaries.map((s) => {
    if (s.inflation_avg_pct === null) return null;
    const below = Math.max(0, params.inflation_target_low_pct - s.inflation_avg_pct);
    const above = Math.max(0, s.inflation_avg_pct - params.inflation_target_high_pct);
    return below + above;
  });
  const cpiDistNorm = normalizeArray(cpiDist, method, false);
  const cpiVolNorm = normalizeArray(
    summaries.map((s) => s.inflation_volatility_pct),
    method,
    false,
  );

  const riskDimScores: Record<RiskDim, (number | null)[]> = {
    inflation_risk: summaries.map((_, i) => {
      const vals = [cpiDistNorm[i], cpiVolNorm[i]].filter((v): v is number => v !== null);
      return mean(vals);
    }),
    growth_volatility: normalizeArray(
      summaries.map((s) => s.gdp_growth_volatility_pct),
      method,
      false,
    ),
    unemployment_risk: normalizeArray(
      summaries.map((s) => s.unemployment_avg_pct),
      method,
      false,
    ),
    fiscal_risk: normalizeArray(
      summaries.map((s) => s.fiscal_debt_proxy_pct_gdp),
      method,
      false,
    ),
    external_balance_risk: normalizeArray(
      summaries.map((s) => s.current_account_avg_pct_gdp),
      method,
      true,
    ),
  };

  // 3. Composite scores
  const rows = summaries.map((s, idx) => {
    let availAttrW = 0;
    let attrSum = 0;
    let missingAttr = 0;
    const dimsObj = {} as Record<AttractivenessDim, number | null>;
    const contribObj = {} as Record<AttractivenessDim, number>;

    for (const dim of ATTRACTIVENESS_DIMS) {
      const v = dimScores[dim][idx];
      const w = attractivenessWeights[dim];
      dimsObj[dim] = v !== null ? round2(v) : null;
      contribObj[dim] = v !== null ? round2((v * w) / 100) : 0;
      if (v === null) {
        missingAttr += 1;
      } else {
        availAttrW += w;
        attrSum += v * w;
      }
    }

    const attrBase = availAttrW > 0 ? attrSum / availAttrW : 0;
    const penalty = missingAttr * params.missing_data_penalty_per_missing_dim;
    const attrScore = round2(Math.max(0, Math.min(100, attrBase - penalty)));

    let availRiskW = 0;
    let riskSum = 0;
    const rDimsObj = {} as Record<RiskDim, number | null>;
    for (const rDim of RISK_DIMS) {
      const v = riskDimScores[rDim][idx];
      const w = riskWeights[rDim];
      rDimsObj[rDim] = v !== null ? round2(v) : null;
      if (v !== null) {
        availRiskW += w;
        riskSum += v * w;
      }
    }
    const riskScore = round2(
      Math.max(0, Math.min(100, availRiskW > 0 ? riskSum / availRiskW : 50)),
    );
    const raaScore = round2(attrScore * (1 - riskScore / 100));

    return {
      country_iso3: s.country_iso3,
      country_name: s.country_name,
      analysis_role: s.analysis_role,
      overall_coverage_pct: s.overall_coverage_pct,
      fiscal_debt_source: s.fiscal_debt_source,
      attractiveness_score: attrScore,
      risk_score: riskScore,
      raa_score: raaScore,
      dimensions: dimsObj,
      risk_dimensions: rDimsObj,
      contributions: contribObj,
    };
  });

  const attrRanks = assignRanks(
    rows.map((r) => r.attractiveness_score),
    false,
  );
  const riskRanks = assignRanks(
    rows.map((r) => r.risk_score),
    true,
  );
  const raaRanks = assignRanks(
    rows.map((r) => r.raa_score),
    false,
  );

  const attrCut = round2(median(rows.map((r) => r.attractiveness_score)));
  const riskCut = round2(median(rows.map((r) => r.risk_score)));

  return rows
    .map((r, i) => {
      const [quadrant, suggested_action] = assignQuadrant(
        r.attractiveness_score,
        r.risk_score,
        attrCut,
        riskCut,
      );
      return {
        ...r,
        attractiveness_rank: attrRanks[i],
        risk_rank_safest: riskRanks[i],
        raa_rank: raaRanks[i],
        quadrant,
        suggested_action,
        attractiveness_cutoff: attrCut,
        risk_cutoff: riskCut,
      };
    })
    .sort((a, b) => b.raa_score - a.raa_score);
}

export function runScenarioComparison(
  summaries: CountryWindowSummary[],
  bundle: MarketIntelligenceBundle,
  method: NormalizationMethod,
  customWeights?: AttractivenessWeights,
): ScenarioRankRow[] {
  const profiles: { label: string; weights: AttractivenessWeights }[] = Object.values(
    bundle.scenarios,
  ).map((s) => ({ label: s.label, weights: s.weights }));

  if (customWeights) {
    profiles.push({ label: "Custom", weights: customWeights });
  }

  const out: ScenarioRankRow[] = [];
  for (const profile of profiles) {
    const assessed = computeMarketAssessment(
      summaries,
      profile.weights,
      bundle.scoring_weights.country_risk,
      bundle.scoring_weights.parameters,
      method,
    );
    for (const row of assessed) {
      out.push({
        scenario: profile.label,
        country_iso3: row.country_iso3,
        country_name: row.country_name,
        attractiveness_score: row.attractiveness_score,
        risk_score: row.risk_score,
        raa_score: row.raa_score,
        raa_rank: row.raa_rank,
        quadrant: row.quadrant,
      });
    }
  }
  return out;
}

// Deterministic Mulberry32 PRNG for reproducible Monte Carlo sensitivity in the browser
function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function sampleGamma2(rng: () => number): number {
  const u1 = Math.max(1e-12, rng());
  const u2 = Math.max(1e-12, rng());
  return -Math.log(u1) - Math.log(u2);
}

export function runMonteCarloSensitivity(
  summaries: CountryWindowSummary[],
  bundle: MarketIntelligenceBundle,
  method: NormalizationMethod,
  nSimulations = 250,
  seed = 42,
): MonteCarloRow[] {
  const rng = mulberry32(seed);
  const tracker = new Map<
    string,
    { name: string; raas: number[]; ranks: number[] }
  >();
  summaries.forEach((s) => {
    tracker.set(s.country_iso3, { name: s.country_name, raas: [], ranks: [] });
  });

  for (let sim = 0; sim < nSimulations; sim += 1) {
    const draws = ATTRACTIVENESS_DIMS.map(() => sampleGamma2(rng));
    const total = draws.reduce((a, b) => a + b, 0);
    const weights = {} as AttractivenessWeights;
    ATTRACTIVENESS_DIMS.forEach((dim, idx) => {
      weights[dim] = (draws[idx] / total) * 100;
    });

    const assessed = computeMarketAssessment(
      summaries,
      weights,
      bundle.scoring_weights.country_risk,
      bundle.scoring_weights.parameters,
      method,
    );
    for (const row of assessed) {
      const entry = tracker.get(row.country_iso3)!;
      entry.raas.push(row.raa_score);
      entry.ranks.push(row.raa_rank);
    }
  }

  return Array.from(tracker.entries())
    .map(([iso3, entry]) => {
      const mRaa = mean(entry.raas) ?? 0;
      const sRaa = sampleStd(entry.raas) ?? 0;
      const mRank = mean(entry.ranks) ?? 0;
      const sRank = sampleStd(entry.ranks) ?? 0;
      const top2 = (entry.ranks.filter((r) => r <= 2).length / entry.ranks.length) * 100;
      const rank1 = (entry.ranks.filter((r) => r === 1).length / entry.ranks.length) * 100;
      return {
        country_iso3: iso3,
        country_name: entry.name,
        mean_raa: round2(mRaa),
        std_raa: round2(sRaa),
        mean_rank: round2(mRank),
        rank_std: round2(sRank),
        best_rank: Math.min(...entry.ranks),
        worst_rank: Math.max(...entry.ranks),
        top_2_prob_pct: round2(top2),
        rank_1_prob_pct: round2(rank1),
      };
    })
    .sort((a, b) => a.mean_rank - b.mean_rank);
}
