"""Economic performance analysis over configurable consistent observation windows."""

from __future__ import annotations

import pandas as pd


def compute_window_summary(
    panel_df: pd.DataFrame,
    imf_df: pd.DataFrame | None = None,
    start_year: int = 2015,
    end_year: int = 2024,
    inflation_alert_threshold: float = 5.0,
) -> pd.DataFrame:
    """Compute country-level macroeconomic summary metrics over [start_year, end_year].

    Mirrors mart_economic_summary so notebooks and Streamlit can recalculate cleanly
    when a user changes the observation window.
    """
    windowed = panel_df[(panel_df["year"] >= start_year) & (panel_df["year"] <= end_year)].copy()
    if windowed.empty:
        return pd.DataFrame()

    countries = (
        windowed[["country_iso3", "country_name", "analysis_role", "is_baseline", "income_level"]]
        .drop_duplicates(subset=["country_iso3"])
        .sort_values("country_name")
    )

    def _latest(code: str) -> pd.Series:
        sub = windowed[(windowed["indicator_code"] == code) & windowed["value"].notna()]
        if sub.empty:
            return pd.Series(dtype="float64")
        idx = sub.groupby("country_iso3")["year"].idxmax()
        return sub.loc[idx].set_index("country_iso3")["value"]

    def _agg(code: str, fn: str) -> pd.Series:
        sub = windowed[windowed["indicator_code"] == code]
        if sub.empty:
            return pd.Series(dtype="float64")
        grouped = sub.groupby("country_iso3")["value"]
        if fn == "mean":
            return grouped.mean()
        if fn == "std":
            return grouped.std(ddof=1)
        if fn == "max":
            return grouped.max()
        raise ValueError(f"Unknown aggregation: {fn}")

    def _count_above(code: str, threshold: float) -> pd.Series:
        sub = windowed[(windowed["indicator_code"] == code) & windowed["value"].notna()]
        if sub.empty:
            return pd.Series(dtype="int64")
        return sub.groupby("country_iso3")["value"].apply(lambda s: int((s > threshold).sum()))

    df = countries.set_index("country_iso3")
    df["gdp_current_usd_latest"] = _latest("NY.GDP.MKTP.CD")
    df["gdp_per_capita_usd_latest"] = _latest("NY.GDP.PCAP.CD")
    df["population_latest"] = _latest("SP.POP.TOTL")
    df["urban_pop_pct_latest"] = _latest("SP.URB.TOTL.IN.ZS")

    df["gdp_growth_avg_pct"] = _agg("NY.GDP.MKTP.KD.ZG", "mean")
    df["gdp_growth_volatility_pct"] = _agg("NY.GDP.MKTP.KD.ZG", "std")
    df["gdp_per_capita_growth_avg_pct"] = _agg("NY.GDP.PCAP.KD.ZG", "mean")
    df["industry_growth_avg_pct"] = _agg("NV.IND.TOTL.KD.ZG", "mean")
    df["services_growth_avg_pct"] = _agg("NV.SRV.TOTL.KD.ZG", "mean")

    df["gdp_per_capita_ppp_latest"] = _latest("NY.GDP.PCAP.PP.CD")
    df["gni_per_capita_atlas_latest"] = _latest("NY.GNP.PCAP.CD")

    df["inflation_avg_pct"] = _agg("FP.CPI.TOTL.ZG", "mean")
    df["inflation_volatility_pct"] = _agg("FP.CPI.TOTL.ZG", "std")
    df["inflation_max_pct"] = _agg("FP.CPI.TOTL.ZG", "max")
    df["inflation_years_above_threshold"] = (
        _count_above("FP.CPI.TOTL.ZG", inflation_alert_threshold)
        .reindex(df.index)
        .fillna(0)
        .astype(int)
    )

    df["unemployment_avg_pct"] = _agg("SL.UEM.TOTL.ZS", "mean")
    df["wb_central_debt_avg_pct_gdp"] = _agg("GC.DOD.TOTL.GD.ZS", "mean")
    df["current_account_avg_pct_gdp"] = _agg("BN.CAB.XOKA.GD.ZS", "mean")

    df["trade_openness_avg_pct_gdp"] = _agg("NE.TRD.GNFS.ZS", "mean")
    df["fdi_inflows_avg_pct_gdp"] = _agg("BX.KLT.DINV.WD.GD.ZS", "mean")

    df["pop_growth_avg_pct"] = _agg("SP.POP.GROW", "mean")
    df["urban_growth_avg_pct"] = _agg("SP.URB.GROW", "mean")
    df["labor_participation_avg_pct"] = _agg("SL.TLF.CACT.ZS", "mean")
    df["internet_users_pct_latest"] = _latest("IT.NET.USER.ZS")

    coverage = windowed.groupby("country_iso3")["value"].apply(
        lambda s: round(100.0 * s.notna().sum() / len(s), 1)
    )
    df["overall_coverage_pct"] = coverage

    if imf_df is not None and not imf_df.empty:
        imf_win = imf_df[(imf_df["year"] >= start_year) & (imf_df["year"] <= end_year)]
        imf_debt = (
            imf_win[imf_win["indicator_code"] == "GGXWDG_NGDP"]
            .groupby("country_iso3")["value"]
            .mean()
        )
        imf_cab = (
            imf_win[imf_win["indicator_code"] == "BCA_NGDPD"]
            .groupby("country_iso3")["value"]
            .mean()
        )
        df["imf_gross_debt_avg_pct_gdp"] = imf_debt
        df["imf_current_account_avg_pct_gdp"] = imf_cab
    else:
        df["imf_gross_debt_avg_pct_gdp"] = pd.NA
        df["imf_current_account_avg_pct_gdp"] = pd.NA

    df["fiscal_debt_proxy_pct_gdp"] = df["wb_central_debt_avg_pct_gdp"].combine_first(
        df["imf_gross_debt_avg_pct_gdp"]
    )
    df["fiscal_debt_source"] = df.apply(
        lambda r: (
            "World Bank (Central Debt)"
            if pd.notna(r["wb_central_debt_avg_pct_gdp"])
            else (
                "IMF WEO (General Govt Gross Debt)"
                if pd.notna(r["imf_gross_debt_avg_pct_gdp"])
                else "Missing"
            )
        ),
        axis=1,
    )

    df["window_label"] = f"{start_year}-{end_year}"
    return df.reset_index()


