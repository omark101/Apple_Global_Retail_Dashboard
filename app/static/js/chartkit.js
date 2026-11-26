/* ==========================================================================
   chartkit.js - shared amCharts 5 helpers, so every chart looks and behaves
   the same. Tab files never create amCharts objects directly; they call:

     Dash.chart.load(id, fetchData, draw)   loading / empty / error handling
     Dash.chart.line(id, rows, options)     line chart over months
     Dash.chart.barH(id, rows, options)     horizontal bar ranking
     Dash.chart.donut(id, rows, options)    share of a whole

   Each chart lives in its own amCharts Root. A chart is redrawn by disposing
   its old Root first (required by amCharts, avoids memory leaks).
   ========================================================================== */
Dash.chart = (function () {
  const roots = {};       // chart div id -> amCharts Root
  const requests = {};    // chart div id -> number of the latest request

  /* Same colours as the CSS variables in style.css */
  const COLORS = {
    revenue: 0x2F6FED, units: 0x14A3A3, attention: 0xF28C28,
    problem: 0xD64545, navy: 0x1F2A44, muted: 0x5B6675
  };
  /* Categorical palette for parts of a whole (10 categories) */
  const PALETTE = [0x2F6FED, 0x14A3A3, 0xF28C28, 0x8E6CEF, 0xD64545,
                   0x1F2A44, 0x5DADE2, 0x58B368, 0xE7B416, 0x9AA5B1];

  /* ---------- status overlay: loading / empty / error ---------- */
  function statusElement(id) {
    const chartDiv = document.getElementById(id);
    let wrap = chartDiv.parentElement;
    if (!wrap.classList.contains("chart-wrap")) {          // wrap the chart once
      wrap = document.createElement("div");
      wrap.className = "chart-wrap";
      chartDiv.parentNode.insertBefore(wrap, chartDiv);
      wrap.appendChild(chartDiv);
    }
    let el = wrap.querySelector(".chart-status");
    if (!el) {
      el = document.createElement("div");
      el.className = "chart-status";
      wrap.appendChild(el);
    }
    return el;
  }

  function setStatus(id, state, message) {
    const el = statusElement(id);
    if (state === "ok") { el.hidden = true; return; }
    const defaults = { loading: "Loading…", empty: "No data for these filters", error: "Could not load data" };
    el.hidden = false;
    el.className = "chart-status " + state;
    el.textContent = message || defaults[state];
  }

  /* ---------- Root management ---------- */
  function newRoot(id) {
    clear(id);
    const root = am5.Root.new(id);
    root.setThemes([am5themes_Animated.new(root), am5themes_ResponsiveMax.new(root)]);
    root.numberFormatter.setAll({
      numberFormat: "#,###.##",
      bigNumberPrefixes: [
        { number: 1e3, suffix: "K" }, { number: 1e6, suffix: "M" }, { number: 1e9, suffix: "B" }
      ]
    });
    roots[id] = root;
    return root;
  }

  function clear(id) {
    if (roots[id]) {
      roots[id].dispose();
      delete roots[id];
    }
  }

  /**
   * Fetch data, then draw it. Shows "Loading...", "No data" or the error
   * message on the chart. If filters change again before the data arrives,
   * the older (outdated) response is ignored.
   */
  async function load(id, fetchData, draw) {
    const ticket = (requests[id] = (requests[id] || 0) + 1);
    setStatus(id, "loading");
    try {
      const data = await fetchData();
      if (ticket !== requests[id]) return;                 // a newer request is running
      if (!data || data.length === 0) {
        clear(id);
        setStatus(id, "empty");
        return;
      }
      draw(data);
      setStatus(id, "ok");
    } catch (err) {
      if (ticket !== requests[id]) return;
      clear(id);
      setStatus(id, "error", "Could not load data: " + err.message);
      console.error(id, err);
    }
  }

  /* ---------- helpers ---------- */
  const monthTimestamp = m => {                         // "2024-03" -> timestamp of 1 Mar 2024
    const [y, mo] = m.split("-").map(Number);
    return new Date(y, mo - 1, 1).getTime();
  };
  const axisFormat = money => (money ? "$#.#a" : "#.#a");      // $1.2B, 640K
  const fullFormat = money => (money ? "$#,###" : "#,###");    // $1,234,567

  /**
   * Line chart over months.
   * options: { xField: "month", money: true,
   *            series: [{ field: "revenue", name: "Revenue", color: COLORS.revenue }] }
   */
  function line(id, rows, o) {
    const root = newRoot(id);
    const chart = root.container.children.push(am5xy.XYChart.new(root, {
      panX: false, panY: false, wheelX: "none", wheelY: "none", paddingLeft: 0
    }));
    const cursor = chart.set("cursor", am5xy.XYCursor.new(root, { behavior: "none" }));
    cursor.lineY.set("visible", false);

    const xAxis = chart.xAxes.push(am5xy.DateAxis.new(root, {
      baseInterval: { timeUnit: "month", count: 1 },
      renderer: am5xy.AxisRendererX.new(root, { minGridDistance: 70 }),
      tooltip: am5.Tooltip.new(root, {}),
      tooltipDateFormat: "MMMM yyyy"
    }));
    const yAxis = chart.yAxes.push(am5xy.ValueAxis.new(root, {
      renderer: am5xy.AxisRendererY.new(root, {}),
      numberFormat: axisFormat(o.money)
    }));

    const data = rows.map(r => Object.assign({}, r, { date: monthTimestamp(r[o.xField || "month"]) }));

    o.series.forEach(s => {
      const series = chart.series.push(am5xy.LineSeries.new(root, {
        name: s.name, xAxis, yAxis,
        valueXField: "date", valueYField: s.field,
        stroke: am5.color(s.color), fill: am5.color(s.color),
        tooltip: am5.Tooltip.new(root, {
          labelText: `{name}: {valueY.formatNumber('${fullFormat(o.money)}')}`
        })
      }));
      series.strokes.template.set("strokeWidth", 2.5);
      series.data.setAll(data);
      series.appear(800);
    });

    if (o.series.length > 1) {
      const legend = chart.children.push(am5.Legend.new(root, { centerX: am5.p50, x: am5.p50 }));
      legend.data.setAll(chart.series.values);
    }
    chart.appear(800, 100);
    return chart;
  }

  /**
   * Horizontal bar ranking (largest at the top).
   * options: { category: "country", value: "revenue", color, money: true,
   *            tooltip: "custom amCharts text", onClick: row => {...},
   *            highlight: "Japan" }   <- this bar is drawn in orange
   */
  function barH(id, rows, o) {
    const root = newRoot(id);
    const chart = root.container.children.push(am5xy.XYChart.new(root, {
      panX: false, panY: false, wheelX: "none", wheelY: "none", paddingLeft: 0
    }));

    const yRenderer = am5xy.AxisRendererY.new(root, {
      inversed: true, minGridDistance: 8, cellStartLocation: 0.12, cellEndLocation: 0.88
    });
    yRenderer.labels.template.setAll({ fontSize: 12, maxWidth: 170, oversizedBehavior: "truncate" });
    yRenderer.grid.template.set("visible", false);
    const yAxis = chart.yAxes.push(am5xy.CategoryAxis.new(root, {
      categoryField: o.category, renderer: yRenderer
    }));

    const xAxis = chart.xAxes.push(am5xy.ValueAxis.new(root, {
      min: 0, extraMax: 0.15,                               // room for the value labels
      numberFormat: axisFormat(o.money),
      renderer: am5xy.AxisRendererX.new(root, { minGridDistance: 70 })
    }));

    const series = chart.series.push(am5xy.ColumnSeries.new(root, {
      xAxis, yAxis, valueXField: o.value, categoryYField: o.category,
      fill: am5.color(o.color), stroke: am5.color(o.color)
    }));
    series.columns.template.setAll({
      cornerRadiusTR: 4, cornerRadiusBR: 4, strokeOpacity: 0,
      tooltipText: o.tooltip || `{categoryY}: {valueX.formatNumber('${fullFormat(o.money)}')}`
    });

    // One selected bar (e.g. the filtered country) in the attention colour
    if (o.highlight) {
      const pick = (normal, target) =>
        target.dataItem && target.dataItem.dataContext[o.category] === o.highlight
          ? am5.color(COLORS.attention) : normal;
      series.columns.template.adapters.add("fill", pick);
      series.columns.template.adapters.add("stroke", pick);
    }

    // Value printed at the end of each bar
    series.bullets.push(() => am5.Bullet.new(root, {
      locationX: 1,
      sprite: am5.Label.new(root, {
        text: `{valueX.formatNumber('${axisFormat(o.money)}')}`,
        populateText: true, centerY: am5.p50, paddingLeft: 6,
        fontSize: 11, fill: am5.color(COLORS.muted)
      })
    }));

    if (o.onClick) {                                        // click a bar -> filter
      series.columns.template.set("cursorOverStyle", "pointer");
      series.columns.template.events.on("click", ev => o.onClick(ev.target.dataItem.dataContext));
    }

    yAxis.data.setAll(rows);
    series.data.setAll(rows);
    series.appear(800);
    chart.appear(800, 100);
    return chart;
  }

  /**
   * Donut chart: share of a whole, with a legend showing each share in %.
   * options: { category: "category", value: "revenue", money: true, centerLabel: "Total" }
   */
  function donut(id, rows, o) {
    const root = newRoot(id);
    const chart = root.container.children.push(am5percent.PieChart.new(root, {
      layout: root.horizontalLayout, innerRadius: am5.percent(55)
    }));
    const series = chart.series.push(am5percent.PieSeries.new(root, {
      valueField: o.value, categoryField: o.category,
      legendValueText: "{valuePercentTotal.formatNumber('0.0')}%"
    }));
    series.get("colors").set("colors", (o.colors || PALETTE).map(c => am5.color(c)));
    series.labels.template.set("forceHidden", true);         // the legend carries the labels
    series.ticks.template.set("forceHidden", true);
    series.slices.template.setAll({
      stroke: am5.color(0xffffff), strokeWidth: 2,
      tooltipText: `{category}: {valuePercentTotal.formatNumber('0.0')}% ({value.formatNumber('${fullFormat(o.money)}')})`
    });

    // Total in the middle of the donut
    const total = rows.reduce((sum, r) => sum + r[o.value], 0);
    chart.seriesContainer.children.push(am5.Label.new(root, {
      centerX: am5.p50, centerY: am5.p50, textAlign: "center",
      text: `[fontSize:12px #5B6675]${o.centerLabel || "Total"}[/]\n[bold fontSize:18px]${o.money ? Dash.fmt.money(total) : Dash.fmt.compact(total)}[/]`
    }));

    const legend = chart.children.push(am5.Legend.new(root, {
      centerY: am5.p50, y: am5.p50, layout: root.verticalLayout
    }));
    legend.labels.template.setAll({ fontSize: 12, maxWidth: 130, oversizedBehavior: "truncate" });
    legend.valueLabels.template.setAll({ fontSize: 12, textAlign: "right", width: 48 });
    legend.markers.template.setAll({ width: 12, height: 12 });

    series.data.setAll(rows);
    legend.data.setAll(series.dataItems);
    series.appear(800, 100);
    return chart;
  }

  return { load, line, barH, donut, setStatus, clear, COLORS, PALETTE };
})();
