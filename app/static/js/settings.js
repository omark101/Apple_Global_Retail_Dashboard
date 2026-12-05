Dash.settings = {
  DEFAULTS: { theme: "light", palette: "standard", numbers: "short" },
  systemDark: window.matchMedia("(prefers-color-scheme: dark)"),

  init() {
    const button = document.getElementById("settings-btn");
    const panel = document.getElementById("settings-panel");

    const open = show => {
      panel.hidden = !show;
      button.setAttribute("aria-expanded", String(show));
    };
    button.addEventListener("click", e => { e.stopPropagation(); open(panel.hidden); });
    document.addEventListener("click", e => { if (!panel.hidden && !panel.contains(e.target)) open(false); });
    document.addEventListener("keydown", e => { if (e.key === "Escape" && !panel.hidden) { open(false); button.focus(); } });

    panel.querySelectorAll(".toggle[data-setting]").forEach(group => {
      group.querySelectorAll("button").forEach(b =>
        b.addEventListener("click", () => this.set(group.dataset.setting, b.dataset.value)));
    });
    document.getElementById("settings-reset").addEventListener("click", () => this.resetAll());

    this.systemDark.addEventListener("change", () => {
      if (Dash.state.settings.theme === "system") this.set("theme", "system");
    });
    this.apply();
  },

  set(name, value) {
    Dash.state.settings[name] = value;
    this.apply();
    Dash.onFiltersChanged();
  },

  apply() {
    const s = Dash.state.settings;
    const theme = s.theme === "system" ? (this.systemDark.matches ? "dark" : "light") : s.theme;
    const root = document.documentElement;
    root.dataset.theme = theme;
    root.dataset.palette = s.palette;
    root.dataset.numbers = s.numbers;
    Dash.chart.applyPalette(`${theme}-${s.palette}`);

    document.querySelectorAll("#settings-panel .toggle[data-setting]").forEach(group => {
      group.querySelectorAll("button").forEach(b => {
        const on = b.dataset.value === s[group.dataset.setting];
        b.classList.toggle("active", on);
        b.setAttribute("aria-pressed", String(on));
      });
    });
    if (Dash.filters.options) Dash.filters.fitWidths();
  },

  resetAll() {
    Object.assign(Dash.state.settings, this.DEFAULTS);
    this.apply();
    Dash.filters.reset();
  }
};