def compute_recent_inflation_direction(
    panel_df: pd.DataFrame,
    end_year: int = 2024,
) -> pd.DataFrame:
    """Compare latest CPI inflation against its 3-year trailing average to flag direction."""
    cpi = panel_df[
        (panel_df["indicator_code"] == "FP.CPI.TOTL.ZG")
        & (panel_df["year"] <= end_year)
        & panel_df["value"].notna()
    ].sort_values(["country_iso3", "year"])

    records = []
    for iso3, grp in cpi.groupby("country_iso3"):
        latest = grp.iloc[-1]
        prior = grp.iloc[-4:-1]
        prior_avg = float(prior["value"].mean()) if not prior.empty else float(latest["value"])
        delta = float(latest["value"]) - prior_avg
        if delta > 0.5:
            direction = "Rising"
        elif delta < -0.5:
            direction = "Easing"
        else:
            direction = "Stable"
        records.append(
            {
                "country_iso3": iso3,
                "country_name": latest["country_name"],
                "latest_cpi_year": int(latest["year"]),
                "latest_cpi_pct": round(float(latest["value"]), 2),
                "prior_3y_avg_cpi_pct": round(prior_avg, 2),
                "cpi_delta_pp": round(delta, 2),
                "inflation_direction": direction,
            }
        )
    return pd.DataFrame(records)
