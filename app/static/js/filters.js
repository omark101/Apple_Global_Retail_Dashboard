/* ==========================================================================
   filters.js - fills the four filter dropdowns from /api/filters and
   updates the dashboard when one of them changes.
   ========================================================================== */
Dash.filters = {
  options: null,                     // { years, countries, stores, categories } from the API
  el: {},                            // the <select> elements

  async init() {
    this.el = {
      year: document.getElementById("f-year"),
      country: document.getElementById("f-country"),
      store: document.getElementById("f-store"),
      category: document.getElementById("f-category")
    };
    this.options = await Dash.api.get("filters");

    this.addOptions(this.el.year, this.options.years.map(y => [y, y]));
    this.addOptions(this.el.country, this.options.countries.map(c => [c, c]));
    this.addOptions(this.el.category, this.options.categories.map(c => [c, c]));
    this.fillStores();

    for (const name of Object.keys(this.el)) {
      this.el[name].addEventListener("change", e => this.set(name, e.target.value));
    }
    document.getElementById("f-reset").addEventListener("click", () => this.reset());
    this.updateSummary();
  },

  /** Append [value, text] pairs as <option>s, keeping the first "All ..." option. */
  addOptions(select, pairs) {
    select.length = 1;
    for (const [value, text] of pairs) select.add(new Option(text, value));
  },

  /** Store list shows only the stores of the selected country. */
  fillStores() {
    const country = Dash.state.filters.country;
    const stores = this.options.stores.filter(s => !country || s.country === country);
    this.addOptions(this.el.store, stores.map(s => [s.id, `${s.name} (${s.city})`]));

    // a store from another country is no longer valid
    if (!stores.some(s => s.id === Dash.state.filters.store)) Dash.state.filters.store = "";
    this.el.store.value = Dash.state.filters.store;
  },

  /** Change one filter (from a dropdown or a chart click) and redraw. */
  set(name, value) {
    Dash.state.filters[name] = String(value);

    if (name === "country") this.fillStores();
    if (name === "store" && value) {                        // picking a store also sets its country
      const store = this.options.stores.find(s => s.id === value);
      Dash.state.filters.country = store.country;
      this.el.country.value = store.country;
      this.fillStores();
    }
    this.el[name].value = Dash.state.filters[name];
    this.updateSummary();
    Dash.onFiltersChanged();
  },

  reset() {
    for (const name of Object.keys(Dash.state.filters)) Dash.state.filters[name] = "";
    for (const select of Object.values(this.el)) select.value = "";
    this.fillStores();
    this.updateSummary();
    Dash.onFiltersChanged();
  },

  /** "Showing: 2023 · Japan · all stores · all categories" */
  updateSummary() {
    const f = Dash.state.filters;
    const store = this.options.stores.find(s => s.id === f.store);
    const parts = [
      f.year || "all years",
      f.country || "all countries",
      store ? `${store.name} (${store.city})` : "all stores",
      f.category || "all categories"
    ];
    document.getElementById("f-summary").textContent = "Showing: " + parts.join(" · ");
  }
};
