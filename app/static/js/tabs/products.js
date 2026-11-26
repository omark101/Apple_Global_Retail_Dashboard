/* ==========================================================================
   tabs/products.js - Products tab: which products and categories drive
   revenue, and whether price affects how many units sell.
   ========================================================================== */
Dash.tabs.products = {
  metric: "revenue",            // current choice of the Revenue | Units switch

  init() {
    // Revenue | Units switch: redraws only the top-10 chart
    document.querySelectorAll("#toggle-pr-metric button").forEach(button => {
      button.addEventListener("click", () => {
        this.metric = button.dataset.value;
        document.querySelectorAll("#toggle-pr-metric button")
          .forEach(b => b.classList.toggle("active", b === button));
        this.topProducts();
      });
    });
  },

  render() {
    this.topProducts();

    // Category share of revenue vs share of units (same % scale, so they compare fairly)
    Dash.chart.load("chart-pr-categories",
      () => Dash.api.get("products/categories"),
      rows => {
        const totalUnits = rows.reduce((sum, r) => sum + r.units, 0);
        rows.forEach(r => (r.units_share = Math.round(r.units / totalUnits * 1000) / 10));
        Dash.chart.barsGrouped("chart-pr-categories", rows, {
          category: "category", format: "#.#", suffix: "%",
          series: [
            { field: "share", name: "Share of revenue", color: Dash.chart.COLORS.revenue },
            { field: "units_share", name: "Share of units", color: Dash.chart.COLORS.units }
          ]
        });
      });

    // Price vs units: does a higher price mean fewer sales?
    Dash.chart.load("chart-pr-scatter",
      () => Dash.api.get("products/price-units"),
      rows => Dash.chart.scatter("chart-pr-scatter", rows, {
        x: "price", y: "units", color: Dash.chart.COLORS.units,
        xFormat: "$#,###", yFormat: "#.#a", yMin: 0,            // y starts at 0: no exaggeration
        tooltip: "{product}\n[bold]{units.formatNumber('#,###')}[/] units at ${price}\n{category}"
      }));
  },

  /** Top 10 products by the selected metric. */
  topProducts() {
    const metric = this.metric;
    const C = Dash.chart.COLORS;
    Dash.chart.load("chart-pr-top",
      () => Dash.api.get("products/top", { metric, limit: 10 }),
      rows => {
        // Two products share the name "HomePod mini": add the ID so every bar label is unique
        const counts = {};
        rows.forEach(r => (counts[r.product] = (counts[r.product] || 0) + 1));
        rows.forEach(r => (r.label = counts[r.product] > 1 ? `${r.product} (${r.product_id})` : r.product));

        Dash.chart.barH("chart-pr-top", rows, {
          category: "label", value: metric, money: metric === "revenue",
          color: metric === "revenue" ? C.revenue : C.units,
          tooltip: "{categoryY}\n[bold]{revenue.formatNumber('$#,###')}[/]\n{units.formatNumber('#,###')} units, {category}"
        });
      });
  }
};
