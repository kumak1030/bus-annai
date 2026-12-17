/* ===== All-routes map （全路線マップ) =====
   Every collected route pattern drawn on ONE geographic map
   (user request 2026-12-10), coloured by operator, with
   per-operator show/hide chips and an estimated-bus-position
   toggle. Data is the same pattern + road-shape assets the map
   route diagram uses (assets/odakyu-gtfs-routes.js /
   toei-gtfs-routes.js / catalog-patterns.js + route-shapes.js /
   catalog-shapes.js): 1,918 patterns, ~86k shape vertices.
   Performance: identical geometries (the same line in both
   directions / duplicated variants) are drawn once, and so is
   every individual road segment within an operator — over half
   the segment draws are exact repeats of a segment another
   pattern of the same operator already drew (shared trunks), and
   stacking them at partial opacity made shared roads render
   darker and muddier than single-pattern roads. Each pattern
   therefore contributes only the runs of segments no earlier
   pattern of its operator covered, as one MultiLineString.
   Lines get a white casing (fading in with zoom) so different
   operators' lines stay separable where they overlap or cross,
   and operators are layered biggest-first so minority lines sit
   on top. All operators share ONE GeoJSON source (per-feature
   colour; 22 per-operator sources left the lines unloaded on
   phones, user report 2026-12-18), so the map control's own
   tiling simplifies and culls to the viewport in one worker
   job; toggling an operator re-mounts with only the enabled
   operators' features,
   keeping the current centre/zoom (recovered from invisible
   anchor markers, the same trick gmap.js uses). Bus positions
   are estimated ONLY for patterns intersecting the current
   viewport, in time-sliced chunks so the page never freezes,
   deduped by bus key, and drawn as an SVG overlay glued to the
   map via the anchors (never by remounting the map: that caused
   whiteout/jank and the bus count flickering through 0);
   they refresh every 30 s and after the view settles elsewhere.
   Drawn line geometry is simplified to ~12 m; tap identification
   keeps the full shape.
   Tapping a line identifies the nearest patterns with a
   segment grid index (the map control exposes no feature-click
   for overlays), highlights the chosen one with an SVG overlay
   glued to the map via the anchors — redrawn every animation
   frame while a selection exists (the same rAF glue gmap.js
   uses for its pin; a 1-second ticker left the highlight
   stranded where the map used to be during pan/zoom) — and
   offers the jump into
   the map route diagram. Open/close mirrors the other maps:
   html.amap-on shows #allMapView; the universal back watcher
   restores via window.__amapSig / window.__amapRestore. */
