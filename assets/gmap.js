/* ===== Map route diagram （マップ型路線図） =====
   Geographic route map for every operator the app carries
   (extended from Odakyu / Toei only, 2026-12-10). Odakyu and
   Toei patterns come from the ODPT GTFS feeds baked in at build
   time (assets/odakyu-gtfs-routes.js / assets/toei-gtfs-routes.js —
   routes.txt / trips.txt / stop_times.txt / stops.txt); every
   other operator's patterns are generated from the app's own
   collected route catalogue (assets/catalog-patterns.js — stop
   order from the collected sequences, coordinates from the GTFS
   / pole measured points where they exist and timetable-weighted
   interpolation between them where they do not). Each GTFS row
   is one route pattern (route_id + direction) with its
   representative stop pattern (parent-station stops in service
   order, with coordinates); Toei rows carry the operator name in
   r[6], Odakyu rows leave it empty, catalogue rows always carry
   it. The line on the map follows the roads for every pattern
   (all-route pass 2026-12-10: every pattern of every operator
   has build-time shape data and every stop sits within 80 m of
   its line, verified pattern by pattern)
   (assets/route-shapes.js + assets/catalog-shapes.js —
   window.ROUTE_SHAPES / window.CATALOG_SHAPES, keyed by the
   same row id: OSRM-computed road geometry through the stops
   for every operator, with wrong-carriageway detour
   segments replaced by the clean geometry of the same stop pair
   — for Toei borrowed from the official GTFS shapes where they
   are clean — or a straight hop). A pattern synthesised
   at run time by the vertical diagram for a direction no feed
   covers keeps the stop-to-stop straight line. Numbered pins mark
   the stops, with the same stop order as a list underneath (the
   list is also the fallback when the map control cannot run; for
   新17 a stored static map image of the line is shown as well).
   Open/close mirrors the pole map: html.gmap-on shows #gmapView;
   the universal back watcher restores the view via
   window.__gmapSig / window.__gmapRestore. The route map search
   （路線図） jumps here via window.__gmapOpenRouteId — that is the
   ONLY entrance (user request 2026-12-08): the pick-a-stop
   screen's own entrance bar was removed, and the in-view route
   list below survives only as a back-restore landing.
   Bus positions cover BOTH directions (user request 2026-12-08):
   the opened pattern's buses are yellow, the paired opposite-
   direction pattern's buses are blue, and the panel under the
   map toggles 両方向 / each direction. Destination-variant
   workings (e.g. Shin17 for 盛源寺) are included via the main
   script's estimator, which accepts short-turn sequences. */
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
     diagrams (this map route diagram and the all-routes map in
     assets/allmap.js, same test); the vertical route diagram,
     timetables and search keep them, and index.html's
     rmapGmapMatch withholds the 「この系統を地図で見る」 button
     for them so no entrance leads to a deleted pattern. */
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
  function opName(r){ return r[6] || "小田急バス"; }
  /* Ta83 is jointly operated (Tokyu Bus / Kawasaki City Bus,
     alternating trips): say 共同運行 wherever the pair is shown. */
  function opDisp(r){
    var op = opName(r);
    return (r[1] === "た83" && op.indexOf("・") >= 0) ? op + " 共同運行" : op;
  }
  /* 蔵敷 operator split (user requests 2026-12-13): pattern rows spell
     the stop 蔵敷 / 蔵敷（宮前区） / 蔵敷［浄水場通り］; the list and
     detail show 蔵敷（市バス） / 蔵敷（小田急バス） (Tokyu's 鷺31
     joint trips included — Odakyu and Tokyu are not split) /
     蔵敷［浄水場通り］（市バス）, the last also for the city-bus
     鷺32, which calls at that pole. The 鷺31 joint rows in the
     Odakyu feed name their operator in the section text （川崎）/（東急）. */
  function dispStopName(r, nm){
    if(nm === "蔵敷［浄水場通り］" || nm === "蔵敷［浄水場通り］（神奈川県）")
      return "蔵敷［浄水場通り］（市バス）";
    if(nm !== "蔵敷" && nm !== "蔵敷（宮前区）") return nm;
    var op = opName(r), sec = String(r[2] || "");
    if(r[1] === "鷺32" && op.indexOf("川崎市バス") >= 0)
      return "蔵敷［浄水場通り］（市バス）";
    if(sec.indexOf("（川崎）") >= 0) return "蔵敷（市バス）";
    if(sec.indexOf("（東急）") >= 0) return "蔵敷（小田急バス）";
    if(op.indexOf("川崎市バス") >= 0) return "蔵敷（市バス）";
    if(op.indexOf("東急") >= 0) return "蔵敷（小田急バス）";
    if(op.indexOf("都営") >= 0 || op.indexOf("西武") >= 0) return "蔵敷（東大和市）";
    return "蔵敷（小田急バス）";
  }
  /* Line colour per operator (extended 2026-12-10, when the map
     grew beyond Odakyu / Toei): the app's own rail colours, the
     same hues the vertical route diagram uses. */
  /* Hachiko Bus routes keep their vehicle colours on the map
     (夕やけこやけ red / 神宮の杜 blue / 春の小川・丘を越えて
     orange), not the operator colour. */
  var HACHI_COLORS = { "ハチ公・夕やけこやけ": "#e60012", "ハチ公・神宮の杜": "#0068b7", "ハチ公・春の小川": "#e8760c", "ハチ公・丘を越えて": "#e8760c" };
  var HACHI_CLS = { "ハチ公・夕やけこやけ": "rHACHIYU", "ハチ公・神宮の杜": "rHACHIJG", "ハチ公・春の小川": "rHACHIHARU", "ハチ公・丘を越えて": "rHACHIOKA" };
  function lineColor(r){
    if(HACHI_COLORS[r[1]]) return HACHI_COLORS[r[1]];
    if(r[1] === "あかいくつ") return "#c8102e"; /* red retro vehicle */
    var op = opName(r);
    if(op.indexOf("都営") >= 0) return "#5da423";
    if(op.indexOf("川崎市バス") >= 0) return "#3aa7e8";
    if(op.indexOf("東急") >= 0) return "#ff5c9e";
    if(op.indexOf("国際興業") >= 0) return "#2dd4bf";
    if(op.indexOf("相鉄") >= 0) return "#1b6ac9";
    if(op.indexOf("横浜市営") >= 0) return "#f9a825"; /* yellow: blue is Kawasaki */
    if(op.indexOf("臨港") >= 0) return "#0068b7";
    if(op.indexOf("京急") >= 0) return "#5b9bd5";
    if(op.indexOf("km") >= 0) return "#26a69a";
    if(op.indexOf("神奈川中央交通") >= 0) return "#f6a21c";
    if(op.indexOf("京王") >= 0) return "#7b1fa2"; /* Keio violet: red/pink stay Odakyu / Tokyu */
    if(op.indexOf("西武") >= 0) return "#009944";
    if(op.indexOf("東武") >= 0) return "#f39800";
    if(op.indexOf("BRT") >= 0) return "#00a0e9";
    if(op.indexOf("江ノ電") >= 0) return "#e8760c";
    return "#d21f26";
  }
  var GMAP_BUS_SVG = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M4 16c0 .88.39 1.67 1 2.22V20c0 .55.45 1 1 1h1c.55 0 1-.45 1-1v-1h8v1c0 .55.45 1 1 1h1c.55 0 1-.45 1-1v-1.78c.61-.55 1-1.34 1-2.22V6c0-3.5-3.58-4-8-4S4 2.5 4 6v10zm3.5 1c-.83 0-1.5-.67-1.5-1.5S6.67 14 7.5 14s1.5.67 1.5 1.5S8.33 17 7.5 17zm9 0c-.83 0-1.5-.67-1.5-1.5s.67-1.5 1.5-1.5 1.5.67 1.5 1.5-.67 1.5-1.5 1.5zM18 11H6V6h12v5z"/></svg>';
  function fmtMins(m){
    if(m == null || isNaN(m)) return "—";
    var t = Math.floor(m);
    return Math.floor(t / 60) + ":" + ("0" + (t % 60)).slice(-2);
  }
  var MAXL = 60;
  var state = { view: "list", q: "", shinOnly: false, route: null, sel: -1, map: null, pair: null, dirFilter: "both", busPts: [], selBus: -1, busTimesOpen: false, lastTap: null, savedView: null, mapRouteId: null, markerTapAt: 0, busAnimGen: 0, busAnimSpecs: null, busAnimRouteId: null };
  window.__gmapSig = "list:";

  function esc(s){
    return String(s == null ? "" : s).replace(/[&<>"']/g, function(c){
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function normQ(s){
    return String(s || "").replace(/[０-９]/g, function(c){ return String.fromCharCode(c.charCodeAt(0) - 0xFEE0); })
      .replace(/[Ａ-Ｚａ-ｚ]/g, function(c){ return String.fromCharCode(c.charCodeAt(0) - 0xFEE0); })
      .replace(/[\s　]/g, "").toLowerCase();
  }
  function label(r){ return (r[1] ? r[1] + "　" : "") + r[2]; }
  function sigNow(){
    if(state.view === "route" && state.route) return "route:" + state.route[0] + (state.dirFilter && state.dirFilter !== "both" ? ":" + state.dirFilter : "");
    if(state.shinOnly) return "shin";
    return "list:" + encodeURIComponent(state.q || "");
  }
  /* The paired OPPOSITE-direction pattern for the opened one:
     another GTFS row with the same route number and operator
     whose shared stops run in the REVERSED order (user request
     2026-12-08 — bus positions for both directions). Loop
     patterns and one-direction-only routes have no pair and
     simply show their own direction. The best candidate shares
     the most stops with a clearly decreasing order. */
  function findPairRoute(r){
    var rNames = r[5].map(function(s){ return s[0]; });
    var best = null, bestScore = -1;
    for(var i = 0; i < ROUTES.length; i++){
      var o = ROUTES[i];
      if(o === r || o[0] === r[0]) continue;
      if(o[1] !== r[1]) continue;
      if(opName(o) !== opName(r)) continue;
      var shared = 0, dec = 0, inc = 0, prev = null;
      o[5].forEach(function(s){
        var ix = rNames.indexOf(s[0]);
        if(ix < 0) return;
        shared++;
        if(prev != null){ if(ix < prev) dec++; else if(ix > prev) inc++; }
        prev = ix;
      });
      if(shared < 2 || dec <= inc) continue;
      var score = shared * 100 + dec;
      if(score > bestScore){ bestScore = score; best = o; }
    }
    return best;
  }
  /* Direction label for a pattern: its terminus + 方面. */
  function dirLabelFor(row){ return dispStopName(row, row[5][row[5].length - 1][0]) + "方面"; }
  function matchRoutes(){
    var nq = normQ(state.q);
    var hits = [];
    for(var i = 0; i < ROUTES.length; i++){
      var r = ROUTES[i];
      if(state.shinOnly && !r[3]) continue;
      if(!nq){ hits.push({ r: r, rank: 2 }); continue; }
      var ns = normQ(r[1]), nl = normQ(r[2]);
      var rank = -1;
      if(ns && ns === nq) rank = 0;
      else if(ns && ns.indexOf(nq) === 0) rank = 1;
      else if(nl.indexOf(nq) >= 0 || (ns && ns.indexOf(nq) >= 0)) rank = 2;
      if(rank >= 0) hits.push({ r: r, rank: rank });
    }
    hits.sort(function(a, b){
      return a.rank - b.rank || (a.r[1] < b.r[1] ? -1 : a.r[1] > b.r[1] ? 1 : 0) || (a.r[2] < b.r[2] ? -1 : 1);
    });
    return hits;
  }
  function renderList(){
    window.__gmapSig = sigNow();
    var title = document.getElementById("gmapViewTitle");
    var sub = document.getElementById("gmapViewSub");
    var box = document.getElementById("gmapRouteBox");
    var det = document.getElementById("gmapRouteDetail");
    var list = document.getElementById("gmapRouteList");
    if(box) box.style.display = "";
    if(det) det.style.display = "none";
    if(title) title.textContent = state.shinOnly ? "新百合ヶ丘駅を通る系統" : (state.q ? "「" + state.q + "」の系統" : "マップ型路線図");
    var hits = matchRoutes();
    if(sub) sub.textContent = !ROUTES.length ? "路線データを読み込めませんでした" :
      hits.length === 0 ? "見つかりませんでした" :
      "全" + hits.length + "系統" + (hits.length > MAXL ? "（先頭" + MAXL + "件を表示）" : "") + " ・ 系統をタップすると地図に線を描きます";
    if(list){
      if(!hits.length){
        list.innerHTML = '<div class="gmap-msg">該当する系統が見つかりませんでした。系統番号（例：新17）や区間名の一部で試してください。</div>';
      } else {
        list.innerHTML = hits.slice(0, MAXL).map(function(h){
          var r = h.r;
          return '<button type="button" class="gmap-route-btn" data-gmaproute="' + esc(r[0]) + '">' +
            (r[1] ? '<span class="route-badge ' + (HACHI_CLS[r[1]] || (r[1] === "あかいくつ" ? "rAKAI" : (opName(r).indexOf("横浜市営") >= 0 ? "rYOKO" : "rS01"))) + '">' + esc(r[1]) + "</span>" : "") +
            '<span class="gmap-route-main"><span class="gmap-route-name">' + esc(r[2]) + "</span>" +
            '<span class="gmap-route-sub">' + esc(opDisp(r)) + " ・ 停留所 " + r[5].length + "か所" + (r[3] ? " ・ 新百合ヶ丘駅を通ります" : "") + "</span></span>" +
            '<span class="gmap-route-arrow">›</span></button>';
        }).join("");
      }
    }
  }
  function showStop(i){
    var det = document.getElementById("gmapDetail");
    var rowsEls = document.querySelectorAll("#gmapStopList .gmap-stop-row");
    rowsEls.forEach(function(el, j){ el.classList.toggle("map-selected", j === i); });
    state.sel = i;
    /* Choosing a stop closes the tapped-bus popup (the two
       details never show at once). i<0 is the neutral reset used
       by renderRoute, which manages the popup itself. */
    if(i >= 0) clearBusPopup();
    if(!det || !state.route) return;
    if(i < 0 || !state.route[5][i]){ det.style.display = "none"; det.innerHTML = ""; return; }
    var s = state.route[5][i];
    var place = { label: dispStopName(state.route, s[0]), lat: s[1], lng: s[2] };
    var openUrl = (window.MapHelpers && MapHelpers.mapsSearchUrl) ? MapHelpers.mapsSearchUrl(place) : null;
    det.innerHTML =
      '<div class="pmap-detail-kana">' + (i + 1) + " / " + state.route[5].length + " 番目の停留所</div>" +
      '<div class="pmap-detail-name">' + esc(dispStopName(state.route, s[0])) + "</div>" +
      '<div class="pmap-detail-meta">' + esc(opDisp(state.route)) + " " + esc(label(state.route)) + "<br>緯度 " + s[1].toFixed(5) + " / 経度 " + s[2].toFixed(5) + "</div>" +
      (openUrl ? '<div class="pmap-detail-links"><a class="pmap-link-open" href="' + esc(openUrl) + '" target="_blank" rel="noopener">Googleマップで開く</a></div>' : "");
    det.style.display = "";
  }
  /* Position sentence for one estimated bus (shared by the bus
     panel rows and the tapped-bus detail card). */
  function fmtBusPos(b){
    if(b.rt){
      var posTxt = b.atTerm
        ? "<strong>" + esc(b.atStop) + "</strong>（終点）に到着したところ（リアルタイム）"
        : (b.atStop
          ? "<strong>" + esc(b.atStop) + "</strong> を通過したところ（リアルタイム）"
          : "<strong>" + esc(b.segFrom) + "</strong> 〜 <strong>" + esc(b.segTo) + "</strong> の間を走行中（リアルタイム）");
      if(b.rt.delay >= 1) posTxt += ' <span class="rt-delay">+' + b.rt.delay + '分</span>';
      return posTxt;
    }
    if(b.atStop){
      return b.atTerm
        ? "<strong>" + esc(b.atStop) + "</strong>（終点）に到着したところ（推定）"
        : "<strong>" + esc(b.atStop) + "</strong> に停車中（推定）";
    }
    return "<strong>" + esc(b.segFrom) + "</strong> 〜 <strong>" + esc(b.segTo) + "</strong> の間を走行中（推定）";
  }
  /* The 「今のバスの位置」 panel under the map: the estimate
     disclaimer plus one tappable row per bus en route now, for
     BOTH directions when the route has a paired opposite pattern
     (user request 2026-12-08). The direction toggle at the top of
     the panel （両方向 / each direction) filters the rows here and
     the bus pins + lines on the map together. It is rendered even
     when the map control itself is unavailable, so the estimated
     positions stay readable in the fallback. Row indices match
     state.busPts (the visible buses, this direction first), which
     the map pins share. */
  function renderBusBox(est, estOpp){
    var box = document.getElementById("gmapBusBox");
    if(!box) return;
    var pair = state.pair;
    var df = state.dirFilter || "both";
    function dirBtn(v, labelTxt){
      return '<button type="button" class="gmap-dirbtn' + (df === v ? " active" : "") + '" data-gmapdir="' + v + '">' + esc(labelTxt) + "</button>";
    }
    function busRow(b, j, opp){
      var next = b.atTerm ? "終点に到着" : (b.nextName ? "次は " + b.nextName + (b.nextTime != null ? "（" + fmtMins(b.nextTime) + " 着予定）" : "") : "");
      return '<button type="button" class="gmap-bus-row" data-gmapbus="' + j + '">' +
        '<span class="gmap-bus-chip' + (opp ? " opp" : "") + '">' + GMAP_BUS_SVG + '</span>' +
        '<span class="gmap-bus-main"><span class="gmap-bus-line1">' + esc(b.route) + " " + esc(b.dest) + " ゆき ・ " + esc(b.originName) + " " + fmtMins(b.origin) + "発</span>" +
        '<span class="gmap-bus-line2">' + fmtBusPos(b) + (next ? " ・ " + esc(next) : "") + "</span></span>" +
        '<span class="gmap-route-arrow">›</span></button>';
    }
    /* Realtime-only operators (Toei / Yokohama City /
       Kawasaki City / Seibu / Keio, Odakyu Bus all routes
       — user requests 2026-12-14): the bridge flags their
       patterns rtOnly and returns no timetable estimates for
       them, so the box reads as realtime even while the feed
       is still loading / unavailable and no bus is shown.
       Joint-operation estimates of other operators may still
       be listed; each row is labelled 推定 / リアルタイム. */
    /* Trouble fallback (bridge flags it): the operator's
       realtime source is effectively down, so the buses
       listed are timetable estimates and the box must say
       so instead of reading as realtime. */
    var fbName = (est && est.fallback && est.rtOpName) ||
                 (estOpp && estOpp.fallback && estOpp.rtOpName) || null;
    var anyRt = !fbName && ((est && (est.realtime || est.rtOnly || est.cityRtOnly)) ||
                (estOpp && (estOpp.realtime || estOpp.rtOnly || estOpp.cityRtOnly)));
    var rtOpName = (est && est.rtOpName) || (estOpp && estOpp.rtOpName) || "都営バス";
    var suppressedNames = [];
    [est, estOpp].forEach(function(e){
      (e && e.suppressedRtOpNames || []).forEach(function(nm){
        if(suppressedNames.indexOf(nm) < 0) suppressedNames.push(nm);
      });
    });
    function emptyMsg(e){
      if(e && e.fallback)
        return "現在、時刻表の上では運行中の" + (e.rtOpName || rtOpName) + "のバスはありません。";
      if(e && (e.rtOnly || e.cityRtOnly))
        return "現在、リアルタイムで位置が取れている" + (e.rtOpName || rtOpName) +
          "のバスはありません（時刻表からの推定のバスは表示しません）。";
      return e && e.realtime ? "現在、リアルタイム情報では運行中のバスはありません。" : "現在、時刻表の上では運行中のバスはありません。";
    }
    var h = '<div class="gmap-busbox-head"><span class="gmap-busbox-ico">' + GMAP_BUS_SVG + '</span><span class="gmap-busbox-title">' + (anyRt ? "今のバスの位置（リアルタイム）" : "今のバスの位置（時刻表からの推定）") + '</span></div>' +
      (anyRt
        ? '<p class="gmap-busbox-note">' + (rtOpName === "小田急バス"
            ? "小田急バスの接近情報です。バスの位置は、何個前の停留所を通過したかをもとにした停留所単位の位置で、GPSの正確な位置ではありません。"
            : esc(rtOpName) + 'のリアルタイム情報（公共交通オープンデータセンター）です。バスの位置は、' + (rtOpName === "都営バス" ? "最後に通過した停留所" : "GPSの実位置") + 'をもとに表示しています。') +
          '道路沿いの線の上に' + (pair ? "バスで表示しています（この方向は黄色、反対方向は青色）。" : "黄色いバスで表示しています。") +
          esc(rtOpName) + "はリアルタイムで位置が取れたバスだけを表示し、時刻表からの推定のバスは出しません（取得できないときは表示しません）。" +
          (suppressedNames.length ? "共同運行の" + esc(suppressedNames.join("・")) + "のバスも推定では表示しません。" : "") + "</p>"
        : '<p class="gmap-busbox-note">' + (fbName
            ? esc(fbName) + "のリアルタイム情報が取得できないため、時刻表どおりに走った場合の推定位置を表示しています（復旧したら自動でリアルタイム表示に戻ります）。"
            : "リアルタイムの位置情報ではありません。縦路線図と同じく、時刻表どおりに走った場合の推定位置を、道路沿いの線の上に" + (pair ? "バスで表示しています（この方向は黄色、反対方向は青色）。" : "黄色いバスで表示しています。")) +
          (suppressedNames.length ? "共同運行の" + esc(suppressedNames.join("・")) + "のバスは、リアルタイムで位置が取れたバスだけを表示するため、ここには推定で出しません。" : "") + "</p>");
    var anyOk = (est && est.status === "ok") || (estOpp && estOpp.status === "ok");
    if(pair && anyOk){
      h += '<div class="gmap-dirtoggle" role="group" aria-label="表示する方向">' +
        dirBtn("both", "両方向") + dirBtn("main", dirLabelFor(state.route)) + dirBtn("opp", dirLabelFor(pair)) + "</div>";
    }
    if(!anyOk){
      h += '<p class="gmap-busbox-msg">この系統は時刻表データを収録していないため、推定位置は表示できません。</p>';
    } else if(!pair){
      if(!est.buses.length){
        h += '<p class="gmap-busbox-msg">' + emptyMsg(est) + '</p>';
      } else {
        h += '<div class="gmap-busrows">' + est.buses.map(function(b, j){ return busRow(b, j, false); }).join("") + "</div>";
      }
    } else {
      var idx = 0;
      var sections = [
        { est: est, opp: false, label: dirLabelFor(state.route), dir: "main" },
        { est: estOpp, opp: true, label: dirLabelFor(pair), dir: "opp" }
      ];
      sections.forEach(function(sec){
        if(df !== "both" && df !== sec.dir) return;
        h += '<div class="gmap-busdir' + (sec.opp ? " opp" : "") + '">' + esc(sec.label) + "</div>";
        if(!sec.est || sec.est.status !== "ok"){
          h += '<p class="gmap-busbox-msg">この方向は時刻表データを収録していないため、推定位置は表示できません。</p>';
          return;
        }
        if(!sec.est.buses.length){
          h += '<p class="gmap-busbox-msg">' + emptyMsg(sec.est) + '</p>';
          return;
        }
        h += '<div class="gmap-busrows">' + sec.est.buses.map(function(b){ return busRow(b, idx++, sec.opp); }).join("") + "</div>";
      });
    }
    box.innerHTML = h;
    box.style.display = "";
  }
  /* Road geometry for ONE pattern: a function mapping a fractional
     stop index (gpos) to [lat, lng] on that pattern's own road
     line — each stop's nearest vertex on the shape polyline
     (searched forward — the shape visits the stops in order), then
     distance-based interpolation between the bracketing stops'
     vertices, so the bus sits on the road geometry, not on a
     straight hop. Without shape data the bus is interpolated
     straight between the stops. Used for the opened pattern and
     its opposite-direction pair alike. */
  function geomFor(row){
    /* GTFS-registered patterns: stitch from the shared segment
       road geometry (assets/gtfs-shapes.js) so the bus rides the
       road, not a straight hop (expressway patterns especially). */
    var shape = SHAPES[row[0]] ||
      (window.__roadShapeForStops && window.__roadShapeForStops(row[5]));
    var stops = row[5];
    function clampPos(gpos){
      var i0 = Math.floor(gpos), f = gpos - i0;
      if(i0 < 0){ i0 = 0; f = 0; }
      return [i0, f];
    }
    if(!shape || shape.length <= 1){
      return function(gpos){
        var cf = clampPos(gpos), i0 = cf[0], f = cf[1];
        if(i0 >= stops.length - 1){ var ls = stops[stops.length - 1]; return [ls[1], ls[2]]; }
        if(f <= 0) return [stops[i0][1], stops[i0][2]];
        return [stops[i0][1] + (stops[i0 + 1][1] - stops[i0][1]) * f, stops[i0][2] + (stops[i0 + 1][2] - stops[i0][2]) * f];
      };
    }
    var stopVert = [], vFrom = 0;
    stops.forEach(function(s){
      var bI = vFrom, bD = Infinity;
      for(var vi = vFrom; vi < shape.length; vi++){
        var dx = shape[vi][0] - s[2], dy = shape[vi][1] - s[1], dd = dx * dx + dy * dy;
        if(dd < bD){ bD = dd; bI = vi; }
      }
      stopVert.push(bI);
      vFrom = bI;
    });
    function shapePoint(va, vb, f){
      if(vb <= va) return [shape[va][1], shape[va][0]];
      var total = 0, cum = [0], i;
      for(i = va + 1; i <= vb; i++){
        var dx = shape[i][0] - shape[i - 1][0], dy = shape[i][1] - shape[i - 1][1];
        total += Math.sqrt(dx * dx + dy * dy);
        cum.push(total);
      }
      if(total <= 0) return [shape[va][1], shape[va][0]];
      var target = total * f;
      for(i = 1; i < cum.length; i++){
        if(cum[i] >= target){
          var segLen = (cum[i] - cum[i - 1]) || 1, lf = (target - cum[i - 1]) / segLen;
          var pa = shape[va + i - 1], pb = shape[va + i];
          return [pa[1] + (pb[1] - pa[1]) * lf, pa[0] + (pb[0] - pa[0]) * lf];
        }
      }
      var lastP = shape[vb];
      return [lastP[1], lastP[0]];
    }
    return function(gpos){
      var cf = clampPos(gpos), i0 = cf[0], f = cf[1];
      if(i0 >= stops.length - 1){ var ls = stops[stops.length - 1]; return [ls[1], ls[2]]; }
      if(f <= 0) return [stops[i0][1], stops[i0][2]];
      return shapePoint(stopVert[i0], stopVert[i0 + 1], f);
    };
  }
  /* Tapped-bus detail on the geographic map (user request
     2026-12-08): like the vertical route diagram, the detail is
     a SMALL popup card floating ON the map next to the tapped
     bus pin — same .rmap-bd-* layout, same rows, same
     「このバスに乗ってる」 button and per-stop times — instead
     of the old full-width panel under the map (#gmapDetail is
     now stop-only). The anchor is the actual tap point when the
     tap just happened on the map; otherwise (panel row tap,
     30-second refresh) it is projected from the bus's lat/lng
     against the stop bounds, which is where the fitted map
     places it, give or take the fit padding. */
  function clearBusPopup(){
    state.selBus = -1;
    state.busTimesOpen = false;
    var pop = document.getElementById("gmapBusPopup");
    if(pop){ pop.style.display = "none"; pop.innerHTML = ""; }
  }
  function busAnchor(bp){
    var wrap = document.querySelector(".gmap-mapwrap");
    if(!wrap) return null;
    var w = wrap.clientWidth, h = wrap.clientHeight;
    if(state.lastTap && (Date.now() - state.lastTap.t) < 1500){
      return { x: state.lastTap.x, y: state.lastTap.y };
    }
    if(!state.route || !bp) return { x: w / 2, y: h / 2 };
    var minLat = Infinity, maxLat = -Infinity, minLng = Infinity, maxLng = -Infinity;
    function eat(lat, lng){ if(lat < minLat) minLat = lat; if(lat > maxLat) maxLat = lat; if(lng < minLng) minLng = lng; if(lng > maxLng) maxLng = lng; }
    state.route[5].forEach(function(s){ eat(s[1], s[2]); });
    (state.busPts || []).forEach(function(p){ eat(p.lat, p.lng); });
    if(!isFinite(minLat) || maxLat <= minLat || maxLng <= minLng) return { x: w / 2, y: h / 2 };
    function merc(lat){ var r = lat * Math.PI / 180; return Math.log(Math.tan(Math.PI / 4 + r / 2)); }
    var fx = (bp.lng - minLng) / (maxLng - minLng);
    var fy = (merc(maxLat) - merc(bp.lat)) / ((merc(maxLat) - merc(minLat)) || 1);
    var pad = 48;
    return { x: pad + fx * Math.max(40, w - pad * 2), y: pad + fy * Math.max(40, h - pad * 2) };
  }
  function showBus(j){
    var rowsEls = document.querySelectorAll("#gmapStopList .gmap-stop-row");
    rowsEls.forEach(function(el){ el.classList.remove("map-selected"); });
    state.sel = -1;
    var det = document.getElementById("gmapDetail");
    if(det){ det.style.display = "none"; det.innerHTML = ""; }
    var pop = document.getElementById("gmapBusPopup");
    if(!pop || !state.busPts || !state.busPts[j]){ clearBusPopup(); return; }
    if(state.selBus !== j) state.busTimesOpen = false;
    state.selBus = j;
    var bp = state.busPts[j], b = bp.b, opp = bp.dir === "opp";
    var nextHtml = b.atTerm ? "終点です" : (b.nextName ? "<strong>" + esc(b.nextName) + "</strong>" + (b.nextTime != null ? "（" + fmtMins(b.nextTime) + " 着予定）" : "") : "—");
    var h = '<div class="rmap-bd-head"><span class="route-badge ' + esc(b.cls || "") + '">' + esc(b.route) + '</span>' +
      '<span class="rmap-bd-title">' + esc(b.route) + '</span>' +
      '<span class="rmap-bd-op">' + esc(b.opName || opDisp(state.route)) + '</span>' +
      (opp ? '<span class="rmap-bd-shared">反対方向</span>' : '') +
      '<button type="button" class="rmap-bd-close" data-gmapbusclose="1" aria-label="バスの詳細を閉じる">✕</button></div>';
    h += '<div class="rmap-bd-rows">' +
      '<span class="rmap-bd-k">行き先</span><span class="rmap-bd-v"><strong>' + esc(b.dest) + '</strong> ゆき</span>' +
      '<span class="rmap-bd-k">始発</span><span class="rmap-bd-v">' + esc(b.originName) + ' <strong>' + fmtMins(b.origin) + '発</strong></span>' +
      '<span class="rmap-bd-k">現在位置</span><span class="rmap-bd-v">' + fmtBusPos(b) + '</span>' +
      '<span class="rmap-bd-k">次の停留所</span><span class="rmap-bd-v">' + nextHtml + '</span>' +
      (b.termTime != null && !b.atTerm ? '<span class="rmap-bd-k">終点到着</span><span class="rmap-bd-v">' + esc(b.termName) + ' <strong>' + fmtMins(b.termTime) + '</strong> 予定</span>' : '') +
      '</div>';
    if(!b.atTerm && b.seqNames && b.seqOffs) h += '<button type="button" class="rmap-bd-ride" data-gmapbusride="' + j + '">▶ このバスに乗ってる</button>';
    if(b.seqNames && b.seqOffs){
      h += '<button type="button" class="rmap-bd-times-toggle" data-gmapbustimes="1" aria-expanded="' + (state.busTimesOpen ? "true" : "false") + '">停留所と時刻 <span aria-hidden="true">' + (state.busTimesOpen ? "▾" : "▸") + '</span></button>';
      if(state.busTimesOpen){
        var nowD = new Date(), nowM = nowD.getHours() * 60 + nowD.getMinutes();
        var th = '<div class="rmap-bd-times">';
        for(var si = 0; si < b.seqNames.length; si++){
          var st = b.seqOffs[si] != null ? b.origin + b.seqOffs[si] : null;
          var cls2 = "rmap-bd-trow" + (st != null && st < nowM ? " past" : "") + (b.atStop === b.seqNames[si] && st != null ? " here" : "");
          th += '<div class="' + cls2 + '"><span class="rmap-bd-tname">' + esc(b.seqNames[si]) + '</span><span class="rmap-bd-ttime mono">' + (st != null ? fmtMins(st) : "—") + '</span></div>';
        }
        th += '</div>';
        h += th;
      }
    }
    h += '<p class="rmap-bd-note">' + (b.rt ? (b.rt.approach
      ? '小田急バスの接近情報による位置です。何個前の停留所を通過したかをもとにした停留所単位の位置で、GPSの正確な位置ではありません。次の停留所の到着時刻は時刻表による予定です。'
      : (b.rt.gps
        ? esc(b.rt.opName || "") + 'のリアルタイム位置情報（公共交通オープンデータセンター）です。バスの位置はGPSの実位置をもとに表示しています。次の停留所の到着時刻は時刻表による予定です。'
        : '都営バスのリアルタイム位置情報（公共交通オープンデータセンター）です。バスの位置は、最後に通過した停留所をもとに表示しています。次の停留所の到着時刻は時刻表による予定です。')) : '時刻表どおり走った場合の推定位置です。') + '</p>';
    pop.className = "gmap-bus-popup" + (opp ? " is-opp" : "");
    pop.innerHTML = h;
    pop.style.visibility = "hidden";
    pop.style.display = "";
    /* Anchor beside the bus pin, flipped/clamped so the whole
       card stays inside the map (same maths as the vertical
       diagram's popup). */
    var wrap = document.querySelector(".gmap-mapwrap");
    if(wrap){
      var a = busAnchor(bp);
      var dw = wrap.clientWidth, dh = wrap.clientHeight;
      var pw = pop.offsetWidth, ph = pop.offsetHeight;
      var left = a.x + 18;
      if(left + pw > dw - 6) left = a.x - 18 - pw;
      if(left < 6) left = Math.max(6, Math.min(a.x + 18, dw - pw - 6));
      var top = a.y - ph / 2;
      if(top < 6) top = 6;
      if(top + ph > dh - 6) top = Math.max(6, dh - ph - 6);
      pop.style.left = left + "px";
      pop.style.top = top + "px";
      /* Rect-based final clamp: whatever the anchor maths or the
         map's internal layout produced, pull the whole card inside
         the map wrap so it can never sit clipped at an edge. When
         the map itself is shorter than the card (e.g. the map
         could not load and the wrap collapsed to its fallback
         note), let the card use the visible screen height below
         the wrap's top instead of being squeezed into the wrap —
         it simply overlays what is under the map. */
      pop.style.visibility = "";
      var wr = wrap.getBoundingClientRect();
      var vh = window.innerHeight || 844;
      var availH = Math.max(wr.height - 12, Math.min(vh - 12, vh - wr.top - 6));
      pop.style.maxHeight = availH + "px";
      var pr = pop.getBoundingClientRect();
      var dx = 0, dy = 0;
      if(pr.left < wr.left + 6) dx = (wr.left + 6) - pr.left;
      else if(pr.right > wr.right - 6) dx = (wr.right - 6) - pr.right;
      var bottomLimit = wr.top + 6 + availH;
      if(pr.bottom > bottomLimit) dy = bottomLimit - pr.bottom;
      if(pr.top + dy < wr.top + 6) dy = (wr.top + 6) - pr.top;
      if(dx || dy){
        pop.style.left = (left + dx) + "px";
        pop.style.top = (top + dy) + "px";
      }
      return;
    }
    pop.style.visibility = "";
  }
  /* Preserve the map's centre + zoom across a re-render (bug fix
     2026-12-09, user report: the 30-second bus-position refresh
     snapped the map back to its initial fitted view). renderRoute
     rebuilds the map control from scratch on every render, and a
     fresh mount always fits the whole route — so before the old
     element is thrown away, the CURRENT view is recovered from
     the stop markers themselves: their on-screen positions (the
     markers are anchored bottom-centre on their stops) plus the
     stops' known lat/lng give a Web-Mercator fit (one shared
     scale, separate offsets), whose centre + zoom are handed to
     the next mount as its initial view. A mount given a centre
     does NOT fit-bounds, so the user stays exactly where they
     were — pan and zoom untouched — while the bus pins refresh
     underneath. Only ever captured for the route the live map is
     actually showing (state.mapRouteId), and only used for that
     same route, so opening another route still fits it whole. */
  function captureMapView(oldEl){
    if(!state.route || state.mapRouteId !== state.route[0] || !oldEl) return;
    var stops = state.route[5];
    var markers = oldEl.querySelectorAll(".maplibregl-marker");
    if(!markers.length || markers.length < stops.length) return;
    var wrap = document.querySelector(".gmap-mapwrap");
    if(!wrap) return;
    var wr = wrap.getBoundingClientRect();
    if(wr.width < 50 || wr.height < 50) return;
    var pts = [];
    for(var i = 0; i < stops.length; i++){
      var mr = markers[i].getBoundingClientRect();
      if(!mr.width && !mr.height) continue;
      var phi = stops[i][1] * Math.PI / 180;
      pts.push({
        wx: (stops[i][2] + 180) / 360,
        wy: 0.5 - Math.log(Math.tan(Math.PI / 4 + phi / 2)) / (2 * Math.PI),
        px: mr.left + mr.width / 2 - wr.left,
        py: mr.bottom - wr.top
      });
    }
    if(pts.length < 2) return;
    var mx = 0, my = 0, mpx = 0, mpy = 0;
    pts.forEach(function(p){ mx += p.wx; my += p.wy; mpx += p.px; mpy += p.py; });
    mx /= pts.length; my /= pts.length; mpx /= pts.length; mpy /= pts.length;
    var num = 0, den = 0;
    pts.forEach(function(p){
      num += (p.wx - mx) * (p.px - mpx) + (p.wy - my) * (p.py - mpy);
      den += (p.wx - mx) * (p.wx - mx) + (p.wy - my) * (p.wy - my);
    });
    if(!(den > 0) || !(num > 0)) return;
    var S = num / den;
    var zoom = Math.log(S / 256) / Math.LN2;
    if(!(zoom >= 2 && zoom <= 19)) return;
    var tx = mpx - S * mx, ty = mpy - S * my;
    var cxw = (wr.width / 2 - tx) / S, cyw = (wr.height / 2 - ty) / S;
    var lng = cxw * 360 - 180;
    var merc = (0.5 - cyw) * 2 * Math.PI;
    var lat = (2 * Math.atan(Math.exp(merc)) - Math.PI / 2) * 180 / Math.PI;
    if(!isFinite(lat) || !isFinite(lng) || lat < -80 || lat > 80 || lng < -180 || lng > 180) return;
    state.savedView = { routeId: state.route[0], lat: lat, lng: lng, zoom: zoom };
  }
  /* Smooth bus motion along the road line (user requests
     2026-12-09, 2026-12-10): the 30-second refresh re-mounts the
     whole map, which used to teleport every bus pin to its new
     estimated spot; the first fix glided pins in a straight
     screen-space line from the old spot to the new estimate over
     the refresh interval — continuous, but cutting corners off
     the road and always one interval behind the estimate. Now
     each bus carries a trajectory in gpos (fractional stop
     index) space and a requestAnimationFrame loop places its pin
     on the pattern's road geometry (geomFor) at the trajectory's
     current gpos, every frame:
       - timetable estimates ride their `ahead` waypoints from
         the bridge (where the timetable puts the bus over the
         next 45 seconds), in real time — no lag, and the pin
         follows every bend of the drawn line;
       - realtime (Toei) buses, whose feed only names the last
         passed stop, glide along the road from wherever the pin
         visibly is to the newly reported stop over ~25 seconds.
     Continuity across the re-mount comes from evaluating the
     PREVIOUS trajectory at refresh time: a fresh estimate starts
     with a small gpos offset (where the pin visibly is minus the
     new estimate) that fades out over 3 seconds, so the pin
     never jumps even when the estimate shifts a little.
     The pin itself is placed by the map library at the estimate
     lat/lng; ours is the .pin-bus element's own transform,
     offsetting the whole pin (box + glyph) from its mount point
     to the trajectory point. The offset in pixels is the Web-Mercator world-vector
     between the two lat/lngs times the map's current scale,
     recovered each frame from two stop markers (the pair of
     stops farthest apart), so panning and zooming mid-ride keep
     the pin glued to the road. Reduced-motion users get the
     plain refresh behaviour, as before. */
  function gmapReducedMotion(){
    try { return !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches); } catch(e){ return false; }
  }
  function gmapBusKey(bp){
    var b = (bp && bp.b) || {};
    if(b.key) return (bp.dir || "") + "|" + b.key;
    return (bp.dir || "") + "|" + (b.route || "") + "|" + (b.dest || "") + "|" + (b.origin != null ? b.origin : "");
  }
  function gmapWorld(lat, lng){
    var phi = lat * Math.PI / 180;
    return [(lng + 180) / 360, 0.5 - Math.log(Math.tan(Math.PI / 4 + phi / 2)) / (2 * Math.PI)];
  }
  /* A bus trajectory spec's gpos at nowMs: `pts` waypoints
     ([secondsFromStart, gpos], timetable estimates) interpolated
     linearly with the continuity offset fading over 3 s, or a
     plain from->to glide over `dur` seconds (realtime buses). */
  function gmapSpecGpos(spec, nowMs){
    var el = (nowMs - spec.startAt) / 1000;
    if(spec.pts){
      var pts = spec.pts, g = pts[pts.length - 1][1];
      if(el <= 0) g = pts[0][1];
      else {
        for(var i = 1; i < pts.length; i++){
          if(el <= pts[i][0]){
            var f = (el - pts[i - 1][0]) / ((pts[i][0] - pts[i - 1][0]) || 1);
            g = pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * f;
            break;
          }
        }
      }
      if(spec.off) g += spec.off * Math.max(0, 1 - el / 3);
      return g;
    }
    var p = spec.dur > 0 ? Math.min(1, Math.max(0, el / spec.dur)) : 1;
    return spec.from + (spec.to - spec.from) * p;
  }
  function gmapAnimateBuses(mapEl, specs, stopLLs){
    if(!mapEl || !specs || !specs.length || !stopLLs || stopLLs.length < 2) return;
    var gen = ++state.busAnimGen;
    /* The two stops farthest apart in world coordinates anchor
       the scale recovery: their markers' on-screen separation
       over their world separation is the map's px-per-world-unit
       scale, whatever the current pan/zoom. */
    var pair = null, bestD = -1;
    for(var i = 0; i < stopLLs.length; i++) for(var j = i + 1; j < stopLLs.length; j++){
      var a = gmapWorld(stopLLs[i][0], stopLLs[i][1]), b = gmapWorld(stopLLs[j][0], stopLLs[j][1]);
      var dd = (a[0] - b[0]) * (a[0] - b[0]) + (a[1] - b[1]) * (a[1] - b[1]);
      if(dd > bestD){ bestD = dd; pair = [i, j, a, b]; }
    }
    if(!pair || bestD <= 0) return;
    var tries = 0;
    function frame(){
      if(gen !== state.busAnimGen || !mapEl.isConnected) return;
      if(state.view !== "route" || !document.documentElement.classList.contains("gmap-on")) return;
      var pins = mapEl.querySelectorAll(".pin-bus");
      var markers = mapEl.querySelectorAll(".maplibregl-marker");
      if(pins.length !== specs.length || markers.length < stopLLs.length){
        /* Pins not mounted yet (or the control failed): keep
           waiting briefly, then give up quietly. */
        if(++tries > 600) return;
        requestAnimationFrame(frame);
        return;
      }
      tries = 0;
      var mA = markers[pair[0]].getBoundingClientRect(), mB = markers[pair[1]].getBoundingClientRect();
      var S = null;
      if((mA.width || mA.height) && (mB.width || mB.height)){
        var dwx = pair[3][0] - pair[2][0], dwy = pair[3][1] - pair[2][1];
        var dpx = (mB.left + mB.width / 2) - (mA.left + mA.width / 2), dpy = mB.bottom - mA.bottom;
        var den = dwx * dwx + dwy * dwy;
        if(den > 0){
          var s = (dpx * dwx + dpy * dwy) / den;
          if(s > 0 && isFinite(s)) S = s;
        }
      }
      if(S){
        var nowMs = Date.now();
        specs.forEach(function(spec, i2){
          /* Glide the WHOLE pin — background box and bus glyph
             together (user report 2026-12-10: transforming only
             the inner .pin-bus-glide span left the coloured box
             behind while the glyph drove off). The map library
             owns the .maplibregl-marker wrapper's transform;
             .pin-bus inside it is ours. */
          var glide = pins[i2];
          var ll = spec.geom(gmapSpecGpos(spec, nowMs));
          var w = gmapWorld(ll[0], ll[1]);
          var dx = S * (w[0] - spec.mountW[0]), dy = S * (w[1] - spec.mountW[1]);
          glide.style.transition = "none";
          glide.style.transform = "translate(" + dx.toFixed(1) + "px," + dy.toFixed(1) + "px)";
        });
      }
      requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  }
  function renderRoute(){
    window.__gmapSig = sigNow();
    var r = state.route;
    if(!r){ renderList(); return; }
    /* Trajectory bookkeeping for the smooth bus motion above:
       the previous render's per-bus trajectory specs, kept only
       for the route already on screen — another route's buses are
       unrelated. Evaluating a surviving bus's old spec at refresh
       time gives the gpos its pin visibly sits at, which the new
       spec starts from so the re-mount never jumps. */
    var prevSpecs = (state.busAnimRouteId === r[0] && !gmapReducedMotion()) ? state.busAnimSpecs : null;
    var title = document.getElementById("gmapViewTitle");
    var sub = document.getElementById("gmapViewSub");
    var box = document.getElementById("gmapRouteBox");
    var det = document.getElementById("gmapRouteDetail");
    var list = document.getElementById("gmapStopList");
    if(box) box.style.display = "none";
    if(det) det.style.display = "";
    if(title) title.textContent = label(r);
    var shape = SHAPES[r[0]] ||
      (window.__roadShapeForStops && window.__roadShapeForStops(r[5]));
    var hasShape = !!(shape && shape.length > 1);
    /* Estimated bus positions (timetable-based, NOT realtime):
       the main script's bridge resolves this GTFS pattern to a
       collected route + direction and returns the buses en route
       right now, positioned along this pattern's stop list.
       BOTH directions (user request 2026-12-08): the paired
       opposite-direction pattern is estimated too, and the panel
       under the map toggles 両方向 / each direction
       (state.dirFilter). Destination-variant workings (Shin17
       盛源寺ゆき and the like) come back inside each direction's
       estimate — the bridge's estimator accepts short-turn
       sequences, so no destination variant is left out. */
    function estimateFor(row){
      if(!row || !window.__gmapEstimateBuses) return { status: "nodata", buses: [] };
      try { return window.__gmapEstimateBuses(row) || { status: "nodata", buses: [] }; }
      catch(e){ return { status: "nodata", buses: [] }; }
    }
    var pair = findPairRoute(r);
    state.pair = pair;
    var est = estimateFor(r);
    var estOpp = pair ? estimateFor(pair) : null;
    state.est = est;
    state.estOpp = estOpp;
    var estNote = "";
    var fbName2 = (est && est.fallback && est.rtOpName) ||
                  (estOpp && estOpp.fallback && estOpp.rtOpName) || null;
    var anyRt = !fbName2 && ((est && (est.realtime || est.rtOnly || est.cityRtOnly)) ||
                (estOpp && (estOpp.realtime || estOpp.rtOnly || estOpp.cityRtOnly)));
    if(est.status === "ok" || (estOpp && estOpp.status === "ok")){
      if(fbName2){
        estNote = " ・ " + fbName2 + "はリアルタイム取得不可のため時刻表推定を表示中" +
          " ・ 運行中 " + ((est.buses || []).length + (estOpp ? (estOpp.buses || []).length : 0)) +
          "台（推定" + (pair ? "・両方向" : "") + "）";
      } else if(anyRt){
        var rtTs = (est.realtime ? est.rtTs : 0) || (estOpp ? estOpp.rtTs : 0) || 0;
        var rtHM = "";
        if(rtTs){ var rtD = new Date(rtTs * 1000); rtHM = rtD.getHours() + ":" + ("0" + rtD.getMinutes()).slice(-2); }
        var rtOpName2 = (est.rtOpName || (estOpp && estOpp.rtOpName) || "都営バス");
        var rtCount = 0, estCount = 0;
        (est.buses || []).concat(estOpp ? estOpp.buses || [] : []).forEach(function(b){
          if(b.rt) rtCount++; else estCount++;
        });
        if(!rtTs && !rtCount){
          estNote = " ・ " + rtOpName2 + "はリアルタイムで位置が取れたバスだけ表示します（時刻表からの推定のバスは出しません）";
        } else {
          estNote = " ・ バスの位置は" + rtOpName2 + (rtOpName2 === "小田急バス" ? "の接近情報です" : "のリアルタイム情報です") + (rtHM ? "（" + rtHM + " 時点）" : "") +
            " ・ 運行中 " + rtCount + "台（リアルタイム" + (pair ? "・両方向" : "") + "）" +
            (estCount ? " ・ 共同運行の他事業者 " + estCount + "台（推定）" : "");
        }
      } else {
        estNote = " ・ バスの位置は時刻表からの推定です（リアルタイムではありません）";
        if(pair) estNote += " ・ 運行中 " + (est.buses.length + (estOpp ? estOpp.buses.length : 0)) + "台（推定・両方向）";
        else if(est.buses.length) estNote += " ・ 運行中 " + est.buses.length + "台（推定）";
      }
    }
    if(sub) sub.textContent = opDisp(r) + " ・ 停留所 " + r[5].length + "か所" + (hasShape ? " ・ 線は道路に沿って引いています（計算できなかった区間は直線です）" : " ・ 停留所を順番に直線で結んでいます") + estNote;
    state.sel = -1;
    /* Visible bus points for BOTH directions, in panel order
       (this direction first, then the opposite), honouring the
       direction toggle. Each bus is placed with its OWN pattern's
       road geometry, so opposite-direction buses sit on their own
       line (drawn blue on the map). */
    var dfNow = state.dirFilter || "both";
    var geomMain = geomFor(r), geomOpp = pair ? geomFor(pair) : null;
    var busPts = [];
    if(dfNow !== "opp") (est.buses || []).forEach(function(b){
      var ll = geomMain(b.gpos);
      busPts.push({ b: b, lat: ll[0], lng: ll[1], dir: "main", geom: geomMain });
    });
    if(pair && dfNow !== "main") (estOpp.buses || []).forEach(function(b){
      var ll2 = geomOpp(b.gpos);
      busPts.push({ b: b, lat: ll2[0], lng: ll2[1], dir: "opp", geom: geomOpp });
    });
    state.busPts = busPts;
    /* Trajectory specs for the smooth bus motion (see
       gmapAnimateBuses): timetable estimates ride the bridge's
       `ahead` waypoints from now; realtime buses (no waypoints —
       the feed names only the last passed stop) glide along the
       road from the pin's visible gpos to the reported stop.
       Either way the spec starts where the pin visibly is, so
       the 30-second re-mount is seamless. */
    var animSpecs = [];
    if(!gmapReducedMotion()){
      var animNow = Date.now();
      busPts.forEach(function(bp){
        var key = gmapBusKey(bp);
        var prev = prevSpecs ? prevSpecs[key] : null;
        var visual = (prev && animNow - prev.startAt < 90000) ? gmapSpecGpos(prev, animNow) : null;
        var spec = { key: key, geom: bp.geom, mountW: gmapWorld(bp.lat, bp.lng), startAt: animNow };
        if(bp.b.ahead && bp.b.ahead.length > 1){
          spec.pts = bp.b.ahead;
          spec.off = visual != null ? visual - bp.b.gpos : 0;
          if(Math.abs(spec.off) > 1.5) spec.off = 0;
        } else {
          /* Approach-information buses (Odakyu) sit ON
             the last passed stop and switch stop to stop with the
             data — no interpolation crawl between stops (user
             report 2026-12-14: 「百01の路線図バスが斜めに移動
             しててバグってる」; the vertical diagram snaps the
             same way). Other realtime buses keep gliding along
             the road geometry to the reported stop. */
          var approach = !!(bp.b.rt && bp.b.rt.approach);
          spec.from = (!approach && visual != null && Math.abs(visual - bp.b.gpos) <= 3) ? visual : bp.b.gpos;
          spec.to = bp.b.gpos;
          spec.dur = 25;
        }
        animSpecs.push(spec);
      });
    }
    state.busAnimSpecs = {};
    animSpecs.forEach(function(s){ state.busAnimSpecs[s.key] = s; });
    state.busAnimRouteId = r[0];
    showStop(-1);
    renderBusBox(est, estOpp);
    /* Keep an open tapped-bus popup glued to its bus across the
       30-second re-render (rebuilt from the fresh estimate; the
       popup vanishes when its bus is no longer en route). */
    if(state.selBus >= 0){
      if(busPts[state.selBus]){ state.lastTap = null; showBus(state.selBus); }
      else clearBusPopup();
    }
    if(list){
      list.innerHTML = r[5].map(function(s, i){
        return '<button type="button" class="gmap-stop-row" data-gmapstop="' + i + '">' +
          '<span class="gmap-stop-num">' + (i + 1) + "</span>" +
          '<span class="gmap-stop-name">' + esc(dispStopName(r, s[0])) + "</span>" +
          (i === 0 ? '<span class="gmap-stop-tag">始発</span>' : (i === r[5].length - 1 ? '<span class="gmap-stop-tag term">終点</span>' : "")) +
          "</button>";
      }).join("");
    }
    var wrap = document.querySelector(".gmap-mapwrap");
    var old = document.getElementById("gmapMapEl");
    var fb = document.getElementById("gmapFallback");
    var fbImg = document.getElementById("gmapFallbackImg");
    var fbNote = document.getElementById("gmapFallbackNote");
    if(!wrap || !old) return;
    /* Recover the live map's centre + zoom BEFORE its element is
       replaced, so the fresh mount below can start from the same
       view instead of re-fitting the whole route (see
       captureMapView). */
    captureMapView(old);
    var el = document.createElement("div");
    el.id = "gmapMapEl"; el.className = "gmap-map";
    wrap.replaceChild(el, old);
    state.map = null;
    if(fb) fb.style.display = "none";
    var isShin17 = r[0] === "50603_2";
    var onUnavailable = function(){
      state.map = null;
      state.mapRouteId = null;
      el.style.display = "none";
      if(fb){
        fb.style.display = "";
        if(fbImg) fbImg.style.display = isShin17 ? "" : "none";
        if(fbNote) fbNote.innerHTML = isShin17
          ? "この環境では地図コントロールを表示できないため、静止画で新17の線を表示しています。下の一覧で停留所の順番を表示しています。<br><a href=\"https://www.facebook.com/maps/attribution_terms\" target=\"_blank\" rel=\"noopener\">© OpenStreetMap contributors, Map Data Legal Notices</a>"
          : "この環境では地図コントロールを表示できないため、下の一覧で停留所の順番を表示しています。";
      }
    };
    /* Bus points for both directions were built above with
       geomFor() (each bus on its own pattern's road line) and
       already honour the direction toggle. */
    var busPts = state.busPts || [];
    if(!window.MapHelpers || !window.HatchMaps){ onUnavailable(); return; }
    var places = r[5].map(function(s){ return { label: dispStopName(r, s[0]), lat: s[1], lng: s[2] }; });
    /* Buses ride along as extra places AFTER the stops, so the
       stop indices the list and the pins share never shift. */
    busPts.forEach(function(bp){
      places.push({ label: bp.b.route + " " + bp.b.dest + "ゆき（" + (bp.b.rt ? "リアルタイム" : "推定") + "）", lat: bp.lat, lng: bp.lng, isBus: true, rt: !!bp.b.rt, opp: bp.dir === "opp" });
    });
    var coords = hasShape ? shape : r[5].map(function(s){ return [s[2], s[1]]; });
    /* Lines follow the direction toggle too: this direction in
       the operator colour, the opposite direction in blue (thin
       and translucent while both are shown, full weight when it
       is the only one shown). */
    var overlays = [];
    if(dfNow !== "opp"){
      overlays.push({
        id: "groute",
        data: { type: "FeatureCollection", features: [{ type: "Feature", geometry: { type: "LineString", coordinates: coords }, properties: {} }] },
        layers: [{ id: "groute-line", type: "line", source: "groute", paint: { "line-color": lineColor(r), "line-width": 4, "line-opacity": 0.9 } }]
      });
    }
    if(pair && dfNow !== "main"){
      var oppShape = SHAPES[pair[0]] ||
        (window.__roadShapeForStops && window.__roadShapeForStops(pair[5]));
      var oppCoords = (oppShape && oppShape.length > 1) ? oppShape : pair[5].map(function(s){ return [s[2], s[1]]; });
      overlays.push({
        id: "groute-opp",
        data: { type: "FeatureCollection", features: [{ type: "Feature", geometry: { type: "LineString", coordinates: oppCoords }, properties: {} }] },
        layers: [{ id: "groute-opp-line", type: "line", source: "groute-opp", paint: { "line-color": "#3aa7e8", "line-width": dfNow === "both" ? 3 : 4, "line-opacity": dfNow === "both" ? 0.55 : 0.9 } }]
      });
    }
    var opts = {
      places: places,
      baseStyle: "light",
      locale: "ja",
      marker: function(place, index, selected){
        if(place && place.isBus) return '<div class="pin-bus' + (place.opp ? " opp" : "") + (selected ? " sel" : "") + '" title="バスの位置（' + (place.rt ? "リアルタイム" : "時刻表からの推定") + '）"><span class="pin-bus-glide">' + GMAP_BUS_SVG + "</span></div>";
        return '<div class="pin' + (selected ? " pin--on" : "") + '">' + (index + 1) + "</div>";
      },
      onSelectPlace: function(index){
        if(index === null || index === undefined){
          /* A tap ON a marker also reaches the map control as a
             map click, which it reports as a deselect (null) —
             when that echo lands right after our own marker-tap
             handling (see the pointerup tap detector below), it
             must not instantly wipe the detail the tap just
             opened (bug fix 2026-12-09, user report: tapping a
             bus on the map showed nothing). A tap on genuinely
             empty map records no marker tap, so deselecting by
             tapping empty map keeps working. */
          if(state.markerTapAt && (Date.now() - state.markerTapAt) < 800) return;
          showStop(-1); clearBusPopup(); return;
        }
        if(index >= r[5].length){ showBus(index - r[5].length); return; }
        showStop(index);
        var row = document.querySelector('#gmapStopList .gmap-stop-row[data-gmapstop="' + index + '"]');
        if(row) row.scrollIntoView({ block: "nearest" });
      },
      overlays: overlays
    };
    /* Refresh mounts keep the user's view: hand the recovered
       centre + zoom to the new mount (a centred mount does not
       fit-bounds), so the 30-second refresh — and direction
       toggles — never yank the map back to the whole route. */
    if(state.savedView && state.savedView.routeId === r[0]){
      opts.center = { lat: state.savedView.lat, lng: state.savedView.lng };
      opts.zoom = state.savedView.zoom;
    }
    try {
      state.map = MapHelpers.mountMap(el, opts, onUnavailable);
      if(state.map) state.mapRouteId = r[0];
      /* Smooth bus motion: ride each pin along the road line on
         its trajectory until the next refresh re-mounts the map
         (see gmapAnimateBuses). */
      if(state.map && animSpecs.length) gmapAnimateBuses(el, animSpecs, r[5].map(function(s){ return [s[1], s[2]]; }));
    } catch(e){
      onUnavailable();
    }
  }
  /* Re-read the pattern/shape globals instead of trusting the
     snapshot taken when this script loaded: if registration or
     a shape asset landed after gmap.js ran, the stale snapshot
     drew the expressway patterns as straight stop-to-stop
     spokes (user report 2026-12-13: 「また地図バグって高速
     バス直線になってる」). Synthesised rows registered by the
     vertical diagram (syn_ ids) are kept across the refresh. */
  function refreshData(){
    var liveRoutes = mapPatterns((window.ODAKYU_GTFS_ROUTES || []).concat(window.TOEI_GTFS_ROUTES || []).concat(window.CATALOG_GTFS_ROUTES || []));
    if(liveRoutes.length > ROUTES.length){
      var synth = ROUTES.filter(function(r){ return String(r[0]).indexOf("syn_") === 0 && !isExpresswayPattern(r); });
      ROUTES = liveRoutes;
      synth.forEach(function(r){
        for(var i = 0; i < ROUTES.length; i++) if(ROUTES[i][0] === r[0]) return;
        ROUTES.push(r);
      });
    }
    var liveShapes = Object.assign({}, window.ROUTE_SHAPES || {}, window.CATALOG_SHAPES || {});
    if(Object.keys(liveShapes).length > Object.keys(SHAPES).length) SHAPES = liveShapes;
  }
  function render(){
    refreshData();
    if(state.view === "route") renderRoute();
    else renderList();
  }
  function gmapOpenList(q, shinOnly){
    state.view = "list";
    state.q = q || "";
    state.shinOnly = !!shinOnly;
    state.route = null;
    clearBusPopup();
    document.documentElement.classList.add("gmap-on");
    render();
    window.scrollTo(0, 0);
  }
  function gmapOpenRoute(routeId, keepDir){
    refreshData();
    for(var i = 0; i < ROUTES.length; i++){
      if(ROUTES[i][0] === routeId){
        state.view = "route";
        state.route = ROUTES[i];
        if(!keepDir){ state.dirFilter = "both"; clearBusPopup(); }
        document.documentElement.classList.add("gmap-on");
        render();
        window.scrollTo(0, 0);
        return;
      }
    }
  }
  /* Jump target for the route map search （路線図）: open this
     view directly at one GTFS route pattern. */
  window.__gmapOpenRouteIdReal = window.__gmapOpenRouteId = gmapOpenRoute;
  /* Register a pattern synthesised by the vertical route diagram
     for a direction no feed covers (see rmapGmapSynth), so the
     map jump from that diagram opens it like any feed pattern.
     Registered once per id; the line is the stop-to-stop line
     until build-time road geometry exists for the route. */
  window.__gmapRegisterRoute = function(row){
    if(!row || !row[0]) return;
    /* Expressway patterns stay deleted even when synthesised
       (see isExpresswayPattern above). */
    if(isExpresswayPattern(row)) return;
    for(var i = 0; i < ROUTES.length; i++) if(ROUTES[i][0] === row[0]) return;
    ROUTES.push(row);
  };
  window.__gmapRestoreReal = window.__gmapRestore = function(part){
    var p = String(part || "");
    if(p.indexOf("route:") === 0){
      var rp = p.slice(6).split(":");
      state.dirFilter = (rp[1] === "main" || rp[1] === "opp") ? rp[1] : "both";
      gmapOpenRoute(rp[0], true);
      return;
    }
    if(p === "shin"){ gmapOpenList("", true); return; }
    if(p.indexOf("list:") === 0){ gmapOpenList(decodeURIComponent(p.slice(5)), false); return; }
    gmapOpenList("", false);
  };
  function gmapClear(){
    var inp = document.getElementById("gmapInput");
    if(inp) inp.value = "";
    document.documentElement.classList.remove("gmap-on");
  }
  var form = document.getElementById("gmapForm");
  var inp = document.getElementById("gmapInput");
  if(form) form.addEventListener("submit", function(e){
    e.preventDefault();
    gmapOpenList(inp ? inp.value.trim() : "", false);
  });
  var shinBtn = document.getElementById("gmapShinBtn");
  if(shinBtn) shinBtn.addEventListener("click", function(){ gmapOpenList("", true); });
  var closeBtn = document.getElementById("gmapCloseBtn");
  if(closeBtn) closeBtn.addEventListener("click", gmapClear);
  var backListBtn = document.getElementById("gmapBackListBtn");
  if(backListBtn) backListBtn.addEventListener("click", function(){
    state.view = "list";
    state.route = null;
    render();
    window.scrollTo(0, 0);
  });
  var routeList = document.getElementById("gmapRouteList");
  if(routeList) routeList.addEventListener("click", function(e){
    var b = e.target && e.target.closest ? e.target.closest("[data-gmaproute]") : null;
    if(b) gmapOpenRoute(b.getAttribute("data-gmaproute"));
  });
  var stopList = document.getElementById("gmapStopList");
  if(stopList) stopList.addEventListener("click", function(e){
    var row = e.target && e.target.closest ? e.target.closest("[data-gmapstop]") : null;
    if(!row) return;
    var i = parseInt(row.getAttribute("data-gmapstop"), 10);
    showStop(i);
    if(state.map && typeof state.map.selectPlace === "function"){
      try { state.map.selectPlace(i); } catch(err){}
    }
    var det = document.getElementById("gmapDetail");
    if(det) det.scrollIntoView({ block: "nearest" });
  });
  var busBox = document.getElementById("gmapBusBox");
  if(busBox) busBox.addEventListener("click", function(e){
    var dirBtn = e.target && e.target.closest ? e.target.closest("[data-gmapdir]") : null;
    if(dirBtn && state.route){
      state.dirFilter = dirBtn.getAttribute("data-gmapdir") || "both";
      renderRoute();
      return;
    }
    var row = e.target && e.target.closest ? e.target.closest("[data-gmapbus]") : null;
    if(!row || !state.route) return;
    var j = parseInt(row.getAttribute("data-gmapbus"), 10);
    state.lastTap = null;
    showBus(j);
    if(state.map && typeof state.map.selectPlace === "function" && state.busPts && state.busPts[j]){
      try { state.map.selectPlace(state.route[5].length + j); } catch(err){}
    }
    /* The detail is the small popup ON the map now: bring the
       map (with the popup) into view, not a panel under it. */
    var wrapEl = document.querySelector(".gmap-mapwrap");
    if(wrapEl) wrapEl.scrollIntoView({ block: "nearest" });
  });
  /* Remember where on the map the user just tapped, so the bus
     popup can anchor right next to the tapped pin. */
  var gmapWrapEl = document.querySelector(".gmap-mapwrap");
  /* Which place a map marker stands for, by its position among
     the map element's markers (the control creates one marker
     per place, in places order: stops first, then buses). */
  function markerIndexFromEvent(e){
    var t = e.target;
    if(!t || !t.closest) return -1;
    var mk = t.closest(".maplibregl-marker");
    if(!mk) return -1;
    var mapEl = document.getElementById("gmapMapEl");
    if(!mapEl || !mapEl.contains(mk)) return -1;
    var all = mapEl.querySelectorAll(".maplibregl-marker");
    for(var i = 0; i < all.length; i++) if(all[i] === mk) return i;
    return -1;
  }
  var tapDownInfo = null;
  if(gmapWrapEl){
    gmapWrapEl.addEventListener("pointerdown", function(e){
      var r = gmapWrapEl.getBoundingClientRect();
      state.lastTap = { x: e.clientX - r.left, y: e.clientY - r.top, t: Date.now() };
      tapDownInfo = { x: e.clientX, y: e.clientY, idx: markerIndexFromEvent(e) };
    }, true);
    /* Tapped-bus detail, second path (bug fix 2026-12-09, user
       report: tapping a bus on the map showed no detail in
       place): the map control's own marker-click reporting is
       not the only thing that has to go right for the popup to
       appear — the same tap is ALSO delivered to the control as
       a map click, whose deselect report can land a moment
       later and wipe the detail again. So a genuine tap on a
       marker (press + release on the same marker, barely
       moved — a drag/pan starting on a pin does not count) is
       handled HERE, on the wrap, in the capture phase before
       the control sees the release: buses open the small popup
       via showBus, stops select via showStop, exactly like the
       control's own report does when it works. Both paths
       running is harmless (the handlers are idempotent), and
       state.markerTapAt tells the deselect report in
       onSelectPlace to stand down for this tap (see there). */
    gmapWrapEl.addEventListener("pointerup", function(e){
      if(!tapDownInfo) return;
      var down = tapDownInfo;
      tapDownInfo = null;
      if(down.idx < 0 || !state.route) return;
      var dx = e.clientX - down.x, dy = e.clientY - down.y;
      if(dx * dx + dy * dy > 144) return;
      if(markerIndexFromEvent(e) !== down.idx) return;
      state.markerTapAt = Date.now();
      var nStops = state.route[5].length;
      if(down.idx >= nStops){
        showBus(down.idx - nStops);
      } else {
        showStop(down.idx);
        var row = document.querySelector('#gmapStopList .gmap-stop-row[data-gmapstop="' + down.idx + '"]');
        if(row) row.scrollIntoView({ block: "nearest" });
      }
    }, true);
  }
  /* Popup controls: close / per-stop times / ride monitor —
     mirroring the vertical diagram's popup buttons. */
  var gmapPopEl = document.getElementById("gmapBusPopup");
  if(gmapPopEl) gmapPopEl.addEventListener("click", function(e){
    var t = e.target;
    if(!t || !t.closest) return;
    if(t.closest("[data-gmapbusclose]")){ clearBusPopup(); return; }
    if(t.closest("[data-gmapbustimes]")){
      state.busTimesOpen = !state.busTimesOpen;
      if(state.selBus >= 0) showBus(state.selBus);
      return;
    }
    var rideBtn = t.closest("[data-gmapbusride]");
    if(rideBtn){
      var j = parseInt(rideBtn.getAttribute("data-gmapbusride"), 10);
      var bp = state.busPts && state.busPts[j];
      if(bp && window.__gmapStartRide && window.__gmapStartRide(bp.b)) clearBusPopup();
      return;
    }
  });
  /* Keep the estimated positions fresh while a route is open —
     the same 30-second cadence as the vertical route diagram. */
  setInterval(function(){
    if(state.view === "route" && state.route && document.documentElement.classList.contains("gmap-on")) renderRoute();
  }, 30000);
  /* When a realtime fetch lands (Toei / Yokohama / Kawasaki /
     Seibu / Keio via the relay, Odakyu approach information,
     all Odakyu routes), re-render at once instead of waiting for
     the 30-second tick (the fetch itself is throttled, and
     renderRoute does not fetch synchronously, so this cannot
     loop). */
  window.addEventListener("rt-update", function(){
    if(state.view !== "route" || !state.route ||
       !document.documentElement.classList.contains("gmap-on")) return;
    var op = state.route[6] || "";
    if(op.indexOf("都営") >= 0 || op.indexOf("横浜市営バス") >= 0 ||
       op.indexOf("川崎市バス") >= 0 || op.indexOf("西武バス") >= 0 ||
       op.indexOf("京王バス") >= 0 ||
       op.indexOf("小田急バス") >= 0) renderRoute();
  });
})();
