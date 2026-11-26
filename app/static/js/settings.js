/* ==========================================================================
   settings.js - the gear menu: Theme, Colour palette, Numbers, Reset.

   The choice is written onto <html> as data attributes
   (data-theme="dark", data-palette="cb", data-numbers="full"). The CSS swaps
   its colour variables from those attributes; the charts get the matching
   palette through Dash.chart.applyPalette() and are redrawn.
   ========================================================================== */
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

    // every segmented control in the panel sets one setting
    panel.querySelectorAll(".toggle[data-setting]").forEach(group => {
      group.querySelectorAll("button").forEach(b =>
        b.addEventListener("click", () => this.set(group.dataset.setting, b.dataset.value)));
    });
    document.getElementById("settings-reset").addEventListener("click", () => this.resetAll());

    // "System" follows the computer's own light/dark switch, even while the page is open
    this.systemDark.addEventListener("change", () => {
      if (Dash.state.settings.theme === "system") this.set("theme", "system");
    });
    this.apply();
  },

  /** Change one setting, then redraw what is on screen. */
  set(name, value) {
    Dash.state.settings[name] = value;
    this.apply();
    Dash.onFiltersChanged();                 // redraws the visible tab with the new colours / numbers
  },

  /** Write the settings onto the page and the charts' palette. */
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

  /** Back to the defaults, and clear every filter. */
  resetAll() {
    Object.assign(Dash.state.settings, this.DEFAULTS);
    this.apply();
    Dash.filters.reset();                    // also redraws
  }
};
