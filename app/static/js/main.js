/* ==========================================================================
   main.js - starts the dashboard and switches tabs.
   Only the visible tab is drawn. A tab is redrawn when it becomes visible
   and the filters changed since it was last drawn.
   ========================================================================== */

/** Draw the active tab if it is out of date. */
Dash.refresh = function () {
  const tab = Dash.state.activeTab;
  const key = Dash.filterKey();
  if (Dash.state.rendered[tab] === key) return;         // already up to date
  Dash.state.rendered[tab] = key;
  if (Dash.tabs[tab]) Dash.tabs[tab].render();
};

/** Called by filters.js: every tab is now out of date; redraw the visible one. */
Dash.onFiltersChanged = function () {
  Dash.state.rendered = {};
  Dash.refresh();
};

function showTab(name) {
  document.querySelectorAll(".tab").forEach(b => b.classList.toggle("active", b.dataset.tab === name));
  document.querySelectorAll(".panel").forEach(p => p.classList.toggle("active", p.id === "panel-" + name));
  Dash.state.activeTab = name;
  Dash.refresh();
}

function showPageError(message) {
  const box = document.createElement("p");
  box.className = "page-error";
  box.textContent = message;
  document.querySelector("main").prepend(box);
}

am5.ready(async function () {
  Dash.settings.init();                       // theme and palette first, so the first charts use them
  document.querySelectorAll(".tab").forEach(b => b.addEventListener("click", () => showTab(b.dataset.tab)));
  // tabs with their own controls (e.g. the Revenue | Units switch) set them up once
  Object.values(Dash.tabs).forEach(tab => tab.init && tab.init());
  try {
    await Dash.filters.init();
    document.fonts.ready.then(() => Dash.filters.fitWidths());   // re-measure once the web font has loaded
  } catch (err) {
    showPageError("Could not reach the dashboard API: " + err.message);
    return;
  }
  Dash.refresh();
});
