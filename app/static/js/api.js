Dash.api = {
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

Dash.uniqueLabels = function (rows, makeName, idField) {
  const counts = {};
  rows.forEach(r => (counts[makeName(r)] = (counts[makeName(r)] || 0) + 1));
  rows.forEach(r => (r.label = counts[makeName(r)] > 1 ? `${makeName(r)} (${r[idField]})` : makeName(r)));
  return rows;
};
