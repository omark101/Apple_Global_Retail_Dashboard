Dash.tabs.warranty = {
  MONTHS: ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"],
  OPEN: ["Pending", "In Progress"],
  kpiRequest: 0,

  render() {
    const C = Dash.chart.COLORS;
    const summary = Dash.api.get("warranty/summary");
    this.kpis(summary);

    Dash.chart.load("chart-wa-status",
      () => Dash.api.get("warranty/status"),
      rows => Dash.chart.barH("chart-wa-status", rows, {
        category: "status", value: "claims", color: C.grey,
        emphasizeIf: row => this.OPEN.includes(row.status), emphasizeColor: C.attention,
        tooltip: "{categoryY}\n[bold]{valueX.formatNumber('#,###')}[/] claims, {share}%"
      }));

    Dash.chart.load("chart-wa-monthly",
      async () => {
        const [rows, s] = await Promise.all([Dash.api.get("warranty/monthly"), summary]);
        const lastDay = Number((s.last_claim || "").slice(8, 10));
        return rows.map((r, i) => Object.assign(r, {
          label: this.MONTHS.at(Number(r.month.slice(5, 7)) - 1),
          partial: i === rows.length - 1 && lastDay < 28
        }));
      },
      rows => Dash.chart.columns("chart-wa-monthly", rows, {
        category: "label", value: "claims", color: C.neutral,
        incompleteIf: row => row.partial,
        tooltip: "{categoryX} 2024\n[bold]{valueY.formatNumber('#,###')}[/] claims"
      }));

    const rateChart = (id, by, limit) => Dash.chart.load(id,
      async () => {
        const [rows, s] = await Promise.all([Dash.api.get("warranty/rates", { by, limit }), summary]);
        rows.overall = s.claim_rate;
        return Dash.uniqueLabels(rows, r => r.name, "id");
      },
      rows => Dash.chart.barH(id, rows, {
        category: "label", value: "rate_per_100", format: "#.##", color: C.grey,
        emphasizeIf: row => row.rate_per_100 > rows.overall, emphasizeColor: C.problem,
        flagEmphasized: true,
        tooltip: "{categoryY}\n[bold]{rate_per_100}[/] per 100 sales\n{claims.formatNumber('#,###')} claims in {transactions.formatNumber('#,###')} sales"
      }));
    rateChart("chart-wa-products", "product", 10);
    rateChart("chart-wa-categories", "category", 20);
  },

  async kpis(summary) {
    const ticket = ++this.kpiRequest;
    const ids = ["kpi-wa-claims", "kpi-wa-valid", "kpi-wa-rate", "kpi-wa-excluded"];
    ids.forEach(id => (document.getElementById(id).textContent = "…"));
    try {
      const s = await summary;
      if (ticket !== this.kpiRequest) return;
      document.getElementById("kpi-wa-claims").textContent = Dash.fmt.int(s.claims);
      document.getElementById("kpi-wa-valid").textContent = Dash.fmt.int(s.valid_claims);
      document.getElementById("kpi-wa-rate").textContent = s.claim_rate.toFixed(2);
      document.getElementById("kpi-wa-excluded").textContent = Dash.fmt.int(s.excluded);
    } catch (err) {
      if (ticket !== this.kpiRequest) return;
      ids.forEach(id => (document.getElementById(id).textContent = "—"));
      console.error("Warranty KPIs", err);
    }
  }
};
