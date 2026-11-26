/* ==========================================================================
   filters.js - fills the four filter pills from /api/filters and updates the
   dashboard when one of them changes. A pill that is set gets a soft accent
   fill; "Reset" appears only while a filter is set.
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
    this.reset_ = document.getElementById("f-reset");
    this.options = await Dash.api.get("filters");

    this.addOptions(this.el.year, this.options.years.map(y => [y, y]));
    this.addOptions(this.el.country, this.options.countries.map(c => [c, c]));
    this.addOptions(this.el.category, this.options.categories.map(c => [c, c]));
    this.fillStores();

    for (const name of Object.keys(this.el)) {
      this.el[name].addEventListener("change", e => this.set(name, e.target.value));
    }
    this.reset_.addEventListener("click", () => this.reset());
    this.update();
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
    // some stores share name AND city, so a repeated "name (city)" also shows the store ID
    Dash.uniqueLabels(stores, s => `${s.name} (${s.city})`, "id");
    this.addOptions(this.el.store, stores.map(s => [s.id, s.label]));

    if (!stores.some(s => s.id === Dash.state.filters.store)) Dash.state.filters.store = "";
    this.el.store.value = Dash.state.filters.store;
  },

  /** Change one filter (from a pill or a chart click) and redraw. */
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
    this.update();
    Dash.onFiltersChanged();
  },

  reset() {
    for (const name of Object.keys(Dash.state.filters)) Dash.state.filters[name] = "";
    for (const select of Object.values(this.el)) select.value = "";
    this.fillStores();
    this.update();
    Dash.onFiltersChanged();
  },

  /** Pill states, Reset visibility, pill widths and the screen-reader summary. */
  update() {
    const f = Dash.state.filters;
    for (const [name, select] of Object.entries(this.el)) {
      select.parentElement.classList.toggle("active", f[name] !== "");
    }
    this.reset_.hidden = !Object.values(f).some(v => v !== "");

    const store = this.options.stores.find(s => s.id === f.store);
    const parts = [f.year || "all years", f.country || "all countries",
                   store ? store.label || store.name : "all stores", f.category || "all categories"];
    document.getElementById("f-summary").textContent = "Showing " + parts.join(", ");
    this.fitWidths();
  },

  /** Each pill is as wide as the option it shows (a <select> is normally as wide as its longest option). */
  fitWidths() {
    const ctx = (this.canvas = this.canvas || document.createElement("canvas")).getContext("2d");
    for (const select of Object.values(this.el)) {
      const style = getComputedStyle(select);
      ctx.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
      const text = select.options[select.selectedIndex].text;
      select.style.width = Math.ceil(ctx.measureText(text).width) + 44 + "px";   // padding + chevron
    }
  }
};
