Dash.tabs.sales = {
  MONTHS: ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"],

  render() {
    const C = Dash.chart.COLORS;
    const selected = Dash.state.filters.country;

    Dash.chart.load("chart-sa-yoy",
      async () => (await Dash.api.get("sales/monthly")).filter(r => !r.partial),
      monthly => {
        const { rows, years } = this.pivotByYear(monthly);
        const n = years.length;
        Dash.chart.lines("chart-sa-yoy", rows, {
          category: "month", money: true,
          series: years.map((y, i) => ({
            field: "y" + y, name: String(y),
            color: i === n - 1 ? C.revenue : i === n - 2 ? C.neutral : C.grey,
            width: i === n - 1 ? 2.5 : 1.5,
            dashed: i === n - 2
          }))
        });
      });

    Dash.chart.load("chart-sa-units",
      async () => (await Dash.api.get("sales/countries", { country: "", store: "", limit: 50 }))
        .sort((a, b) => b.units - a.units),
      rows => Dash.chart.barH("chart-sa-units", rows, {
        category: "country", value: "units", color: C.units, selected,
        tooltip: "{categoryY}\n[bold]{valueX.formatNumber('#,###')}[/] units",
        onClick: row => Dash.filters.set("country", row.country)
      }));

    Dash.chart.load("chart-sa-perstore",
      async () => (await Dash.api.get("sales/countries", { country: "", store: "", limit: 50 }))
        .sort((a, b) => b.revenue_per_store - a.revenue_per_store),
      rows => Dash.chart.barH("chart-sa-perstore", rows, {
        category: "country", value: "revenue_per_store", money: true, color: C.revenue, selected,
        tooltip: "{categoryY}: {valueX.formatNumber('$#,###')} per store\n{stores} stores, {revenue.formatNumber('$#.##a')} in total",
        onClick: row => Dash.filters.set("country", row.country)
      }));

    Dash.chart.load("chart-sa-yearly",
      async () => (await Dash.api.get("sales/yearly"))
        .map(r => Object.assign(r, { label: r.complete ? String(r.year) : `${r.year} (to 12 Nov)` })),
      rows => Dash.chart.columns("chart-sa-yearly", rows, {
        category: "label", value: "revenue", money: true, color: C.revenue,
        incompleteIf: row => !row.complete
      }));
  },

  pivotByYear(monthly) {
    const years = [...new Set(monthly.map(r => Number(r.month.slice(0, 4))))].sort();
    const rows = this.MONTHS.map(name => ({ month: name }));
    for (const r of monthly) {
      const year = r.month.slice(0, 4);
      const index = Number(r.month.slice(5, 7)) - 1;
      rows[index]["y" + year] = r.revenue;
    }
    return { rows, years };
  }
};
