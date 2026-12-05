Dash.refresh = function () {
  const tab = Dash.state.activeTab;
  const key = Dash.filterKey();
  if (Dash.state.rendered[tab] === key) return;
  Dash.state.rendered[tab] = key;
  if (Dash.tabs[tab]) Dash.tabs[tab].render();
};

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
  Dash.settings.init();
  document.querySelectorAll(".tab").forEach(b => b.addEventListener("click", () => showTab(b.dataset.tab)));
  Object.values(Dash.tabs).forEach(tab => tab.init && tab.init());
  try {
    await Dash.filters.init();
    document.fonts.ready.then(() => Dash.filters.fitWidths());
  } catch (err) {
    showPageError("Could not reach the dashboard API: " + err.message);
    return;
  }
  Dash.refresh();
});
