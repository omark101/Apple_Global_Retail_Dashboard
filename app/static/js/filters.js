Dash.filters = {
  options: null,
  el: {},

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

  addOptions(select, pairs) {
    select.length = 1;
    for (const [value, text] of pairs) select.add(new Option(text, value));
  },

  fillStores() {
    const country = Dash.state.filters.country;
    const stores = this.options.stores.filter(s => !country || s.country === country);
    Dash.uniqueLabels(stores, s => `${s.name} (${s.city})`, "id");
    this.addOptions(this.el.store, stores.map(s => [s.id, s.label]));

    if (!stores.some(s => s.id === Dash.state.filters.store)) Dash.state.filters.store = "";
    this.el.store.value = Dash.state.filters.store;
  },

  set(name, value) {
    Dash.state.filters[name] = String(value);

    if (name === "country") this.fillStores();
    if (name === "store" && value) {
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

  fitWidths() {
    const ctx = (this.canvas = this.canvas || document.createElement("canvas")).getContext("2d");
    for (const select of Object.values(this.el)) {
      const style = getComputedStyle(select);
      ctx.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
      const text = select.options[select.selectedIndex].text;
      select.style.width = Math.ceil(ctx.measureText(text).width) + 44 + "px";
    }
  }
};
