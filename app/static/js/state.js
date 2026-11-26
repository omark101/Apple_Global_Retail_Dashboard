/* ==========================================================================
   state.js - the single source of truth for the dashboard.
   Every other file reads the current filters and active tab from here.
   ========================================================================== */
window.Dash = window.Dash || {};

Dash.state = {
  filters: { year: "", country: "", store: "", category: "" },   // "" = All
  activeTab: "overview",
  // display settings (gear menu): theme light | dark | system, palette standard | cb, numbers short | full
  settings: { theme: "light", palette: "standard", numbers: "short" },
  rendered: {}            // tab name -> filter key it was last drawn with
};

Dash.tabs = {};           // each tab file registers itself here: Dash.tabs.overview = {...}

/** Current filters as query parameters (empty ones left out), plus any extras. */
Dash.query = function (extra) {
  const q = {};
  for (const [key, value] of Object.entries(Dash.state.filters)) {
    if (value !== "") q[key] = value;
  }
  return Object.assign(q, extra || {});
};

/** A string that changes whenever any filter changes. */
Dash.filterKey = function () {
  return JSON.stringify(Dash.state.filters);
};
