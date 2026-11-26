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

/* Number formatting used by KPI tiles and HTML text (charts use amCharts formats).
   money() and compact() follow the Numbers setting: Short ($6.17B) or Full ($6,166,293,030). */
Dash.fmt = {
  full:      () => Dash.state.settings.numbers === "full",
  moneyFull: v => new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 }).format(v),
  int:       v => new Intl.NumberFormat("en-US").format(v),
  money:     v => Dash.fmt.full() ? Dash.fmt.moneyFull(v)
                 : new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", notation: "compact", maximumFractionDigits: 2 }).format(v),
  compact:   v => Dash.fmt.full() ? Dash.fmt.int(v)
                 : new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 2 }).format(v),
  pct:       v => `${Number(v).toFixed(2)}%`
};

/**
 * Some names repeat in the data (two "HomePod mini" products, several stores
 * with the same name and city). Chart categories must be unique, so a repeated
 * name gets its ID added: "Apple Chadstone, Melbourne (ST-12)".
 */
Dash.uniqueLabels = function (rows, makeName, idField) {
  const counts = {};
  rows.forEach(r => (counts[makeName(r)] = (counts[makeName(r)] || 0) + 1));
  rows.forEach(r => (r.label = counts[makeName(r)] > 1 ? `${makeName(r)} (${r[idField]})` : makeName(r)));
  return rows;
};
