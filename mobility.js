/* Mobility layer. Reads data/<business>/<site>/mobility.json (written by the pipeline). Click any shaded area (or a name in the list)
   to see the flows into and out of that area; "Back to site" returns to the study site's own area. */
(() => {
  "use strict";
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const fmt = (v) => Math.round(v).toLocaleString("en-IN");
  const pct = (v, d = 0) => (v >= 0 ? "+" : "-") + Math.abs(v * 100).toFixed(d) + "%";
  const M = { d: null, base: null, dir: "in", day: "weekday", fest: null, show: true, busy: false, nearPin: null };
  const RAMP = [[255, 244, 214], [254, 214, 140], [253, 164, 87], [236, 100, 56], [178, 36, 40]];
  const ramp = (t) => { t = Math.max(0, Math.min(.9999, t)); const x = t * 4, i = Math.floor(x), f = x - i; return [0, 1, 2].map((k) => Math.round(RAMP[i][k] + (RAMP[i + 1][k] - RAMP[i][k]) * f)); };
  const dateTxt = (s) => new Date(s + "T00:00:00Z").toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
  const redo = () => { if (typeof redraw === "function") redraw(); };
  const cur = () => (M.dir === "in" ? M.d.inbound : M.d.outbound)[M.day];
  const adj = () => (M.fest ? 1 + M.fest.effect : 1);
  const active = () => { const p = $("mobilityTab"); return !!p && p.classList.contains("active"); };
  const focusTo = () => (M.d === M.base ? D.site.centre : [M.d.site.lng, M.d.site.lat]);

  function render() {
    const el = $("mobilityTab"); if (!el || !M.d) return;
    const d = M.d, s = d.site, c = cur(), a = adj(), inb = d.inbound[M.day], mx = Math.max(1, ...c.top.map((t) => t.people));
    const fests = M.base.festivals.filter((f) => f.material), off = M.d !== M.base;
    el.innerHTML = `
      <div class="layer ${M.show ? "on" : ""}" id="mbLayer"><label class="layer-head"><input type="checkbox" id="mbShow" ${M.show ? "checked" : ""} />
        <div><div class="layer-name">Mobility flows</div><div class="layer-desc">Origin areas and flows on the map</div></div>
        <div class="layer-icon">${typeof ico === "function" ? ico("map-pin-route", null, 18, 1.4) : ""}</div></label></div>
      <div class="mb-focus"><div><div class="mb-l">${off ? "SELECTED AREA" : "STUDY SITE AREA"}</div><div class="mb-fn">${esc(s.name)}</div></div>${off ? `<button type="button" id="mbBack">Back to site</button>` : ""}</div>
      <div class="mb-seg" id="mbDir"><button data-v="in" class="${M.dir === "in" ? "on" : ""}">Visitors coming in</button><button data-v="out" class="${M.dir === "out" ? "on" : ""}">Residents going out</button></div>
      <div class="mb-seg" id="mbDay"><button data-v="weekday" class="${M.day === "weekday" ? "on" : ""}">Weekday</button><button data-v="weekend" class="${M.day === "weekend" ? "on" : ""}">Weekend</button></div>
      <div class="kpi-grid">
        <div class="kpi"><div class="mb-l">${M.dir === "in" ? "VISITORS / DAY" : "PEOPLE LEAVING / DAY"}</div><div class="v">${fmt(c.total * a)}</div></div>
        <div class="kpi"><div class="mb-l">${M.dir === "in" ? "FROM OWN AREA" : "RESIDENTS"}</div><div class="v">${M.dir === "in" ? fmt(inb.from_own_area * a) : fmt(s.residents)}</div></div>
        <div class="kpi"><div class="mb-l">LEAVE HOME</div><div class="v">${(s.leave_home_share[M.day] * 100).toFixed(0)}%</div></div>
        <div class="kpi"><div class="mb-l">TRIP REACH</div><div class="v">${s.decay_km[M.day].toFixed(1)} km</div></div>
      </div>
      <div class="section"><div class="section-title"><h4>${M.dir === "in" ? "Where visitors come from" : "Where residents go"}</h4></div>
        ${c.top.slice(0, 12).map((t, i) => `<div class="mb-row" data-pin="${esc(t.pin)}" title="${esc(t.district)} · ${t.km.toFixed(1)} km · click to open this area"><span class="mb-n">${i + 1}</span><span class="mb-nm">${esc(t.name)}</span><span class="mb-v">${fmt(t.people * a)}</span><i style="width:${(t.people / mx * 100).toFixed(0)}%"></i></div>`).join("")}</div>
      ${M.dir === "in" ? `<div class="section"><div class="section-title"><h4>Visitors by distance</h4></div>
        <div class="mb-bands">${inb.bands.map((b, i) => `<div style="flex:${Math.max(b.share, .01)};background:${`rgb(${ramp(i / 4).join(",")})`}" title="${esc(b.label)} · ${fmt(b.people)}"></div>`).join("")}</div>
        <div class="mb-bl">${inb.bands.filter((b) => b.share >= .005).map((b) => `<span>${esc(b.label)} <b>${(b.share * 100).toFixed(0)}%</b></span>`).join("")}</div></div>` : ""}
      <div class="section"><div class="section-title"><h4>Festival &amp; holiday effect</h4></div>
        <div class="mb-fest ${M.fest ? "" : "on"}" data-f=""><span>Normal day</span></div>
        ${fests.map((f) => `<div class="mb-fest ${M.fest && M.fest.id === f.id ? "on" : ""}" data-f="${esc(f.id)}"><span>${esc(f.name)} <span class="mb-d">· ${esc(dateTxt(f.date))}</span></span><em class="${f.effect < 0 ? "neg" : "pos"}">${pct(f.effect)} <span class="mb-d">(${pct(f.low)} to ${pct(f.high)})</span></em></div>`).join("") || `<div class="mb-d" style="padding:6px 9px">No festival moves this state's movement beyond normal variation.</div>`}</div>`;
    el.classList.toggle("mb-busy", M.busy);
    $("mbDir").onclick = (e) => { const v = e.target.dataset.v; if (v) { M.dir = v; render(); redo(); } };
    $("mbDay").onclick = (e) => { const v = e.target.dataset.v; if (v) { M.day = v; render(); redo(); } };
    el.querySelectorAll(".mb-fest").forEach((r) => { r.onclick = () => { M.fest = M.base.festivals.find((f) => f.id === r.dataset.f) || null; render(); redo(); }; });
    el.querySelectorAll(".mb-row").forEach((r) => { r.onclick = () => openArea(r.dataset.pin); });
    $("mbShow").onchange = (e) => { M.show = e.target.checked; $("mbLayer").classList.toggle("on", M.show); redo(); };
    const bk = $("mbBack"); if (bk) bk.onclick = () => { M.d = M.base; render(); redo(); fit(); };
  }

  async function openArea(pin) {
    if (M.busy || !pin || (M.d && M.d.site.pin === pin)) return;
    M.busy = true; render();
    try {
      const d = pin === M.base.site.pin ? M.base : await getJSON(`api/mobility/${encodeURIComponent(pin)}?near=${encodeURIComponent(M.nearPin)}`);
      M.d = d;
    } catch (e) { /* keep the current area */ }
    M.busy = false; render(); redo(); fit();
  }

  function layers() {
    if (!M.d || !M.show || !active()) return [];
    const c = cur(), by = {}; c.top.forEach((t) => { by[t.pin] = t; });
    const mx = Math.max(1, ...c.top.map((t) => t.people)), to = focusTo();
    return [
      new deck.GeoJsonLayer({ id: "mob-areas", data: M.d.geometry.features, pickable: true, stroked: true, filled: true, lineWidthUnits: "pixels", getLineColor: (f) => (f.properties.site ? [29, 29, 31, 255] : [255, 255, 255, 190]),
        getLineWidth: (f) => (f.properties.site ? 2.5 : 0.8), getFillColor: (f) => { const t = by[f.properties.pin]; return f.properties.site ? [29, 29, 31, 40] : t ? [...ramp(Math.sqrt(t.people / mx)), 120] : [200, 200, 205, 40]; },
        updateTriggers: { getFillColor: [M.dir, M.day, M.d.site.pin] }, autoHighlight: true, highlightColor: [255, 255, 255, 80] }),
      new deck.ArcLayer({ id: "mob-arcs", data: c.top.slice(0, 12), getSourcePosition: (t) => (M.dir === "in" ? [t.lng, t.lat] : to), getTargetPosition: (t) => (M.dir === "in" ? to : [t.lng, t.lat]),
        getSourceColor: [29, 29, 31, 200], getTargetColor: [236, 100, 56, 235], getWidth: (t) => 1 + 4 * Math.sqrt(t.people / mx), widthUnits: "pixels", getHeight: 0.35,
        updateTriggers: { getSourcePosition: [M.dir, M.d.site.pin], getTargetPosition: [M.dir, M.d.site.pin] } })];
  }

  const bounds = () => { let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; const w = (c) => { if (typeof c[0] === "number") { x0 = Math.min(x0, c[0]); x1 = Math.max(x1, c[0]); y0 = Math.min(y0, c[1]); y1 = Math.max(y1, c[1]); } else c.forEach(w); };
    M.d.geometry.features.forEach((f) => w(f.geometry.coordinates)); return [[x0, y0], [x1, y1]]; };
  const fit = () => { if (typeof map !== "undefined" && map && M.d) { try { map.fitBounds(bounds(), { padding: { top: 70, bottom: 190, left: 60, right: 440 }, maxZoom: 12.5, duration: 700 }); } catch (e) { /* keep the view */ } } };

  let wasOn = false;
  document.addEventListener("click", (e) => { if (M.d && e.target.closest && e.target.closest(".tab, [data-rail]")) setTimeout(() => {
    const on = active();
    if (on && !wasOn && typeof map !== "undefined" && map) { M.prev = { center: map.getCenter(), zoom: map.getZoom() }; fit(); }
    else if (!on && wasOn && M.prev && typeof map !== "undefined" && map) { M.d = M.base; render(); map.easeTo({ center: M.prev.center, zoom: M.prev.zoom, duration: 600 }); }
    wasOn = on; redo(); }, 90); });

  async function load(base) {
    M.d = M.base = null; M.fest = null; M.busy = false;
    try { M.base = M.d = await getJSON(base + "mobility.json"); M.nearPin = M.base.site.pin; } catch (e) { M.d = M.base = null; }
    const on = !!M.d;
    ["mobilityTabBtn", "railMobility"].forEach((id) => { const b = $(id); if (b) b.style.display = on ? "" : "none"; });
    if (on) render();
  }
  // a click on a shaded area opens that area (called from the map's click handler)
  function pick(info) { const o = info && info.object; if (o && o.properties && o.properties.pin) openArea(o.properties.pin); }
  function tip(info) { const o = info && info.object; if (!o || !o.properties) return null; const t = cur().top.find((x) => x.pin === o.properties.pin);
    return { html: `<div class="tt-t">${esc(o.properties.name)}</div><div class="tt-s">${t ? fmt(t.people * adj()) + " people / day" : o.properties.site ? "selected area" : "click to open"}</div>` }; }
  window.AGTMobility = { load, layers, render, pick, tip, available: () => !!M.base };
})();
