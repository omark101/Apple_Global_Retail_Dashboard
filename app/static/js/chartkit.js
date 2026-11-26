/* ==========================================================================
   chartkit.js - shared amCharts 5 helpers, so every chart looks and behaves
   the same. Tab files never create amCharts objects directly; they call:

     Dash.chart.load(id, fetchData, draw)    loading / empty / error handling
     Dash.chart.line(id, rows, options)      one metric over months
     Dash.chart.lines(id, rows, options)     several lines over a category axis (Jan..Dec, one per year)
     Dash.chart.barH(id, rows, options)      horizontal bar ranking
     Dash.chart.columns(id, rows, options)   vertical columns (per year, per month)
     Dash.chart.barsGrouped(id, rows, opt)   horizontal bars, two series side by side
     Dash.chart.scatter(id, rows, options)   one dot per item, two measures
     Dash.chart.map(id, rows, options)       world map shaded by a value

   Colour rules (dashboard-design skill): colour follows the entity
   (revenue, units), grey for everything that is not selected, amber for
   incomplete periods, red only for problems. The actual colours come from the
   palette chosen in Settings (light/dark x standard/colour-blind safe).
   Each chart lives in its own amCharts Root, disposed before a redraw.
   ========================================================================== */
Dash.chart = (function () {
  const roots = {};       // chart div id -> amCharts Root
  const requests = {};    // chart div id -> number of the latest request

  /*
   * Four palettes = 2 themes x 2 colour sets. Same meanings in each:
   * revenue, units, attention (incomplete / needs a look), problem, grey (unselected),
   * neutral (plain counts), plus the colours of text, grid, tooltip and map.
   * The colour-blind set uses the Okabe-Ito colours (blue, orange, vermillion,
   * reddish purple), which stay distinct for red-green and blue-yellow colour blindness.
   * Keep in step with the CSS variables in style.css.
   */
  const PALETTES = {
    "light-standard": {
      revenue: 0x0F7F57, units: 0x3E63DD, attention: 0xC98A00, problem: 0xD23F45, grey: 0xC5C8CE, neutral: 0x8A8F98,
      ink: 0x17171A, muted: 0x66666D, grid: 0x000000, gridOpacity: 0.06, tip: 0x1F2530,
      empty: 0xE6E6E3, border: 0xFFFFFF, heatMin: 0xBFE3D3, heatMax: 0x0F7F57
    },
    "dark-standard": {
      revenue: 0x34C48B, units: 0x7B96FF, attention: 0xF6B100, problem: 0xFF6B70, grey: 0x3A3E45, neutral: 0x777D87,
      ink: 0xF2F3F5, muted: 0x9AA0AA, grid: 0xFFFFFF, gridOpacity: 0.08, tip: 0x2A3548,
      empty: 0x26292E, border: 0x16181B, heatMin: 0x1D4536, heatMax: 0x34C48B
    },
    "light-cb": {
      revenue: 0x0072B2, units: 0xE69F00, attention: 0xCC79A7, problem: 0xD55E00, grey: 0xC5C8CE, neutral: 0x8A8F98,
      ink: 0x17171A, muted: 0x66666D, grid: 0x000000, gridOpacity: 0.06, tip: 0x1F2530,
      empty: 0xE6E6E3, border: 0xFFFFFF, heatMin: 0xC9DFEE, heatMax: 0x0072B2
    },
    "dark-cb": {
      revenue: 0x56B4E9, units: 0xE69F00, attention: 0xCC79A7, problem: 0xF07B3F, grey: 0x3A3E45, neutral: 0x777D87,
      ink: 0xF2F3F5, muted: 0x9AA0AA, grid: 0xFFFFFF, gridOpacity: 0.08, tip: 0x2A3548,
      empty: 0x26292E, border: 0x16181B, heatMin: 0x1B3B52, heatMax: 0x56B4E9
    }
  };
  // The current palette. Tab files read Dash.chart.COLORS.revenue etc. at draw time;
  // settings.js swaps the values with applyPalette() and then redraws.
  const COLORS = Object.assign({}, PALETTES["light-standard"]);
  function applyPalette(key) { Object.assign(COLORS, PALETTES[key]); }

  const FONT = '"Schibsted Grotesk", system-ui, sans-serif';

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

  /* ---------- Root with the dashboard's look ---------- */
  function newRoot(id) {
    clear(id);
    const root = am5.Root.new(id);

    const look = am5.Theme.new(root);
    look.rule("Label").setAll({ fontFamily: FONT, fontSize: 12, fill: am5.color(COLORS.muted) });
    look.rule("Grid").setAll({ stroke: am5.color(COLORS.grid), strokeOpacity: COLORS.gridOpacity });
    // dark tooltip with white text
    look.rule("Tooltip").setAll({ getFillFromSprite: false, autoTextColor: false, pointerOrientation: "vertical" });
    look.rule("PointedRectangle", ["tooltip", "background"]).setAll({
      fill: am5.color(COLORS.tip), fillOpacity: 0.96, strokeOpacity: 0, cornerRadius: 8
    });
    look.rule("Label", ["tooltip"]).setAll({ fill: am5.color(0xffffff), fontSize: 12, paddingTop: 6, paddingBottom: 6 });

    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    root.setThemes([
      ...(reduceMotion ? [] : [am5themes_Animated.new(root)]),
      am5themes_ResponsiveMax.new(root),
      look
    ]);
    root.numberFormatter.setAll({
      numberFormat: "#,###.##",
      bigNumberPrefixes: [{ number: 1e3, suffix: "K" }, { number: 1e6, suffix: "M" }, { number: 1e9, suffix: "B" }]
    });
    roots[id] = root;
    return root;
  }

  function clear(id) {
    if (roots[id]) { roots[id].dispose(); delete roots[id]; }
  }

  /**
   * Fetch data, then draw it. Shows "Loading...", "No data" or the error on the
   * chart. If filters change again before the data arrives, the outdated
   * response is ignored.
   */
  async function load(id, fetchData, draw) {
    const ticket = (requests[id] = (requests[id] || 0) + 1);
    setStatus(id, "loading");
    try {
      const data = await fetchData();
      if (ticket !== requests[id]) return;                 // a newer request is running
      if (!data || data.length === 0) { clear(id); setStatus(id, "empty"); return; }
      draw(data);
      setStatus(id, "ok");
    } catch (err) {
      if (ticket !== requests[id]) return;
      clear(id);
      setStatus(id, "error", "Could not load data: " + err.message);
      console.error(id, err);
    }
  }

  /* ---------- small helpers ---------- */
  const monthTimestamp = m => {                         // "2024-03" -> 1 Mar 2024
    const [y, mo] = m.split("-").map(Number);
    return new Date(y, mo - 1, 1).getTime();
  };
  const axisFormat = money => (money ? "$#.#a" : "#.#a");      // $1.2B, 640K
  const fullFormat = money => (money ? "$#,###" : "#,###");    // $1,234,567
  // value printed on a bar: short or full, following the Numbers setting
  const labelFormat = money => (Dash.fmt.full() ? fullFormat(money) : axisFormat(money));

  function xyChart(root) {
    return root.container.children.push(am5xy.XYChart.new(root, {
      panX: false, panY: false, wheelX: "none", wheelY: "none", paddingLeft: 0,
      layout: root.verticalLayout
    }));
  }

  function addLegend(root, chart) {
    const legend = chart.children.push(am5.Legend.new(root, { centerX: am5.p50, x: am5.p50, marginTop: 6 }));
    legend.markers.template.setAll({ width: 10, height: 10 });
    legend.labels.template.setAll({ fontSize: 12, fill: am5.color(COLORS.ink) });
    legend.data.setAll(chart.series.values);
    return legend;
  }

  /** Add "%" (or another unit) after every axis label. */
  function axisSuffix(axis, suffix) {
    if (!suffix) return;
    axis.get("renderer").labels.template.adapters.add("text", text => (text ? text + suffix : text));
  }

  /**
   * Colour rules for bars and columns:
   *   o.selected    one category value (e.g. the filtered country): it keeps the
   *                 entity colour, every other bar turns grey
   *   o.emphasizeIf rule: matching bars get o.emphasizeColor, the rest o.color
   *   o.incompleteIf rule: matching bars are drawn dashed with a faint fill
   */
  function styleColumns(series, o) {
    const base = am5.color(o.color);
    const hasSelection = o.selected && o.rows.some(r => r[o.category] === o.selected);
    const pick = (fallback, target) => {
      const row = target.dataItem && target.dataItem.dataContext;
      if (!row) return fallback;
      if (hasSelection) return row[o.category] === o.selected ? base : am5.color(COLORS.grey);
      if (o.emphasizeIf && o.emphasizeIf(row)) return am5.color(o.emphasizeColor);
      if (o.incompleteIf && o.incompleteIf(row)) return am5.color(COLORS.attention);
      return fallback;
    };
    series.columns.template.adapters.add("fill", pick);
    series.columns.template.adapters.add("stroke", pick);
    if (o.incompleteIf) {
      const row = t => t.dataItem && t.dataItem.dataContext;
      series.columns.template.adapters.add("fillOpacity", (v, t) => (row(t) && o.incompleteIf(row(t)) ? 0.15 : v));
      series.columns.template.adapters.add("strokeOpacity", (v, t) => (row(t) && o.incompleteIf(row(t)) ? 1 : v));
      series.columns.template.adapters.add("strokeDasharray", (v, t) => (row(t) && o.incompleteIf(row(t)) ? [4, 3] : v));
    }
  }

  /**
   * One metric over months, with a soft gradient under the line.
   * options: { xField: "month", money: true, series: [{ field, name, color }] }
   */
  function line(id, rows, o) {
    const root = newRoot(id);
    const chart = xyChart(root);
    const cursor = chart.set("cursor", am5xy.XYCursor.new(root, { behavior: "none" }));
    cursor.lineY.set("visible", false);

    const xAxis = chart.xAxes.push(am5xy.DateAxis.new(root, {
      baseInterval: { timeUnit: "month", count: 1 },
      renderer: am5xy.AxisRendererX.new(root, { minGridDistance: 80 }),
      tooltip: am5.Tooltip.new(root, {}), tooltipDateFormat: "MMMM yyyy"
    }));
    xAxis.get("renderer").grid.template.set("visible", false);
    const yAxis = chart.yAxes.push(am5xy.ValueAxis.new(root, {
      renderer: am5xy.AxisRendererY.new(root, {}), numberFormat: axisFormat(o.money)
    }));

    const data = rows.map(r => Object.assign({}, r, { date: monthTimestamp(r[o.xField || "month"]) }));
    o.series.forEach(s => {
      const series = chart.series.push(am5xy.LineSeries.new(root, {
        name: s.name, xAxis, yAxis, valueXField: "date", valueYField: s.field,
        stroke: am5.color(s.color), fill: am5.color(s.color),
        tooltip: am5.Tooltip.new(root, { labelText: `[bold fontSize:14px]{valueY.formatNumber('${fullFormat(o.money)}')}[/]\n{valueX.formatDate('MMMM yyyy')}` })
      }));
      series.strokes.template.set("strokeWidth", 2);
      series.fills.template.setAll({
        visible: true, fillOpacity: 1,
        fillGradient: am5.LinearGradient.new(root, { rotation: 90, stops: [{ opacity: 0.15 }, { opacity: 0 }] })
      });
      series.data.setAll(data);
      series.appear(800);
    });
    chart.appear(800, 100);
    return chart;
  }

  /**
   * Several lines over a category axis.
   * options: { category: "month", money: true,
   *            series: [{ field, name, color, width, dashed }] }
   */
  function lines(id, rows, o) {
    const root = newRoot(id);
    const chart = xyChart(root);
    const cursor = chart.set("cursor", am5xy.XYCursor.new(root, { behavior: "none" }));
    cursor.lineY.set("visible", false);

    const xAxis = chart.xAxes.push(am5xy.CategoryAxis.new(root, {
      categoryField: o.category, renderer: am5xy.AxisRendererX.new(root, { minGridDistance: 30 })
    }));
    xAxis.get("renderer").grid.template.set("visible", false);
    const yAxis = chart.yAxes.push(am5xy.ValueAxis.new(root, {
      renderer: am5xy.AxisRendererY.new(root, {}), numberFormat: axisFormat(o.money)
    }));

    o.series.forEach(s => {
      const series = chart.series.push(am5xy.LineSeries.new(root, {
        name: s.name, xAxis, yAxis, categoryXField: o.category, valueYField: s.field,
        stroke: am5.color(s.color), fill: am5.color(s.color),
        tooltip: am5.Tooltip.new(root, { labelText: `{name}: [bold]{valueY.formatNumber('${fullFormat(o.money)}')}[/]` })
      }));
      series.strokes.template.setAll({ strokeWidth: s.width || 1.5, strokeDasharray: s.dashed ? [5, 4] : [] });
      series.data.setAll(rows);
      series.appear(800);
    });
    xAxis.data.setAll(rows);
    addLegend(root, chart);                          // click a legend item to hide/show a line
    chart.appear(800, 100);
    return chart;
  }

  /**
   * Horizontal bar ranking (largest at the top).
   * options: { category, value, color, money, format, suffix, tooltip, onClick,
   *            selected, emphasizeIf, emphasizeColor }   (see styleColumns)
   */
  function barH(id, rows, o) {
    const root = newRoot(id);
    const chart = xyChart(root);
    const fmt = o.format || axisFormat(o.money);

    const yRenderer = am5xy.AxisRendererY.new(root, {
      inversed: true, minGridDistance: 8, cellStartLocation: 0.18, cellEndLocation: 0.82
    });
    yRenderer.labels.template.setAll({ fontSize: 12, fill: am5.color(COLORS.ink), maxWidth: 230, oversizedBehavior: "truncate" });
    yRenderer.grid.template.set("visible", false);
    const yAxis = chart.yAxes.push(am5xy.CategoryAxis.new(root, { categoryField: o.category, renderer: yRenderer }));

    const xAxis = chart.xAxes.push(am5xy.ValueAxis.new(root, {
      min: 0, extraMax: 0.15, numberFormat: fmt,
      renderer: am5xy.AxisRendererX.new(root, { minGridDistance: 70 })
    }));
    axisSuffix(xAxis, o.suffix);

    const series = chart.series.push(am5xy.ColumnSeries.new(root, {
      xAxis, yAxis, valueXField: o.value, categoryYField: o.category,
      fill: am5.color(o.color), stroke: am5.color(o.color)
    }));
    series.columns.template.setAll({
      cornerRadiusTR: 4, cornerRadiusBR: 4, strokeOpacity: 0, fillOpacity: 0.9,
      tooltipText: o.tooltip || `{categoryY}\n[bold]{valueX.formatNumber('${o.format || fullFormat(o.money)}')}${o.suffix || ""}[/]`
    });
    styleColumns(series, Object.assign({ rows }, o));

    // value at the end of each bar; with flagEmphasized a ⚠ marks the emphasised
    // bars, so the meaning does not depend on colour alone
    series.bullets.push(() => {
      const label = am5.Label.new(root, {
        text: `{valueX.formatNumber('${o.format || labelFormat(o.money)}')}${o.suffix || ""}`, populateText: true,
        centerY: am5.p50, paddingLeft: 6, fontSize: 11
      });
      if (o.flagEmphasized && o.emphasizeIf) {
        label.adapters.add("text", (text, target) =>
          target.dataItem && o.emphasizeIf(target.dataItem.dataContext) ? "\u26A0 " + text : text);
      }
      return am5.Bullet.new(root, { locationX: 1, sprite: label });
    });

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
   * Vertical columns.
   * options: { category, value, color, money, tooltip, incompleteIf, emphasizeIf, emphasizeColor }
   */
  function columns(id, rows, o) {
    const root = newRoot(id);
    const chart = xyChart(root);
    const xAxis = chart.xAxes.push(am5xy.CategoryAxis.new(root, {
      categoryField: o.category,
      renderer: am5xy.AxisRendererX.new(root, { minGridDistance: 20, cellStartLocation: 0.22, cellEndLocation: 0.78 })
    }));
    xAxis.get("renderer").grid.template.set("visible", false);
    const yAxis = chart.yAxes.push(am5xy.ValueAxis.new(root, {
      min: 0, extraMax: 0.1, numberFormat: axisFormat(o.money), renderer: am5xy.AxisRendererY.new(root, {})
    }));
    const series = chart.series.push(am5xy.ColumnSeries.new(root, {
      xAxis, yAxis, categoryXField: o.category, valueYField: o.value,
      fill: am5.color(o.color), stroke: am5.color(o.color)
    }));
    series.columns.template.setAll({
      cornerRadiusTL: 4, cornerRadiusTR: 4, strokeOpacity: 0, fillOpacity: 0.9,
      tooltipText: o.tooltip || `{categoryX}\n[bold]{valueY.formatNumber('${fullFormat(o.money)}')}[/]`
    });
    styleColumns(series, Object.assign({ rows }, o));
    series.bullets.push(() => am5.Bullet.new(root, {
      locationY: 1,
      sprite: am5.Label.new(root, {
        text: `{valueY.formatNumber('${labelFormat(o.money)}')}`, populateText: true,
        centerX: am5.p50, centerY: am5.p100, paddingBottom: 4, fontSize: 11
      })
    }));
    xAxis.data.setAll(rows);
    series.data.setAll(rows);
    series.appear(800);
    chart.appear(800, 100);
    return chart;
  }

  /**
   * Horizontal bars, several series side by side per category.
   * options: { category, format, suffix, series: [{ field, name, color }] }
   */
  function barsGrouped(id, rows, o) {
    const root = newRoot(id);
    const chart = xyChart(root);
    const yRenderer = am5xy.AxisRendererY.new(root, {
      inversed: true, minGridDistance: 8, cellStartLocation: 0.12, cellEndLocation: 0.88
    });
    yRenderer.labels.template.setAll({ fontSize: 12, fill: am5.color(COLORS.ink), maxWidth: 150, oversizedBehavior: "truncate" });
    yRenderer.grid.template.set("visible", false);
    const yAxis = chart.yAxes.push(am5xy.CategoryAxis.new(root, { categoryField: o.category, renderer: yRenderer }));
    const xAxis = chart.xAxes.push(am5xy.ValueAxis.new(root, {
      min: 0, numberFormat: o.format || "#.#", renderer: am5xy.AxisRendererX.new(root, { minGridDistance: 60 })
    }));
    axisSuffix(xAxis, o.suffix);
    o.series.forEach(s => {
      const series = chart.series.push(am5xy.ColumnSeries.new(root, {
        name: s.name, xAxis, yAxis, valueXField: s.field, categoryYField: o.category,
        fill: am5.color(s.color), stroke: am5.color(s.color)
      }));
      series.columns.template.setAll({
        cornerRadiusTR: 3, cornerRadiusBR: 3, strokeOpacity: 0, fillOpacity: 0.9, height: am5.percent(88),
        tooltipText: `{categoryY}\n{name}: [bold]{valueX.formatNumber('${o.format || "#.#"}')}${o.suffix || ""}[/]`
      });
      series.data.setAll(rows);
      series.appear(800);
    });
    yAxis.data.setAll(rows);
    addLegend(root, chart);
    chart.appear(800, 100);
    return chart;
  }

  /**
   * Scatter plot: one dot per row.
   * options: { x, y, color, xFormat, yFormat, yMin, tooltip }
   */
  function scatter(id, rows, o) {
    const root = newRoot(id);
    const chart = xyChart(root);
    const xAxis = chart.xAxes.push(am5xy.ValueAxis.new(root, {
      numberFormat: o.xFormat, renderer: am5xy.AxisRendererX.new(root, { minGridDistance: 60 })
    }));
    const yAxis = chart.yAxes.push(am5xy.ValueAxis.new(root, {
      min: o.yMin, numberFormat: o.yFormat, renderer: am5xy.AxisRendererY.new(root, {})
    }));
    const series = chart.series.push(am5xy.LineSeries.new(root, { xAxis, yAxis, valueXField: o.x, valueYField: o.y }));
    series.strokes.template.set("strokeOpacity", 0);          // dots only
    series.bullets.push(() => am5.Bullet.new(root, {
      sprite: am5.Circle.new(root, {
        radius: 5, fill: am5.color(o.color), fillOpacity: 0.55, stroke: am5.color(o.color), strokeWidth: 1,
        tooltipText: o.tooltip
      })
    }));
    series.data.setAll(rows);
    series.appear(800);
    chart.appear(800, 100);
    return chart;
  }

  /**
   * World map: countries with data shaded from pale to money green by value;
   * countries without data stay grey; the selected country gets an accent outline.
   * rows need: { id: ISO code, value, tooltip }. options: { selected, money, onClick }
   */
  function map(id, rows, o) {
    const root = newRoot(id);
    const chart = root.container.children.push(am5map.MapChart.new(root, {
      panX: "none", panY: "none", wheelX: "none", wheelY: "none",
      projection: am5map.geoNaturalEarth1(), layout: root.verticalLayout
    }));
    const polygons = chart.series.push(am5map.MapPolygonSeries.new(root, {
      geoJSON: am5geodata_worldLow, exclude: ["AQ"], valueField: "value", calculateAggregates: true
    }));
    polygons.mapPolygons.template.setAll({
      fill: am5.color(COLORS.empty), stroke: am5.color(COLORS.border), strokeWidth: 0.6,
      tooltipText: "{name}: no stores", templateField: "polygonSettings"
    });
    polygons.set("heatRules", [{
      target: polygons.mapPolygons.template, dataField: "value", key: "fill",
      min: am5.color(COLORS.heatMin), max: am5.color(COLORS.heatMax)
    }]);
    polygons.data.setAll(rows.map(r => Object.assign({}, r, {
      polygonSettings: Object.assign(
        { tooltipText: r.tooltip, cursorOverStyle: o.onClick ? "pointer" : "default" },
        r.id === o.selected ? { stroke: am5.color(COLORS.ink), strokeWidth: 2.5 } : {}
      )
    })));
    if (o.onClick) {
      polygons.mapPolygons.template.events.on("click", ev => {
        const row = ev.target.dataItem && ev.target.dataItem.dataContext;
        if (row && row.value !== undefined) o.onClick(row);        // grey countries do nothing
      });
    }
    const values = rows.map(r => r.value);
    const fmt = v => (o.money ? Dash.fmt.money(v) : Dash.fmt.compact(v));
    chart.children.push(am5.HeatLegend.new(root, {
      orientation: "horizontal", startColor: am5.color(COLORS.heatMin), endColor: am5.color(COLORS.heatMax),
      startText: fmt(Math.min(...values)), endText: fmt(Math.max(...values)),
      stepCount: 5, width: am5.percent(36), x: am5.p50, centerX: am5.p50, marginTop: 6
    }));
    chart.appear(800, 100);
    return chart;
  }

  return { load, line, lines, barH, columns, barsGrouped, scatter, map, setStatus, clear, COLORS, applyPalette };
})();