(function(){
  "use strict";
  /* Expressway / airport patterns deleted from the map diagrams
     (user request 2026-12-14: 「路線図の高速バスがまたバグって
     るからバグってるやつはもう消しちゃおう」「地図の路線図
     ね」): a pattern whose consecutive stops sit more than
     ~8 km apart is a highway/airport express working — its
     stops are tens of kilometres apart, so whenever its road
     geometry was missing, stale-cached or failed to load, the
     line fell back to straight stop-to-stop spokes radiating
     across the map (user reports 2026-12-12 / 12-13 / 12-14),
     and even road-following it reads as a straight spoke at
     city zoom. Those patterns are removed from BOTH map
     diagrams (this all-routes map and the map route diagram in
     assets/gmap.js, same test); the vertical route diagram,
     timetables and search keep them. */
  function isExpresswayPattern(r){
    var stops = (r && r[5]) || [];
    for(var i = 0; i + 1 < stops.length; i++){
      var a = stops[i], b = stops[i + 1];
      if(a[1] == null || a[2] == null || b[1] == null || b[2] == null) continue;
      var dx = (b[2] - a[2]) * 0.81, dy = b[1] - a[1];
      if(dx * dx + dy * dy > 0.072 * 0.072) return true;
    }
    return false;
  }
  /* Inagi City i-bus naming (user reports 2026-12-14): the Odakyu
     GTFS rows call the B/C courses 新Bコース / 新Cコース while the
     collected catalogue rows call the whole system iバス, so the
     same course appeared twice under two names. Normalise every
     i-bus row to route iバス with its course in the title
     (Aコース / Bコース / Cコース) and keep one row per course
     and direction, preferring the collected catalogue row. */
  function mapPatterns(rows){
    var out = [], ibusAt = {};
    rows.forEach(function(r){
      if(isExpresswayPattern(r)) return;
      var route = r[1], course = null;
      var stops = r[5] || [];
      var first = stops.length ? stops[0][0] : "";
      var last = stops.length ? stops[stops.length - 1][0] : "";
      if(route === "新Bコース" || route === "新Cコース") course = route.charAt(1) + "コース";
      else if(route === "iバス"){
        var names = stops.map(function(s){ return s[0]; });
        course = first === last ? "Cコース"
          : (names.indexOf("稲城・府中メモリアルパーク") >= 0 ? "Aコース" : "Bコース");
      }
      if(!course){ out.push(r); return; }
      var row = r.slice();
      row[1] = "iバス";
      row[2] = course + " " + (course === "Cコース" ? first + "循環" : first + "〜" + last);
      var key = course + "|" + first + "|" + last;
      if(ibusAt[key] != null){
        if(route === "iバス") out[ibusAt[key]] = row;
        return;
      }
      ibusAt[key] = out.length;
      out.push(row);
    });
    return out;
  }
  var ROUTES = mapPatterns((window.ODAKYU_GTFS_ROUTES || []).concat(window.TOEI_GTFS_ROUTES || []).concat(window.CATALOG_GTFS_ROUTES || []));
  var SHAPES = Object.assign({}, window.ROUTE_SHAPES || {}, window.CATALOG_SHAPES || {});
  function opLabel(r){ return r[6] || "小田急バス"; }
  function opList(r){ return opLabel(r).split("・"); }
  /* Hachiko Bus: each route is its own colour layer (vehicle
     colour), while the operator filter still follows opList(). */
  function primOp(r){ return OP_COLORS[r[1]] && (String(r[1]).indexOf("ハチ公・") === 0 || r[1] === "あかいくつ") ? r[1] : opList(r)[0]; }
  /* Operator colours: the map route diagram's line colours, extended
     to every operator the catalogue carries. */
  var OP_COLORS = {
    "小田急バス": "#d21f26", "都営バス": "#5da423", "川崎市バス": "#1f8fd0",
    "東急バス": "#e84393", "国際興業バス": "#0aa58c", "相鉄バス": "#1b6ac9",
    "横浜市営バス": "#f9a825", "臨港バス": "#0068b7", "京急バス": "#5b9bd5", "kmモビリティサービス": "#26a69a",
    "神奈川中央交通": "#e8890c", "京王バス": "#7b1fa2", "西武バス": "#009944",
    "東武バス": "#d97c06", "東京BRT": "#00a0e9", "京成バス": "#8e44ad",
    "空港バス": "#e67e22", "南観光交通": "#16a085", "あじさい号": "#9b59b6",
    "コミュニティバス": "#7f8c8d", "日立自動車交通": "#a93226",
    "JRバス関東": "#2e7d32", "JR東海バス": "#ef6c00", "上田バス": "#6d4c41",
    "フジエクスプレス": "#283593", "東京空港交通": "#00838f", "Kバス": "#558b2f",
    "関東バス": "#4527a0", "日の丸自動車興業": "#ad1457", "江ノ電バス": "#e8760c",
    /* Hachiko Bus vehicle colours, keyed by route (see primOp). */
    "ハチ公・夕やけこやけ": "#e60012", "ハチ公・神宮の杜": "#0068b7",
    "ハチ公・春の小川": "#e8760c", "ハチ公・丘を越えて": "#e8760c",
    /* Akai-kutsu red retro vehicle (see primOp). */
    "あかいくつ": "#c8102e"
  };
  function opColor(name){ return OP_COLORS[name] || "#666666"; }
  function esc(s){
    return String(s == null ? "" : s).replace(/[&<>"]/g, function(c){
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c];
    });
  }
  function label(r){ return (r[1] ? r[1] + "　" : "") + r[2]; }

  /* ---- pattern preparation (once, lazily on first open) ---- */
  var prepared = false;
  var ops = [];            /* [{name,color,count,enabled}] by count desc */
  var opEnabled = {};      /* name -> bool */
  var pats = [];           /* {r, prim, ops, shape, bbox, draw, feature} */
  var grid = {};           /* "cx,cy" -> [patIndex, segIndex, ...] */
  var CELL = 0.02;
  function prepare(){
    if(prepared) return;
    /* Re-read the pattern/shape globals at first open instead of
       trusting the snapshot taken when this script loaded: if
       registration or a shape asset landed after allmap.js ran,
       the stale snapshot drew the expressway patterns as
       straight stop-to-stop spokes (user report 2026-12-13:
       「また地図バグって高速バス直線になってる」). */
    var liveRoutes = mapPatterns((window.ODAKYU_GTFS_ROUTES || []).concat(window.TOEI_GTFS_ROUTES || []).concat(window.CATALOG_GTFS_ROUTES || []));
    if(liveRoutes.length > ROUTES.length) ROUTES = liveRoutes;
    var liveShapes = Object.assign({}, window.ROUTE_SHAPES || {}, window.CATALOG_SHAPES || {});
    if(Object.keys(liveShapes).length > Object.keys(SHAPES).length) SHAPES = liveShapes;
    ops = []; opEnabled = {}; pats = []; grid = {};
    var opCount = {};
    ROUTES.forEach(function(r){
      opList(r).forEach(function(o){ opCount[o] = (opCount[o] || 0) + 1; });
    });
    ops = Object.keys(opCount).map(function(name){
      return { name: name, color: opColor(name), count: opCount[name] };
    }).sort(function(a, b){ return b.count - a.count; });
    ops.forEach(function(o){ opEnabled[o.name] = true; });
    /* Dedupe identical line geometry within the same primary
       operator (both-directions pairs and duplicated variants):
       drawn once, but every pattern stays in the tap index. */
    var seen = {};
    ROUTES.forEach(function(r, idx){
      var shape = SHAPES[r[0]];
      if(!shape || shape.length < 2){
        /* GTFS-registered patterns have no build-time shape of
           their own: stitch the line from the shared segment
           road geometry (assets/gtfs-shapes.js) instead of
           straight stop-to-stop hops — the expressway patterns'
           stops are tens of kilometres apart, so the straight
           fallback drew them as radiating spokes off the roads
           (user report 2026-12-12). */
        shape = (window.__roadShapeForStops && window.__roadShapeForStops(r[5])) ||
          r[5].map(function(s){ return [s[2], s[1]]; });
      }
      /* Drop points with missing / out-of-area coordinates:
         GTFS-registered patterns (registered into the catalogue
         after the search data loads, 4,529 patterns vs 1,978
         before) can carry stops whose coordinates were never
         resolved, and one null point made prepare() throw on
         toFixed — the whole all-routes map then opened with no
         routes at all (root cause, user report 2026-12-18:
         「全路線マップ路線が表示されない」). */
      shape = shape.filter(function(pt){
        return pt && isFinite(pt[0]) && isFinite(pt[1]) &&
          pt[0] > 129 && pt[0] < 147 && pt[1] > 30 && pt[1] < 47;
      });
      if(shape.length < 2) return;
      var prim = primOp(r);
      var key = prim + "|" + shape.map(function(p){ return p[0].toFixed(5) + "," + p[1].toFixed(5); }).join(";");
      var rkey = prim + "|" + shape.slice().reverse().map(function(p){ return p[0].toFixed(5) + "," + p[1].toFixed(5); }).join(";");
      var draw = !seen[key] && !seen[rkey];
      if(draw) seen[key] = 1;
      var bb = [180, 90, -180, -90];
      shape.forEach(function(p){
        if(p[0] < bb[0]) bb[0] = p[0]; if(p[1] < bb[1]) bb[1] = p[1];
        if(p[0] > bb[2]) bb[2] = p[0]; if(p[1] > bb[3]) bb[3] = p[1];
      });
      var pat = {
        idx: pats.length, r: r, prim: prim, ops: opList(r),
        shape: shape, bbox: bb, draw: draw, geom: null,
        feature: null /* built by the segment-dedupe pass below */
      };
      pats.push(pat);
      /* Segment grid for tap identification. */
      for(var i = 0; i + 1 < shape.length; i++){
        var a = shape[i], b = shape[i + 1];
        var cx0 = Math.floor(Math.min(a[0], b[0]) / CELL), cx1 = Math.floor(Math.max(a[0], b[0]) / CELL);
        var cy0 = Math.floor(Math.min(a[1], b[1]) / CELL), cy1 = Math.floor(Math.max(a[1], b[1]) / CELL);
        if((cx1 - cx0 + 1) * (cy1 - cy0 + 1) > 64){ cx1 = cx0; cy1 = cy0; }
        for(var cx = cx0; cx <= cx1; cx++) for(var cy = cy0; cy <= cy1; cy++){
          var k = cx + "," + cy;
          (grid[k] || (grid[k] = [])).push(pat.idx, i);
        }
      }
    });
    /* Segment dedupe within each operator: a pattern contributes
       only runs of segments no earlier pattern of the same
       operator already drew, so a road shared by ten patterns
       renders exactly like a road used by one (no opacity
       stacking). Safe under operator toggling: a pattern is
       visible whenever its primary operator is enabled, so a
       pattern whose segments were deduped against an earlier
       same-operator pattern is never shown while that earlier
       pattern is hidden. Round caps/joins keep run joints
       seamless where a run meets an already-drawn segment. */
    var segSeen = {};
    pats.forEach(function(pat){
      if(!pat.draw) return;
      var shape = pat.shape, runs = [], run = null;
      for(var i = 0; i + 1 < shape.length; i++){
        var a = shape[i], b = shape[i + 1];
        var ka = a[0].toFixed(5) + "," + a[1].toFixed(5);
        var kb = b[0].toFixed(5) + "," + b[1].toFixed(5);
        var sk = pat.prim + "|" + (ka < kb ? ka + "|" + kb : kb + "|" + ka);
        if(segSeen[sk]){ run = null; continue; }
        segSeen[sk] = 1;
        if(!run){ run = [a, b]; runs.push(run); }
        else run.push(b);
      }
      if(runs.length){
        runs = runs.map(simplifyRun).filter(function(r){ return r.length >= 2; });
        pat.feature = {
          type: "Feature",
          geometry: { type: "MultiLineString", coordinates: runs },
          properties: { label: label(pat.r) + "（" + opLabel(pat.r) + "）", color: opColor(pat.prim) }
        };
      }
    });
    prepared = true;
  }
  /* Douglas-Peucker at ~12 m for the DRAWN geometry only (tap
     identification keeps the full shape): cuts the vertex count
     the GPU has to push on every pan/zoom frame. */
  function simplifyRun(run){
    if(run.length <= 2) return run;
    var tol = 0.00011, keep = new Array(run.length).fill(false);
    keep[0] = keep[run.length - 1] = true;
    var stack = [[0, run.length - 1]];
    while(stack.length){
      var seg = stack.pop(), a = run[seg[0]], b = run[seg[1]];
      var dx = b[0] - a[0], dy = b[1] - a[1];
      var len2 = dx * dx + dy * dy, worst = -1, worstD = tol;
      for(var i = seg[0] + 1; i < seg[1]; i++){
        var px = run[i][0] - a[0], py = run[i][1] - a[1];
        var d = len2 > 0 ? Math.abs(px * dy - py * dx) / Math.sqrt(len2)
                         : Math.sqrt(px * px + py * py);
        if(d > worstD){ worstD = d; worst = i; }
      }
      if(worst > 0){ keep[worst] = true; stack.push([seg[0], worst], [worst, seg[1]]); }
    }
    return run.filter(function(_, i){ return keep[i]; });
  }
  function patVisible(pat){
    for(var i = 0; i < pat.ops.length; i++) if(opEnabled[pat.ops[i]]) return true;
    return false;
  }

  var state = {
    map: null, view: null, /* {lat,lng,zoom} last known */
    showBuses: true, buses: [], busAt: 0, busVersion: 0,
    estimating: false, estGen: 0, selPat: null, tick: 0,
    lastEstCenter: null, seenCenter: null, seenAt: 0, mounted: false
  };
  window.__amapSig = "all";
  var ANCHORS = [
    { lat: 35.95, lng: 139.15 }, { lat: 35.95, lng: 140.05 },
    { lat: 35.15, lng: 139.15 }, { lat: 35.15, lng: 140.05 }
  ];
  function worldOf(lat, lng){
    var phi = lat * Math.PI / 180;
    return [(lng + 180) / 360, 0.5 - Math.log(Math.tan(Math.PI / 4 + phi / 2)) / (2 * Math.PI)];
  }
  function lngLatOf(wx, wy){
    var merc = (0.5 - wy) * 2 * Math.PI;
    return [(2 * Math.atan(Math.exp(merc)) - Math.PI / 2) * 180 / Math.PI, wx * 360 - 180];
  }
  /* Recover the map transform (px = S * world + t) from the anchor
     markers, exactly like gmap.js captureMapView. Returns null
     until the control has rendered the markers. */
  function transform(){
    var el = document.getElementById("allMapEl");
    var wrap = document.querySelector(".amap-mapwrap");
    if(!el || !wrap) return null;
    var markers = el.querySelectorAll(".maplibregl-marker");
    if(markers.length < ANCHORS.length) return null;
    var wr = wrap.getBoundingClientRect();
    if(wr.width < 50 || wr.height < 50) return null;
    var pts = [];
    for(var i = 0; i < ANCHORS.length; i++){
      var mr = markers[i].getBoundingClientRect();
      if(!mr.width && !mr.height) return null;
      var w = worldOf(ANCHORS[i].lat, ANCHORS[i].lng);
      pts.push({ wx: w[0], wy: w[1], px: mr.left + mr.width / 2 - wr.left, py: mr.bottom - wr.top });
    }
    var mx = 0, my = 0, mpx = 0, mpy = 0;
    pts.forEach(function(p){ mx += p.wx; my += p.wy; mpx += p.px; mpy += p.py; });
    mx /= pts.length; my /= pts.length; mpx /= pts.length; mpy /= pts.length;
    var num = 0, den = 0;
    pts.forEach(function(p){
      num += (p.wx - mx) * (p.px - mpx) + (p.wy - my) * (p.py - mpy);
      den += (p.wx - mx) * (p.wx - mx) + (p.wy - my) * (p.wy - my);
    });
    if(!(den > 0) || !(num > 0)) return null;
    var S = num / den;
    var tr = { S: S, tx: mpx - S * mx, ty: mpy - S * my, w: wr.width, h: wr.height,
             zoom: Math.log(S / 256) / Math.LN2 };
    /* While the map (re)mounts the anchor markers can sit at
       placeholder positions, giving a nonsense transform; using
       it made the bus estimate target an empty/wrong viewport
       (count flickering to 0) and the highlight jump. Reject
       anything outside a sane zoom / Japan-centred view. */
    if(!(tr.zoom >= 5 && tr.zoom <= 19)) return null;
    var c = lngLatOf((tr.w / 2 - tr.tx) / tr.S, (tr.h / 2 - tr.ty) / tr.S);
    if(!(c[0] > 24 && c[0] < 47 && c[1] > 122 && c[1] < 154)) return null;
    return tr;
  }
  function viewOf(tr){
    var c = lngLatOf((tr.w / 2 - tr.tx) / tr.S, (tr.h / 2 - tr.ty) / tr.S);
    return { lat: c[0], lng: c[1], zoom: tr.zoom };
  }
  function bboxOf(tr, padFrac){
    var pw = tr.w * (padFrac || 0), ph = tr.h * (padFrac || 0);
    var nw = lngLatOf((-pw - tr.tx) / tr.S, (-ph - tr.ty) / tr.S);
    var se = lngLatOf((tr.w + pw - tr.tx) / tr.S, (tr.h + ph - tr.ty) / tr.S);
    return [nw[1], se[0], se[1], nw[0]]; /* minLng,minLat,maxLng,maxLat */
  }
  function project(tr, lng, lat){
    var w = worldOf(lat, lng);
    return [tr.S * w[0] + tr.tx, tr.S * w[1] + tr.ty];
  }

  /* ---- rendering ---- */
  function renderChips(){
    var box = document.getElementById("amapOps");
    if(!box) return;
    box.innerHTML = ops.map(function(o){
      var on = !!opEnabled[o.name];
      return '<button type="button" class="amap-op-chip' + (on ? " on" : "") +
        '" data-amapop="' + esc(o.name) + '" aria-pressed="' + (on ? "true" : "false") + '">' +
        '<span class="amap-op-dot" style="background:' + o.color + '"></span>' +
        esc(o.name) + '<span class="amap-op-count">' + o.count + "</span></button>";
    }).join("");
    var opsToggle = document.getElementById("amapOpsToggleBtn");
    if(opsToggle){
      var onCount = ops.filter(function(o){ return opEnabled[o.name]; }).length;
      var panelEl = document.getElementById("amapOpsPanel");
      var open = panelEl && panelEl.style.display !== "none";
      opsToggle.textContent = "事業者ごとに表示・非表示（" + onCount + "/" + ops.length + "事業者）" + (open ? " ▲" : " ▼");
      opsToggle.setAttribute("aria-expanded", open ? "true" : "false");
    }
    var busBtn = document.getElementById("amapBusBtn");
    if(busBtn){
      busBtn.classList.toggle("on", state.showBuses);
      busBtn.setAttribute("aria-pressed", state.showBuses ? "true" : "false");
      busBtn.textContent = "走っているバス：" + (state.showBuses ? "表示中" : "非表示");
    }
  }
  function renderStatus(){
    var el = document.getElementById("amapStatus");
    if(!el) return;
    var visPats = 0, visOps = 0;
    pats.forEach(function(p){ if(patVisible(p)) visPats++; });
    ops.forEach(function(o){ if(opEnabled[o.name]) visOps++; });
    var t = visOps + "事業者・" + visPats.toLocaleString("ja-JP") + "系統";
    /* No 「バスの位置を取得中」 indicator (user request
       2026-12-15): while positions refresh in the background
       the previous count/time simply stays, so the status
       line does not flicker on every update. */
    if(state.showBuses){
      if(state.busAt){
        var d = new Date(state.busAt);
        /* No trailing realtime-only note after the time (user
           request 2026-12-15): just the count and the time. */
        t += " ・ バス " + state.buses.length.toLocaleString("ja-JP") + "台（" +
          d.getHours() + ":" + ("0" + d.getMinutes()).slice(-2) + " 時点）";
      }
    }
    el.textContent = t;
  }
  /* Thinner than a single-route map: with ~1,800 patterns on one
     map, width is what turns shared corridors into solid blobs.
     The white casing fades in from z9 so overlapping/crossing
     lines of different operators stay separable at street zoom
     without washing out the network view. */
  var LINE_W = ["interpolate", ["linear"], ["zoom"], 8, 0.7, 10, 1.1, 12, 1.7, 14, 2.6, 16, 3.6];
  var CASE_W = ["interpolate", ["linear"], ["zoom"], 8, 1.7, 10, 2.7, 12, 3.9, 14, 5.2, 16, 6.6];
  function lineOverlays(){
    /* ONE GeoJSON source for every operator, coloured per feature
       (bug fix 2026-12-18, user report: 「全路線マップ路線が表示
       されない」). This used to hand the map control one source +
       two layers per operator (22 sources / 44 layers), each tiled
       by its own worker job; on a phone that fan-out could leave
       every line source unloaded while the base map showed fine,
       so the map appeared with no routes on it at all. A single
       source (1,835 features, ~31k vertices after simplification)
       tiles in one job. Features are ordered biggest operator
       first so minority operators' lines paint on top, as before. */
    var byPrim = {};
    pats.forEach(function(p){
      if(!p.feature || !patVisible(p)) return;
      (byPrim[p.prim] || (byPrim[p.prim] = [])).push(p.feature);
    });
    var prims = Object.keys(byPrim).sort(function(a, b){
      return byPrim[b].length - byPrim[a].length;
    });
    var features = [];
    prims.forEach(function(prim){
      byPrim[prim].forEach(function(f){ features.push(f); });
    });
    if(!features.length) return [];
    return [{
      id: "amap-lines",
      data: { type: "FeatureCollection", features: features },
      layers: [
        {
          id: "amap-lines-case", type: "line", source: "amap-lines", minzoom: 10,
          layout: { "line-cap": "round", "line-join": "round" },
          paint: {
            "line-color": "#ffffff",
            "line-width": CASE_W,
            "line-opacity": ["interpolate", ["linear"], ["zoom"], 9, 0, 11, 0.45, 13, 0.6, 15, 0.7]
          }
        },
        {
          id: "amap-lines-line", type: "line", source: "amap-lines",
          layout: { "line-cap": "round", "line-join": "round" },
          paint: {
            "line-color": ["get", "color"],
            "line-width": LINE_W,
            "line-opacity": ["interpolate", ["linear"], ["zoom"], 8, 0.72, 11, 0.88, 14, 0.95]
          }
        }
      ]
    }];
  }
  /* Static route drawing for when the map control itself cannot
     start (no Web Worker / WebGL): the routes still show, as one
     SVG path per operator colour fitted to the visible patterns'
     bounds, instead of an empty box (2026-12-18). */
  function drawFallbackRoutes(){
    var svg = document.getElementById("amapFallbackSvg");
    if(!svg) return;
    /* Fit to the Tokyo/Kanagawa network area and ignore outlier
       coordinates: GTFS-registered patterns can carry a stop with
       missing coordinates, and one such point used to stretch the
       bounds across the whole map, crushing every line into an
       invisible speck (seen in audit 2026-12-18). */
    var CLAMP = [138.7, 34.9, 140.35, 36.25];
    var bb = [CLAMP[2], CLAMP[3], CLAMP[0], CLAMP[1]], byColor = {}, any = false;
    pats.forEach(function(p){
      if(!p.feature || !patVisible(p)) return;
      any = true;
      var b0 = Math.max(p.bbox[0], CLAMP[0]), b1 = Math.max(p.bbox[1], CLAMP[1]);
      var b2 = Math.min(p.bbox[2], CLAMP[2]), b3 = Math.min(p.bbox[3], CLAMP[3]);
      if(b0 <= b2 && b1 <= b3){
        if(b0 < bb[0]) bb[0] = b0;
        if(b1 < bb[1]) bb[1] = b1;
        if(b2 > bb[2]) bb[2] = b2;
        if(b3 > bb[3]) bb[3] = b3;
      }
      var c = opColor(p.prim);
      (byColor[c] || (byColor[c] = [])).push(p);
    });
    if(!any){ svg.innerHTML = ""; return; }
    if(bb[0] > bb[2] || bb[1] > bb[3]) bb = CLAMP.slice();
    var W = 800, H = 560, pad = 24;
    var kx = Math.cos((bb[1] + bb[3]) / 2 * Math.PI / 180);
    var spanX = Math.max((bb[2] - bb[0]) * kx, 0.001), spanY = Math.max(bb[3] - bb[1], 0.001);
    var scale = Math.min((W - pad * 2) / spanX, (H - pad * 2) / spanY);
    var ox = (W - spanX * scale) / 2, oy = (H - spanY * scale) / 2;
    function pt(p){
      return (ox + (p[0] - bb[0]) * kx * scale).toFixed(1) + "," +
             (oy + (bb[3] - p[1]) * scale).toFixed(1);
    }
    var parts = [];
    Object.keys(byColor).forEach(function(c){
      var d = "";
      byColor[c].forEach(function(p){
        p.feature.geometry.coordinates.forEach(function(run){
          var seg = [];
          run.forEach(function(q){
            if(q[0] >= CLAMP[0] && q[0] <= CLAMP[2] &&
               q[1] >= CLAMP[1] && q[1] <= CLAMP[3]) seg.push(q);
            else {
              if(seg.length >= 2) d += "M" + seg.map(pt).join("L");
              seg = [];
            }
          });
          if(seg.length >= 2) d += "M" + seg.map(pt).join("L");
        });
      });
      if(d) parts.push('<path d="' + d + '" fill="none" stroke="' + c +
        '" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" opacity="0.9"/>');
    });
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.innerHTML = parts.join("");
  }
  function mount(){
    var wrap = document.querySelector(".amap-mapwrap");
    var old = document.getElementById("allMapEl");
    var fb = document.getElementById("amapFallback");
    if(!wrap || !old) return;
    var tr = transform();
    if(tr) state.view = viewOf(tr);
    /* Release the previous map before mounting a new one: every
       open / operator toggle used to leak a MapLibre WebGL
       context, and after a handful of mounts in one session the
       browser refuses new contexts, leaving the map (and its
       routes) blank (bug fix 2026-12-18). */
    if(state.map && state.map.destroy){
      try { state.map.destroy(); } catch(e){}
    }
    var el = document.createElement("div");
    el.id = "allMapEl"; el.className = "amap-map";
    wrap.replaceChild(el, old);
    state.map = null; state.mounted = false;
    if(fb) fb.style.display = "none";
    var onUnavailable = function(){
      state.map = null; state.mounted = false;
      el.style.display = "none";
      if(fb) fb.style.display = "";
      drawFallbackRoutes();
    };
    if(!window.MapHelpers || !window.HatchMaps){ onUnavailable(); return; }
    var overlays = lineOverlays();
    var view = state.view || { lat: 35.6039, lng: 139.5063, zoom: 11 };
    var opts = {
      places: ANCHORS.map(function(a){ return { label: "", lat: a.lat, lng: a.lng, isAnchor: true }; }),
      center: { lat: view.lat, lng: view.lng },
      zoom: view.zoom,
      baseStyle: "light",
      locale: "ja",
      marker: function(){ return '<div class="amap-anchor" aria-hidden="true"></div>'; },
      tooltip: function(feature){
        return feature && feature.properties ? String(feature.properties.label || "") : "";
      },
      overlays: overlays
    };
    try {
      state.map = MapHelpers.mountMap(el, opts, onUnavailable);
      state.mounted = !!state.map;
    } catch(e){ onUnavailable(); }
    busDrawKey = "";
    drawBuses();
    renderStatus();
  }

  /* ---- bus estimation (viewport patterns only, time-sliced) ---- */
  function geomFor(pat){
    if(pat.geom) return pat.geom;
    var shape = pat.shape, stops = pat.r[5];
    var stopVert = [], vFrom = 0;
    stops.forEach(function(s){
      var bI = vFrom, bD = Infinity;
      for(var vi = vFrom; vi < shape.length; vi++){
        var dx = shape[vi][0] - s[2], dy = shape[vi][1] - s[1], dd = dx * dx + dy * dy;
        if(dd < bD){ bD = dd; bI = vi; }
      }
      stopVert.push(bI); vFrom = bI;
    });
    pat.geom = function(gpos){
      var i0 = Math.floor(gpos), f = gpos - i0;
      if(i0 < 0){ i0 = 0; f = 0; }
      if(i0 >= stops.length - 1){ var ls = stops[stops.length - 1]; return [ls[1], ls[2]]; }
      if(f <= 0) return [stops[i0][1], stops[i0][2]];
      var va = stopVert[i0], vb = stopVert[i0 + 1];
      if(vb <= va) return [shape[va][1], shape[va][0]];
      var total = 0, cum = [0], i;
      for(i = va + 1; i <= vb; i++){
        var dx = shape[i][0] - shape[i - 1][0], dy = shape[i][1] - shape[i - 1][1];
        total += Math.sqrt(dx * dx + dy * dy); cum.push(total);
      }
      if(total <= 0) return [shape[va][1], shape[va][0]];
      var target = total * f;
      for(i = 1; i < cum.length; i++){
        if(cum[i] >= target){
          var lf = (target - cum[i - 1]) / ((cum[i] - cum[i - 1]) || 1);
          var pa = shape[va + i - 1], pb = shape[va + i];
          return [pa[1] + (pb[1] - pa[1]) * lf, pa[0] + (pb[0] - pa[0]) * lf];
        }
      }
      var lastP = shape[vb];
      return [lastP[1], lastP[0]];
    };
    return pat.geom;
  }
  function estimateBuses(){
    if(!state.showBuses || !window.__gmapEstimateBuses) return;
    var gen = ++state.estGen;
    var tries = 0;
    (function waitTr(){
      if(gen !== state.estGen || !state.showBuses) return;
      var tr = transform();
      if(!tr){
        if(++tries < 40){ setTimeout(waitTr, 250); }
        return;
      }
      state.lastEstCenter = viewOf(tr);
      var bb = bboxOf(tr, 0.25);
      var targets = pats.filter(function(p){
        return p.r[1] && patVisible(p) &&
          p.bbox[0] <= bb[2] && p.bbox[2] >= bb[0] && p.bbox[1] <= bb[3] && p.bbox[3] >= bb[1];
      });
      state.estimating = true;
      renderStatus();
      var found = [], seenBus = {}, i = 0;
      (function slice(){
        if(gen !== state.estGen) return;
        var t0 = Date.now();
        while(i < targets.length && Date.now() - t0 < 8){
          var pat = targets[i++];
          var est = null;
          try { est = window.__gmapEstimateBuses(pat.r, { bulk: true }); } catch(e){ est = null; }
          if(!est || !est.buses || !est.buses.length) continue;
          var geom = geomFor(pat);
          est.buses.forEach(function(b){
            var key = pat.prim + "|" + (b.key || (b.route + "|" + b.origin + "|" + b.dest));
            if(seenBus[key]) return;
            seenBus[key] = 1;
            var ll = geom(b.gpos);
            found.push({
              lat: ll[0], lng: ll[1], color: opColor(pat.prim),
              label: (b.route ? b.route + " " : "") + (b.dest || "") + "ゆき（" + opLabel(pat.r) + "）",
              route: b.route || pat.r[1] || "", dest: b.dest || "",
              op: opLabel(pat.r), patId: pat.r[0],
              nextName: b.nextName || "", nextTime: b.nextTime || "",
              termName: b.termName || "", termTime: b.termTime || "",
              realtime: !!b.rt
            });
          });
        }
        if(i < targets.length){
          setTimeout(slice, 0); return;
        }
        state.estimating = false;
        state.buses = found.slice(0, 3000);
        state.busVersion++;
        state.busAt = Date.now();
        /* Realtime-only operators (user requests 2026-12-14):
           their buses come from the bridge only when a realtime
           position exists — no timetable-estimate dots. That
           policy is not spelled out in the status line anymore
           (user request 2026-12-15). */
        /* Draw in place via the SVG overlay. This used to remount
           the whole map (tiles + ~70k line vertices) after every
           estimate: whiteout on a slight pan, jank, and the bus
           count flickering through 0 while the new map settled. */
        drawBuses();
        renderStatus();
      })();
    })();
  }

  /* ---- tap identification ---- */
  function segDistPx(tr, px, py, a, b){
    var pa = project(tr, a[0], a[1]), pb = project(tr, b[0], b[1]);
    var dx = pb[0] - pa[0], dy = pb[1] - pa[1];
    var len2 = dx * dx + dy * dy;
    var t = len2 > 0 ? ((px - pa[0]) * dx + (py - pa[1]) * dy) / len2 : 0;
    t = Math.max(0, Math.min(1, t));
    var qx = pa[0] + dx * t, qy = pa[1] + dy * t;
    return Math.sqrt((px - qx) * (px - qx) + (py - qy) * (py - qy));
  }
  function nearestPats(tr, px, py, maxPx){
    var c = lngLatOf((px - tr.tx) / tr.S, (py - tr.ty) / tr.S);
    var dLng = maxPx * 360 / tr.S, dLat = dLng * 1.4;
    var cx0 = Math.floor((c[1] - dLng) / CELL), cx1 = Math.floor((c[1] + dLng) / CELL);
    var cy0 = Math.floor((c[0] - dLat) / CELL), cy1 = Math.floor((c[0] + dLat) / CELL);
    var best = {}; /* patIdx -> dist */
    for(var cx = cx0; cx <= cx1; cx++) for(var cy = cy0; cy <= cy1; cy++){
      var cell = grid[cx + "," + cy];
      if(!cell) continue;
      for(var k = 0; k + 1 < cell.length; k += 2){
        var pat = pats[cell[k]];
        if(!patVisible(pat)) continue;
        var d = segDistPx(tr, px, py, pat.shape[cell[k + 1]], pat.shape[cell[k + 1] + 1]);
        if(d <= maxPx && (best[pat.idx] == null || d < best[pat.idx])) best[pat.idx] = d;
      }
    }
    return Object.keys(best).map(function(k){
      return { pat: pats[+k], d: best[k] };
    }).sort(function(a, b){ return a.d - b.d; });
  }
  function showPanel(html){
    var panel = document.getElementById("amapPanel");
    if(!panel) return;
    if(!html){ panel.style.display = "none"; panel.innerHTML = ""; return; }
    panel.innerHTML = html;
    panel.style.display = "";
  }
  var hlLastKey = "";
  function clearSel(){
    state.selPat = null;
    hlLastKey = "";
    var svg = document.getElementById("amapHl");
    if(svg) svg.style.display = "none";
  }
  function selectPat(pat){
    state.selPat = pat;
    hlLastKey = "";
    drawHl();
    startHlLoop();
  }
  /* rAF glue: while a route is selected and the map is open,
     re-project the highlight every frame so it rides pan/zoom
     (including the inertia glide after a flick) exactly like the
     map's own layers. The key check makes static frames free.
     The loop stops itself when the selection clears or the view
     closes; selectPat/amapOpen restart it. */
  var hlRaf = null;
  function hlLoop(){
    hlRaf = null;
    if(!document.documentElement.classList.contains("amap-on")) return;
    drawBuses();
    if(state.selPat) drawHl();
    hlRaf = requestAnimationFrame(hlLoop);
  }
  function startHlLoop(){
    if(hlRaf == null) hlRaf = requestAnimationFrame(hlLoop);
  }
  /* Estimated buses as an SVG overlay glued via the anchors (same
     trick as the highlight), redrawn only when the bus set or the
     transform actually changed. */
  var busDrawKey = "";
  function drawBuses(){
    var svg = document.getElementById("amapBuses");
    if(!svg) return;
    if(!state.showBuses || !state.buses.length){
      if(busDrawKey !== "empty"){ busDrawKey = "empty"; svg.style.display = "none"; svg.innerHTML = ""; }
      return;
    }
    var tr = transform();
    if(!tr) return; /* keep last frame while the map settles */
    var key = state.busVersion + "|" + tr.S.toFixed(1) + "|" + tr.tx.toFixed(1) + "|" + tr.ty.toFixed(1) + "|" + tr.w + "x" + tr.h;
    if(key === busDrawKey) return;
    busDrawKey = key;
    var r = tr.zoom < 10 ? 3 : (tr.zoom < 13 ? 4.5 : 7);
    var parts = [];
    for(var i = 0; i < state.buses.length; i++){
      var b = state.buses[i];
      var q = project(tr, b.lng, b.lat);
      if(q[0] < -20 || q[1] < -20 || q[0] > tr.w + 20 || q[1] > tr.h + 20) continue;
      parts.push('<circle cx="' + q[0].toFixed(1) + '" cy="' + q[1].toFixed(1) + '" r="' + r +
        '" fill="' + b.color + '" stroke="#ffffff" stroke-width="2.2" opacity="0.95"/>');
    }
    svg.setAttribute("viewBox", "0 0 " + tr.w + " " + tr.h);
    svg.innerHTML = parts.join("");
    svg.style.display = "";
  }
  function drawHl(){
    var pat = state.selPat;
    var svg = document.getElementById("amapHl");
    if(!pat || !svg) return;
    var tr = transform();
    if(!tr){
      /* Map is (re)mounting and the anchors are not placed yet:
         hide rather than leave the line stranded at the old
         position; the rAF loop re-shows it once glued again. */
      svg.style.display = "none";
      hlLastKey = "";
      return;
    }
    var key = pat.idx + "|" + tr.S.toFixed(1) + "|" + tr.tx.toFixed(1) + "|" + tr.ty.toFixed(1) + "|" + tr.w + "x" + tr.h;
    if(key === hlLastKey) return;
    hlLastKey = key;
    svg.style.display = "";
    svg.setAttribute("viewBox", "0 0 " + tr.w + " " + tr.h);
    var pts = pat.shape.map(function(p){
      var q = project(tr, p[0], p[1]);
      return q[0].toFixed(1) + "," + q[1].toFixed(1);
    }).join(" ");
    var casing = document.getElementById("amapHlCase");
    var line = document.getElementById("amapHlLine");
    if(casing) casing.setAttribute("points", pts);
    if(line){ line.setAttribute("points", pts); line.setAttribute("stroke", opColor(pat.prim)); }
  }
  function onTap(px, py){
    var tr = transform();
    if(!tr) return;
    /* Buses first: a tap on a bus dot names that bus. */
    if(state.showBuses && state.buses.length){
      var bestBus = null, bestD = 22;
      state.buses.forEach(function(b){
        var q = project(tr, b.lng, b.lat);
        var d = Math.sqrt((px - q[0]) * (px - q[0]) + (py - q[1]) * (py - q[1]));
        if(d < bestD){ bestD = d; bestBus = b; }
      });
      if(bestBus){
        var pat = null;
        for(var i = 0; i < pats.length; i++) if(pats[i].r[0] === bestBus.patId){ pat = pats[i]; break; }
        if(pat) selectPat(pat);
        showPanel(
          '<div class="amap-panel-title"><span class="amap-op-dot" style="background:' + bestBus.color + '"></span>' +
          esc(bestBus.route) + "　" + esc(bestBus.dest) + "ゆき</div>" +
          '<div class="amap-panel-meta">' + esc(bestBus.op) +
          (bestBus.realtime ? " ・ リアルタイム位置" : " ・ 時刻表からの推定位置") +
          (bestBus.nextName ? "<br>次は " + esc(bestBus.nextName) + (bestBus.nextTime ? "（" + esc(bestBus.nextTime) + "）" : "") : "") +
          (bestBus.termName ? "<br>終点 " + esc(bestBus.termName) + (bestBus.termTime ? "（" + esc(bestBus.termTime) + "）" : "") : "") +
          "</div>" +
          (pat ? '<button type="button" class="amap-jump-btn" data-amapjump="' + esc(pat.r[0]) + '">この系統のマップ型路線図を見る</button>' : "")
        );
        return;
      }
    }
    var hits = nearestPats(tr, px, py, 30);
    if(!hits.length){ clearSel(); showPanel(""); return; }
    /* One row per route+operator (variants of the same line
       collapse to the nearest), nearest first. */
    var seenRow = {}, rows = [];
    hits.forEach(function(h){
      var k = h.pat.prim + "|" + label(h.pat.r);
      if(seenRow[k]) return;
      seenRow[k] = 1;
      rows.push(h);
    });
    rows = rows.slice(0, 8);
    selectPat(rows[0].pat);
    showPanel(
      '<div class="amap-panel-title">この付近の路線</div>' +
      rows.map(function(h, i){
        return '<div class="amap-hit-row' + (i === 0 ? " sel" : "") + '" data-amaphit="' + h.pat.idx + '">' +
          '<span class="amap-op-dot" style="background:' + opColor(h.pat.prim) + '"></span>' +
          '<span class="amap-hit-main"><span class="amap-hit-name">' + esc(label(h.pat.r)) + "</span>" +
          '<span class="amap-hit-op">' + esc(opLabel(h.pat.r)) + " ・ 停留所 " + h.pat.r[5].length + "か所</span></span>" +
          '<button type="button" class="amap-jump-btn small" data-amapjump="' + esc(h.pat.r[0]) + '">路線図</button></div>';
      }).join("")
    );
  }

  /* ---- open / close / restore ---- */
  function amapOpen(){
    prepare();
    var de = document.documentElement;
    de.classList.remove("rmap-on"); de.classList.remove("pmap-on"); de.classList.remove("gmap-on");
    de.classList.add("amap-on");
    renderChips();
    mount();
    estimateBuses();
    startTicker();
    startHlLoop(); /* selection survives close/reopen */
    window.scrollTo(0, 0);
  }
  window.__amapOpenReal = window.__amapOpen = amapOpen;
  window.__amapRestoreReal = window.__amapRestore = function(){ amapOpen(); };
  /* 1-second ticker while open: re-estimates buses after the
     view settles somewhere new, and refreshes them every 30 s.
     (Highlight glue is the rAF loop above, not this ticker.) */
  var ticker = null;
  function startTicker(){
    if(ticker) return;
    ticker = setInterval(function(){
      if(!document.documentElement.classList.contains("amap-on")){
        clearInterval(ticker); ticker = null; return;
      }
      if(!state.showBuses || state.estimating) return;
      state.tick++;
      var tr = transform();
      if(tr){
        var v = viewOf(tr);
        var nowMs = Date.now();
        if(!state.seenCenter ||
           Math.abs(v.lat - state.seenCenter.lat) + Math.abs(v.lng - state.seenCenter.lng) > 0.00005){
          /* Still moving (or first sight): remember and wait for
             the view to settle before re-estimating, so a pan
             never triggers work mid-gesture. */
          state.seenCenter = v; state.seenAt = nowMs;
        } else if(nowMs - state.seenAt >= 1200 && state.lastEstCenter){
          var span = Math.abs(bboxOf(tr, 0)[2] - bboxOf(tr, 0)[0]);
          var moved = Math.abs(v.lat - state.lastEstCenter.lat) + Math.abs(v.lng - state.lastEstCenter.lng);
          if(moved > span * 0.25){
            state.lastEstCenter = v; state.tick = 0;
            estimateBuses();
            return;
          }
        } else if(!state.lastEstCenter){
          state.lastEstCenter = v;
        }
      }
      if(state.tick >= 30){ state.tick = 0; estimateBuses(); }
    }, 1000);
  }

  /* Realtime fetch landed: refresh the bus pins instead of
     waiting for the 30 s tick. Debounced to one re-estimate
     per 4 s: Odakyu approach answers now trickle in stop by
     stop (bulk queue), and re-scanning every visible pattern
     on each arrival would keep the map permanently busy. */
  var rtUpdateTimer = null, rtUpdateLastAt = 0;
  window.addEventListener("rt-update", function(){
    if(!document.documentElement.classList.contains("amap-on") || !state.showBuses) return;
    var wait = 4000 - (Date.now() - rtUpdateLastAt);
    if(wait <= 0 && !state.estimating){
      rtUpdateLastAt = Date.now();
      estimateBuses();
      return;
    }
    if(rtUpdateTimer) return;
    rtUpdateTimer = setTimeout(function(){
      rtUpdateTimer = null;
      if(document.documentElement.classList.contains("amap-on") && state.showBuses && !state.estimating){
        rtUpdateLastAt = Date.now();
        estimateBuses();
      }
    }, Math.max(250, wait));
  });

  /* ---- wiring ---- */
  var openBtn = document.getElementById("amapOpenBtn");
  if(openBtn) openBtn.addEventListener("click", amapOpen);
  var opsBox = document.getElementById("amapOps");
  if(opsBox) opsBox.addEventListener("click", function(e){
    var b = e.target && e.target.closest ? e.target.closest("[data-amapop]") : null;
    if(!b) return;
    var name = b.getAttribute("data-amapop");
    opEnabled[name] = !opEnabled[name];
    renderChips();
    mount();
    estimateBuses();
  });
  var opsToggleBtn = document.getElementById("amapOpsToggleBtn");
  if(opsToggleBtn) opsToggleBtn.addEventListener("click", function(){
    var panelEl = document.getElementById("amapOpsPanel");
    if(!panelEl) return;
    panelEl.style.display = panelEl.style.display === "none" ? "" : "none";
    renderChips();
  });
  var allBtn = document.getElementById("amapAllBtn");
  if(allBtn) allBtn.addEventListener("click", function(){
    ops.forEach(function(o){ opEnabled[o.name] = true; });
    renderChips(); mount(); estimateBuses();
  });
  var noneBtn = document.getElementById("amapNoneBtn");
  if(noneBtn) noneBtn.addEventListener("click", function(){
    ops.forEach(function(o){ opEnabled[o.name] = false; });
    renderChips(); mount();
    state.buses = []; state.busVersion++; state.busAt = 0; drawBuses(); renderStatus();
  });
  var busBtn = document.getElementById("amapBusBtn");
  if(busBtn) busBtn.addEventListener("click", function(){
    state.showBuses = !state.showBuses;
    renderChips();
    if(state.showBuses){ estimateBuses(); }
    else {
      state.estGen++; state.estimating = false;
      state.buses = []; state.busVersion++; state.busAt = 0;
      drawBuses();
    }
    renderStatus();
  });
  var panel = document.getElementById("amapPanel");
  if(panel) panel.addEventListener("click", function(e){
    var jump = e.target && e.target.closest ? e.target.closest("[data-amapjump]") : null;
    if(jump){
      var id = jump.getAttribute("data-amapjump");
      document.documentElement.classList.remove("amap-on");
      if(window.__gmapOpenRouteId) window.__gmapOpenRouteId(id);
      return;
    }
    var row = e.target && e.target.closest ? e.target.closest("[data-amaphit]") : null;
    if(row){
      var pat = pats[+row.getAttribute("data-amaphit")];
      if(pat){
        selectPat(pat);
        var rows = panel.querySelectorAll(".amap-hit-row");
        rows.forEach(function(r2){ r2.classList.toggle("sel", r2 === row); });
      }
    }
  });
  /* Tap (not drag) detection on the map wrap. */
  var wrap = document.querySelector(".amap-mapwrap");
  if(wrap){
    var downAt = 0, downX = 0, downY = 0;
    wrap.addEventListener("pointerdown", function(e){
      downAt = Date.now(); downX = e.clientX; downY = e.clientY;
    }, { passive: true });
    wrap.addEventListener("pointerup", function(e){
      if(Date.now() - downAt > 600) return;
      if(Math.abs(e.clientX - downX) > 10 || Math.abs(e.clientY - downY) > 10) return;
      if(e.target && e.target.closest && e.target.closest(".maplibregl-ctrl")) return;
      var wr = wrap.getBoundingClientRect();
      onTap(e.clientX - wr.left, e.clientY - wr.top);
    }, { passive: true });
  }
})();
