/* ==========================================================================
   tabs/overview.js - Overview tab: 5 KPI cards + 3 charts.
   Answers: how big is the business, is revenue rising, which markets and
   which categories bring the revenue?
   ========================================================================== */
Dash.tabs.overview = {
  render() {
    this.kpis();

    // 1. Monthly revenue trend. The last month is incomplete (data stops on
    //    12 Nov 2024), so it is left out: it would look like a false collapse.
    Dash.chart.load("chart-ov-monthly",
      async () => (await Dash.api.get("sales/monthly")).filter(r => !r.partial),
      rows => Dash.chart.line("chart-ov-monthly", rows, {
        xField: "month", money: true,
        series: [{ field: "revenue", name: "Revenue", color: Dash.chart.COLORS.revenue }]
      }));

    // 2. All countries ranked. This chart ignores the Country and Store filters
    //    on purpose: it always shows every market, and the selected country is
    //    highlighted in orange instead of being the only bar left.
    Dash.chart.load("chart-ov-countries",
      () => Dash.api.get("sales/countries", { country: "", store: "", limit: 50 }),
      rows => Dash.chart.barH("chart-ov-countries", rows, {
        category: "country", value: "revenue", money: true, color: Dash.chart.COLORS.revenue,
        highlight: Dash.state.filters.country,
        tooltip: "{categoryY}: {valueX.formatNumber('$#,###')}\n{stores} stores \u00b7 {revenue_per_store.formatNumber('$#.#a')} per store",
        onClick: row => Dash.filters.set("country", row.country)
      }));

    // 3. Revenue share by category
    Dash.chart.load("chart-ov-categories",
      () => Dash.api.get("products/categories"),
      rows => Dash.chart.donut("chart-ov-categories", rows, {
        category: "category", value: "revenue", money: true, centerLabel: "Revenue"
      }));
  },

  kpiRequest: 0,           // number of the latest KPI request

  /** Fill the 5 KPI cards. */
  async kpis() {
    const ticket = ++this.kpiRequest;
    const ids = ["kpi-revenue", "kpi-units", "kpi-transactions", "kpi-avg", "kpi-claims"];
    ids.forEach(id => (document.getElementById(id).textContent = "\u2026"));
    try {
      const k = await Dash.api.get("kpis");
      if (ticket !== this.kpiRequest) return;               // filters changed meanwhile: ignore
      const set = (id, text, title) => {
        const el = document.getElementById(id);
        el.textContent = text;
        el.title = title || "";                              // exact value on hover
      };
      set("kpi-revenue", Dash.fmt.money(k.revenue), Dash.fmt.moneyFull(k.revenue));
      set("kpi-units", Dash.fmt.compact(k.units), Dash.fmt.int(k.units));
      set("kpi-transactions", Dash.fmt.compact(k.transactions), Dash.fmt.int(k.transactions));
      set("kpi-avg", Dash.fmt.moneyFull(k.avg_revenue_per_txn));
      set("kpi-claims", Dash.fmt.int(k.warranty_claims));
    } catch (err) {
      if (ticket !== this.kpiRequest) return;
      ids.forEach(id => (document.getElementById(id).textContent = "!"));
      console.error("KPIs", err);
    }
  }
};
