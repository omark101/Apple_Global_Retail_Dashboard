/* ==========================================================================
   tabs/stores.js - Stores tab: best and weakest branches, and a world map
   of revenue by country.
   ========================================================================== */
Dash.tabs.stores = {
  order: "top",          // Top 10 | Bottom 10 switch
  stores: [],            // every store in the current filters, best first

  // Country names in the data -> ISO codes used by the amCharts world map
  ISO: {
    "Australia": "AU", "Austria": "AT", "Canada": "CA", "China": "CN", "Colombia": "CO",
    "France": "FR", "Germany": "DE", "Italy": "IT", "Japan": "JP", "Mexico": "MX",
    "Netherlands": "NL", "Singapore": "SG", "South Korea": "KR", "Spain": "ES",
    "Taiwan": "TW", "Thailand": "TH", "UAE": "AE", "United Kingdom": "GB", "United States": "US"
  },

  init() {
    document.querySelectorAll("#toggle-st-order button").forEach(button => {
      button.addEventListener("click", () => {
        this.order = button.dataset.value;
        document.querySelectorAll("#toggle-st-order button")
          .forEach(b => b.classList.toggle("active", b === button));
        this.drawRanking();                     // no new request: the store list is already loaded
      });
    });
  },

  render() {
    // All stores in the current filters (at most 75), best first. The KPI cards
    // and both Top 10 / Bottom 10 views are calculated from this one list.
    Dash.chart.load("chart-st-rank",
      () => Dash.api.get("stores/ranking", { order: "top", limit: 100 }),
      rows => {
        this.stores = Dash.uniqueLabels(rows, r => `${r.store}, ${r.city}`, "store_id");
        this.kpis();
        this.drawRanking();
      });
    this.map();
  },

  drawRanking() {
    if (!this.stores.length) return;
    const C = Dash.chart.COLORS;
    const top = this.order === "top";
    const rows = top ? this.stores.slice(0, 10) : this.stores.slice(-10).reverse();   // lowest first
    Dash.chart.barH("chart-st-rank", rows, {
      category: "label", value: "revenue", money: true, color: top ? C.revenue : C.attention,
      tooltip: "{categoryY}\n[bold]{revenue.formatNumber('$#,###')}[/]\n{units.formatNumber('#,###')} units, {country}",
      onClick: row => Dash.filters.set("store", row.store_id)
    });
  },

  kpis() {
    const set = (id, text) => (document.getElementById(id).textContent = text);
    const best = this.stores[0];
    const worst = this.stores[this.stores.length - 1];
    set("kpi-st-count", Dash.fmt.int(this.stores.length));
    set("kpi-st-best", Dash.fmt.money(best.revenue));
    set("kpi-st-best-name", best.label);
    set("kpi-st-worst", Dash.fmt.money(worst.revenue));
    set("kpi-st-worst-name", worst.label);
    set("kpi-st-gap", this.stores.length > 1 ? Dash.fmt.pct((best.revenue / worst.revenue - 1) * 100) : "–");
  },

  /** World map. Ignores the Country/Store filters so every market stays visible. */
  map() {
    Dash.chart.load("chart-st-map",
      () => Dash.api.get("sales/countries", { country: "", store: "", limit: 50 }),
      rows => Dash.chart.map("chart-st-map",
        rows.map(r => Object.assign({}, r, {
          id: this.ISO[r.country],
          value: r.revenue,
          tooltip: `${r.country}\n[bold]${Dash.fmt.money(r.revenue)}[/]\n${r.stores} stores, ${Dash.fmt.money(r.revenue_per_store)} each`
        })),
        {
          money: true,
          selected: this.ISO[Dash.state.filters.country],
          onClick: row => Dash.filters.set("country", row.country)
        }));
  }
};
