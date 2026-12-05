window.Dash = window.Dash || {};

Dash.state = {
  filters: { year: "", country: "", store: "", category: "" },
  activeTab: "overview",
  settings: { theme: "light", palette: "standard", numbers: "short" },
  rendered: {}
};

Dash.tabs = {};

Dash.query = function (extra) {
  const q = {};
  for (const [key, value] of Object.entries(Dash.state.filters)) {
    if (value !== "") q[key] = value;
  }
  return Object.assign(q, extra || {});
};

Dash.filterKey = function () {
  return JSON.stringify(Dash.state.filters);
};
