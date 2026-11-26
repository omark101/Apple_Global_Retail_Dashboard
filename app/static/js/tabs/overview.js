/* ==========================================================================
   tabs/overview.js - Overview tab: 5 KPI tiles (each with a baseline) and
   3 charts: monthly revenue, revenue by country, revenue share by category.
   ========================================================================== */
Dash.tabs.overview = {
  kpiRequest: 0,           // number of the latest KPI request (older answers are ignored)

  render() {
    const C = Dash.chart.COLORS;
    this.kpis();

    // Monthly revenue. The last month is incomplete (data stops on 12 Nov 2024),
    // so it is left out: it would look like a false collapse.
    Dash.chart.load("chart-ov-monthly",
      async () => (await Dash.api.get("sales/monthly")).filter(r => !r.partial),
      rows => Dash.chart.line("chart-ov-monthly", rows, {
        xField: "month", money: true,
        series: [{ field: "revenue", name: "Revenue", color: C.revenue }]
      }));

    // All countries ranked. Ignores the Country/Store filters on purpose: every
    // market stays visible and the selected one keeps its colour, the rest turn grey.
    Dash.chart.load("chart-ov-countries",
      () => Dash.api.get("sales/countries", { country: "", store: "", limit: 50 }),
      rows => Dash.chart.barH("chart-ov-countries", rows, {
        category: "country", value: "revenue", money: true, color: C.revenue,
        selected: Dash.state.filters.country,
        tooltip: "{categoryY}\n[bold]{valueX.formatNumber('$#,###')}[/]\n{stores} stores, {revenue_per_store.formatNumber('$#.#a')} each",
        onClick: row => Dash.filters.set("country", row.country)
      }));

    // Category share of revenue, as ranked bars (length reads better than angles)
    Dash.chart.load("chart-ov-categories",
      () => Dash.api.get("products/categories"),
      rows => Dash.chart.barH("chart-ov-categories", rows, {
        category: "category", value: "share", format: "#.#", suffix: "%", color: C.revenue,
        tooltip: "{categoryY}\n[bold]{share}%[/] of revenue\n{revenue.formatNumber('$#,###')}"
      }));
  },

  /**
   * KPI tiles. Every number answers "compared to what?":
   *  - a year is selected  -> change versus the year before ("▲ 0.4% vs 2022");
   *    the incomplete last year is shown next to the previous year's total instead
   *  - all years           -> the average per full year
   */
  async kpis() {
    const ticket = ++this.kpiRequest;
    const tiles = ["revenue", "units", "transactions", "avg", "claims"];
    tiles.forEach(t => { this.setText("kpi-" + t, "…"); this.setText("base-" + t, ""); });

    try {
      const f = Dash.state.filters;
      const years = Dash.filters.options.years;
      const year = f.year ? Number(f.year) : null;
      const prevYear = year && years.includes(year - 1) ? year - 1 : null;

      const [k, prev, yearly] = await Promise.all([
        Dash.api.get("kpis"),
        prevYear ? Dash.api.get("kpis", { year: prevYear }) : null,
        year ? null : Dash.api.get("sales/yearly")
      ]);
      if (ticket !== this.kpiRequest) return;                 // filters changed meanwhile

      this.setText("kpi-revenue", Dash.fmt.money(k.revenue), Dash.fmt.moneyFull(k.revenue));
      this.setText("kpi-units", Dash.fmt.compact(k.units), Dash.fmt.int(k.units));
      this.setText("kpi-transactions", Dash.fmt.compact(k.transactions), Dash.fmt.int(k.transactions));
      this.setText("kpi-avg", Dash.fmt.moneyFull(k.avg_revenue_per_txn));
      this.setText("kpi-claims", Dash.fmt.int(k.warranty_claims));

      const lastYear = years[years.length - 1];
      if (year && prev && year === lastYear) {
        // incomplete year: show the previous total neutrally, no misleading % drop
        this.setText("base-revenue", `${prevYear}: ${Dash.fmt.money(prev.revenue)}`);
        this.setText("base-units", `${prevYear}: ${Dash.fmt.compact(prev.units)}`);
        this.setText("base-transactions", `${prevYear}: ${Dash.fmt.compact(prev.transactions)}`);
        this.setText("base-avg", `${prevYear}: ${Dash.fmt.moneyFull(prev.avg_revenue_per_txn)}`);
        this.setText("base-claims", `${prevYear}: ${Dash.fmt.int(prev.warranty_claims)}`);
        document.querySelectorAll("#panel-overview .kpi-base").forEach(el => (el.title = `${year} data stops on 12 Nov`));
      } else if (year && prev) {
        this.delta("base-revenue", k.revenue, prev.revenue, prevYear, "higher");
        this.delta("base-units", k.units, prev.units, prevYear, "neutral");
        this.delta("base-transactions", k.transactions, prev.transactions, prevYear, "neutral");
        this.delta("base-avg", k.avg_revenue_per_txn, prev.avg_revenue_per_txn, prevYear, "neutral");
        this.delta("base-claims", k.warranty_claims, prev.warranty_claims, prevYear, "lower");
      } else if (year) {
        tiles.forEach(t => this.setText("base-" + t, "first year of data"));
      } else {
        const full = yearly.filter(r => r.complete);
        const avg = field => full.reduce((s, r) => s + r[field], 0) / (full.length || 1);
        this.setText("base-revenue", `≈ ${Dash.fmt.money(avg("revenue"))} a year`);
        this.setText("base-units", `≈ ${Dash.fmt.compact(avg("units"))} a year`);
        this.setText("base-transactions", `≈ ${Dash.fmt.compact(avg("transactions"))} a year`);
        this.setText("base-avg", "per transaction");
        this.setText("base-claims", "filed in 2024");
      }
    } catch (err) {
      if (ticket !== this.kpiRequest) return;
      tiles.forEach(t => this.setText("kpi-" + t, "—"));
      console.error("KPIs", err);
    }
  },

  setText(id, text, title) {
    const el = document.getElementById(id);
    el.textContent = text;
    el.title = title || "";
  },

  /**
   * "▲ 1.2% vs 2022", coloured by meaning:
   *  better = "higher" (revenue), "lower" (claims) or "neutral" (volumes stay grey).
   *  Changes under 1% are treated as flat and stay grey.
   */
  delta(id, now, before, prevYear, better) {
    const el = document.getElementById(id);
    if (!before) { el.textContent = "—"; return; }
    const pct = (now / before - 1) * 100;
    const arrow = pct > 0 ? "▲" : pct < 0 ? "▼" : "";
    let tone = "flat";
    if (Math.abs(pct) >= 1 && better !== "neutral") {
      const improved = better === "higher" ? pct > 0 : pct < 0;
      tone = improved ? "good" : "bad";
    }
    el.innerHTML = "";
    const span = document.createElement("span");
    span.className = "delta " + tone;
    span.textContent = `${arrow} ${Math.abs(pct).toFixed(1)}%`;
    el.append(span, ` vs ${prevYear}`);
    el.title = `${prevYear}: ${Number(before).toLocaleString("en-US", { maximumFractionDigits: 0 })}`;
  }
};
