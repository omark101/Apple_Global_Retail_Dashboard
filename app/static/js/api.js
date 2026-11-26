/* ==========================================================================
   api.js - every request to the Flask API goes through Dash.api.get().
   It adds the current filters to the URL and turns API errors into
   JavaScript errors with a readable message.
   ========================================================================== */
Dash.api = {
  /**
   * GET /api/<path>?<filters>&<extra>
   * Example: Dash.api.get("products/top", { metric: "units", limit: 10 })
   */
  async get(path, extra) {
    const params = new URLSearchParams(Dash.query(extra));
    const response = await fetch(`/api/${path}?${params}`);
    const body = await response.json().catch(() => ({}));
    if (!response.ok) {
      throw new Error(body.error || `Server error (HTTP ${response.status})`);
    }
    return body;
  }
};

/* Number formatting used by KPI cards and HTML text (charts use amCharts formats). */
Dash.fmt = {
  money:   v => new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", notation: "compact", maximumFractionDigits: 2 }).format(v),
  moneyFull: v => new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 }).format(v),
  compact: v => new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 2 }).format(v),
  int:     v => new Intl.NumberFormat("en-US").format(v),
  pct:     v => `${Number(v).toFixed(2)}%`
};
