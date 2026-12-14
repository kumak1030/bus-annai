/* ===== Bus stop pole map （バス停マップ) =====
   Geographic map of the ODPT bus stop pole dataset
   (assets/busstop-poles.js — generated from the ODPT pole
   datasets (5 operators) plus busstop_pole_odakyu_real.json
   (小田急バス, 実ポール2,006件・GTFSの親駅ダミーを除く),
   trimmed to the fields the map needs:
   stop name, reading (kana), latitude, longitude, pole number,
   operator; 小田急バス rows carry the pole number from the
   pole ID suffix (のりば番号) in r[4], so the detail panel and
   the list show 「のりば N」 for Odakyu too (kana stays empty
   in the source data). Rows are
   [name, kana, lat, lon, poleNo, opIndex] and
   window.POLE_OPS maps opIndex to the operator name.
   Open/close mirrors the route map: html.pmap-on shows
   #poleMapView; the universal back watcher restores the view via
   window.__pmapSig / window.__pmapRestore. When the map control
   cannot run (sandboxed viewer), onUnavailable swaps in the
   stored static map image (near mode) plus the same stop list. */
(function(){
  "use strict";
  var OPS = (window.POLE_OPS || []).slice();
  var DATA = (window.POLE_DATA || []).slice();
  /* 川崎市バス supplement (user request 2026-12-10): the ODPT pole
     dataset has no 川崎市バス rows, so city-only stops （長沢中学校下
     etc.) never appeared on this map and the board's 「バス停の位置」
     fell back to an external search. Every stop of every collected
     pattern whose operator includes 川崎市バス (assets/
     catalog-patterns.js, loaded above) is added once, at the median
     of its pattern coordinates — a representative position, not a
     surveyed pole — and marked r[6] === "rep" so the list and the
     detail panel label it 代表位置. The reading comes from the main
     script's STOP_YOMI via window.__stopYomi, converted to katakana
     to match the pole rows (kana search compares in katakana);
     stops STOP_YOMI does not cover borrow the reading of a
     same-named pole row when one exists. */
  (function(){
    var pats = window.CATALOG_GTFS_ROUTES || [];
    var byName = {}, order = [];
    pats.forEach(function(g){
      if(!g || !g[5] || String(g[6] || "").indexOf("川崎市バス") < 0) return;
      g[5].forEach(function(st){
        if(!st || !st[0] || typeof st[1] !== "number" || typeof st[2] !== "number") return;
        /* 蔵敷 operator split (2026-12-13): catalogue patterns spell
           the city stops 蔵敷（宮前区） / 蔵敷 / 蔵敷［浄水場通り］;
           the representative rows carry the split display names. */
        var nm = st[0];
        if(nm === "蔵敷" || nm === "蔵敷（宮前区）") nm = "蔵敷（市バス）";
        else if(nm === "蔵敷［浄水場通り］" || nm === "蔵敷［浄水場通り］（神奈川県）")
          nm = "蔵敷［浄水場通り］（市バス）";
        if(!byName[nm]){ byName[nm] = []; order.push(nm); }
        byName[nm].push(st);
      });
    });
    if(!order.length) return;
    var opIdx = OPS.indexOf("川崎市バス");
    if(opIdx < 0){ OPS.push("川崎市バス"); opIdx = OPS.length - 1; }
    function median(a){
      a.sort(function(x, y){ return x - y; });
      var m = a.length >> 1;
      return a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2;
    }
    function kata(t){
      return String(t || "").replace(/[\u3041-\u3096]/g, function(c){
        return String.fromCharCode(c.charCodeAt(0) + 0x60);
      });
    }
    var poleKana = {};
    DATA.forEach(function(r){ if(r[1] && !poleKana[r[0]]) poleKana[r[0]] = r[1]; });
    order.forEach(function(name){
      var pts = byName[name];
      var lat = median(pts.map(function(st){ return st[1]; }));
      var lng = median(pts.map(function(st){ return st[2]; }));
      var kana = window.__stopYomi ? kata(window.__stopYomi(name)) : "";
      if(!kana){
        var core = name.replace(/[（(][^）)]*[）)]/g, "").replace(/〔[^〕]*〕/g, "");
        kana = kata(poleKana[name] || poleKana[core] || "");
      }
      DATA.push([name, kana, Math.round(lat * 1e5) / 1e5, Math.round(lng * 1e5) / 1e5, "", opIdx, "rep"]);
    });
  })();
  /* Reference point for 近くのバス停: the 新百合ヶ丘駅 pole in the
     dataset itself (Tokyu Bus pole at the station). */
  var STATION_CENTER = { lat: 35.60296, lng: 139.50754 };
  var MAXP = 50;
  var state = { mode: "near", q: "", op: -1, heat: false, rows: [], sel: -1, map: null, heatCache: {}, center: null, gpsMsg: "", boardJump: null };
  window.__pmapSig = "near:-1:";
  /* Last device position obtained in this page session (kept in
     memory only, so the back watcher can restore the 現在地 mode
     without asking for permission again). */
  window.__pmapGps = null;

  function esc(s){
    return String(s == null ? "" : s).replace(/[&<>"']/g, function(c){
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function kanaHtml(name, kana){
    return esc(kana == null ? "" : String(kana));
  }
  function normKana(s){
    return String(s || "").replace(/[\u3041-\u3096]/g, function(c){
      return String.fromCharCode(c.charCodeAt(0) + 0x60);
    }).replace(/[\s\u3000・]/g, "");
  }
  function distFrom(lat, lng, c){
    var R = 6371000, p1 = c.lat * Math.PI / 180, p2 = lat * Math.PI / 180;
    var dp = (lat - c.lat) * Math.PI / 180, dl = (lng - c.lng) * Math.PI / 180;
    var x = Math.sin(dp / 2) * Math.sin(dp / 2) + Math.cos(p1) * Math.cos(p2) * Math.sin(dl / 2) * Math.sin(dl / 2);
    return 2 * R * Math.asin(Math.sqrt(x));
  }
  function centerFor(){
    return (state.mode === "gps" && state.center) ? state.center : STATION_CENTER;
  }
  function fmtDist(m){
    if(m < 1000) return "約" + Math.max(10, Math.round(m / 10) * 10) + "m";
    return "約" + (m / 1000).toFixed(1) + "km";
  }
  function searchRows(q, op){
    var nq = normKana(q);
    var hits = [];
    for(var i = 0; i < DATA.length; i++){
      var r = DATA[i];
      if(op >= 0 && r[5] !== op) continue;
      var rank = -1;
      if(r[0].indexOf(q) === 0) rank = 0;
      else if(r[0].indexOf(q) >= 0) rank = 1;
      else if(nq && r[1].indexOf(nq) === 0) rank = 2;
      else if(nq && r[1].indexOf(nq) >= 0) rank = 3;
      if(rank >= 0) hits.push({ r: r, rank: rank, d: 0 });
    }
    hits.sort(function(a, b){ return a.rank - b.rank || a.r[0].length - b.r[0].length || (a.r[0] < b.r[0] ? -1 : 1); });
    return hits;
  }
  function nearRows(op){
    var c = centerFor();
    var hits = [];
    for(var i = 0; i < DATA.length; i++){
      var r = DATA[i];
      if(op >= 0 && r[5] !== op) continue;
      hits.push({ r: r, rank: 0, d: distFrom(r[2], r[3], c) });
    }
    hits.sort(function(a, b){ return a.d - b.d; });
    return hits.slice(0, 40);
  }
  function heatGeo(op){
    if(state.heatCache[op]) return state.heatCache[op];
    var feats = [];
    for(var i = 0; i < DATA.length; i++){
      var r = DATA[i];
      if(op >= 0 && r[5] !== op) continue;
      feats.push({ type: "Feature", geometry: { type: "Point", coordinates: [r[3], r[2]] }, properties: {} });
    }
    var gj = { type: "FeatureCollection", features: feats };
    state.heatCache[op] = gj;
    return gj;
  }
  function sigNow(){
    return state.mode + ":" + state.op + ":" + (state.mode === "search" ? state.q : "");
  }
  function renderOps(){
    var box = document.getElementById("pmapOps");
    if(!box) return;
    var html = '<button type="button" class="pmap-op-chip' + (state.op === -1 ? " active" : "") + '" data-pmapop="-1">すべて</button>';
    OPS.forEach(function(name, i){
      html += '<button type="button" class="pmap-op-chip' + (state.op === i ? " active" : "") + '" data-pmapop="' + i + '">' + esc(name) + "</button>";
    });
    box.innerHTML = html;
  }
  function showDetail(i){
    var det = document.getElementById("pmapDetail");
    var rowsEls = document.querySelectorAll("#pmapList .pmap-row");
    rowsEls.forEach(function(el, j){ el.classList.toggle("map-selected", j === i); });
    state.sel = i;
    if(!det) return;
    if(i < 0 || !state.rows[i]){ det.style.display = "none"; det.innerHTML = ""; state.boardJump = null; return; }
    var r = state.rows[i].r;
    var place = { label: r[0], lat: r[2], lng: r[3] };
    var openUrl = (window.MapHelpers && MapHelpers.mapsSearchUrl) ? MapHelpers.mapsSearchUrl(place) : null;
    var dirUrl = (window.MapHelpers && MapHelpers.mapsDirectionsUrl) ? MapHelpers.mapsDirectionsUrl(place) : null;
    /* Departure-board jump (user request 2026-12-08): only for
       stops the board actually covers — the main script resolves
       the pole name via window.__boardJumpForName; no resolution,
       no button. */
    var boardJump = (window.__boardJumpForName) ? window.__boardJumpForName(r[0], r[2], r[3], OPS[r[5]] || "") : null;
    state.boardJump = boardJump;
    det.innerHTML =
      '<div class="pmap-detail-kana">' + kanaHtml(r[0], r[1] || "") + "</div>" +
      '<div class="pmap-detail-name">' + esc(r[0]) + "</div>" +
      '<div class="pmap-detail-meta">' + esc(OPS[r[5]] || "") + (r[4] ? " ・ のりば " + esc(r[4]) : "") + (r[6] === "rep" ? " ・ 代表位置" : "") +
      (state.mode === "gps" && state.rows[i] ? "<br>現在地から " + fmtDist(state.rows[i].d) : (state.mode === "near" && state.rows[i] ? "<br>新百合ヶ丘駅から " + fmtDist(state.rows[i].d) : "")) +
      "<br>緯度 " + r[2].toFixed(5) + " / 経度 " + r[3].toFixed(5) +
      (r[6] === "rep" ? "<br>路線図データの停留所位置です。実際ののりば位置とは少しずれることがあります。" : "") + "</div>" +
      '<div class="pmap-detail-links">' +
      (boardJump ? '<button type="button" class="pmap-link-board" data-pmapboard="1">' + esc(boardJump.name || r[0]) + " の時刻表を見る</button>" : "") +
      (openUrl ? '<a class="pmap-link-open" href="' + esc(openUrl) + '" target="_blank" rel="noopener">Googleマップで開く</a>' : "") +
      (dirUrl ? '<a class="pmap-link-dir" href="' + esc(dirUrl) + '" target="_blank" rel="noopener">ここへの経路</a>' : "") +
      "</div>";
    det.style.display = "";
  }
  function render(){
    window.__pmapSig = sigNow();
    renderOps();
    var heatBtn = document.getElementById("pmapHeatBtn");
    if(heatBtn){ heatBtn.classList.toggle("active", state.heat); heatBtn.setAttribute("aria-pressed", state.heat ? "true" : "false"); }
    var title = document.getElementById("pmapViewTitle");
    var count = document.getElementById("pmapViewCount");
    var list = document.getElementById("pmapList");
    var all = state.mode === "search" ? searchRows(state.q, state.op) : nearRows(state.op);
    var total = all.length;
    state.rows = all.slice(0, MAXP);
    state.sel = -1;
    showDetail(-1);
    if(title) title.textContent = state.mode === "search" ? "「" + state.q + "」のバス停" : (state.mode === "gps" ? "現在地の近くのバス停" : "新百合ヶ丘駅の近くのバス停");
    var mStation = document.getElementById("pmapModeStation");
    var mGps = document.getElementById("pmapModeGps");
    if(mStation) mStation.classList.toggle("active", state.mode === "near");
    if(mGps) mGps.classList.toggle("active", state.mode === "gps");
    var gMsg = document.getElementById("pmapGpsMsg");
    if(gMsg){
      /* Progress bar while the position is being fetched (user
         request 2026-12-15); other messages stay plain text. */
      if(state.gpsMsg === "現在地を取得中…" && window.__waitBarHtml)
        gMsg.innerHTML = state.gpsMsg + window.__waitBarHtml();
      else
        gMsg.textContent = state.gpsMsg || "";
    }
    if(count){
      count.textContent = !DATA.length ? "バス停データを読み込めませんでした" :
        total === 0 ? "見つかりませんでした" :
        "全" + total + "件中 " + state.rows.length + "件のポールを表示中（収録データ全" + DATA.length.toLocaleString("ja-JP") + "件）";
    }
    if(list){
      if(!state.rows.length){
        list.innerHTML = '<div class="pmap-msg">該当するバス停が見つかりませんでした。バス停名や読みを変えて試してください。</div>';
      } else {
        list.innerHTML = state.rows.map(function(h, i){
          var r = h.r;
          return '<button type="button" class="pmap-row" data-pmaprow="' + i + '">' +
            '<span class="pmap-row-num">' + (i + 1) + "</span>" +
            '<span class="pmap-row-main"><span class="pmap-row-name">' + esc(r[0]) + "</span>" +
            (r[1] ? ' <span class="pmap-row-kana">' + kanaHtml(r[0], r[1]) + "</span>" : "") +
            '<span class="pmap-row-sub">' + esc(OPS[r[5]] || "") + (r[4] ? " ・ のりば " + esc(r[4]) : "") + (r[6] === "rep" ? " ・ 代表位置" : "") + "</span></span>" +
            (state.mode !== "search" ? '<span class="pmap-row-dist">' + fmtDist(h.d) + "</span>" : "") +
            "</button>";
        }).join("");
      }
    }
    /* Fresh map container on every render: the control mounts
       once per container. */
    var wrap = document.querySelector(".pmap-mapwrap");
    var old = document.getElementById("poleMapEl");
    var fb = document.getElementById("poleMapFallback");
    var fbImg = document.getElementById("poleMapFallbackImg");
    if(!wrap || !old) return;
    var el = document.createElement("div");
    el.id = "poleMapEl"; el.className = "pmap-map";
    wrap.replaceChild(el, old);
    state.map = null;
    if(fb) fb.style.display = "none";
    el.style.display = state.rows.length ? "" : "none";
    if(!state.rows.length) return;
    var places = state.rows.map(function(h){ return { label: h.r[0], lat: h.r[2], lng: h.r[3] }; });
    /* In GPS mode the device's own position rides along as an
       extra first place with a blue-dot marker; row indices shift
       by that offset everywhere the map and the list talk. */
    var meOffset = 0;
    if(state.mode === "gps" && state.center){
      places.unshift({ label: "現在地", lat: state.center.lat, lng: state.center.lng, isMe: true });
      meOffset = 1;
    }
    state.meOffset = meOffset;
    var fbNote = document.getElementById("pmapFallbackNote");
    var onUnavailable = function(){
      state.map = null;
      el.style.display = "none";
      if(fb){
        fb.style.display = "";
        if(fbImg) fbImg.style.display = state.mode === "near" ? "" : "none";
        if(fbNote) fbNote.innerHTML = state.mode === "gps"
          ? "この環境では地図コントロールを表示できないため、下の一覧で現在地に近いバス停を表示しています。"
          : "この環境では地図コントロールを表示できないため、地図は静止画（新百合ヶ丘駅周辺）で、下の一覧でバス停を表示しています。<br><a href=\"https://www.facebook.com/maps/attribution_terms\" target=\"_blank\" rel=\"noopener\">© OpenStreetMap contributors, Map Data Legal Notices</a>";
      }
    };
    if(!window.MapHelpers || !window.HatchMaps){ onUnavailable(); return; }
    var opts = {
      places: places,
      baseStyle: state.heat ? "grayscale" : "light",
      locale: "ja",
      marker: function(place, index, selected){
        if(place && place.isMe) return '<div class="pin-me" title="現在地"></div>';
        return '<div class="pin' + (selected ? " pin--on" : "") + '">' + (index - meOffset + 1) + "</div>";
      },
      onSelectPlace: function(index){
        if(index === null || index === undefined){ showDetail(-1); return; }
        var ri = index - meOffset;
        if(ri < 0){ showDetail(-1); return; }
        showDetail(ri);
        var row = document.querySelector('#pmapList .pmap-row[data-pmaprow="' + ri + '"]');
        if(row) row.scrollIntoView({ block: "nearest" });
      }
    };
    if(state.heat){
      opts.overlays = [MapHelpers.heatmapOverlay("poles", heatGeo(state.op), [0, "rgba(58,167,232,0)", 0.35, "rgba(58,167,232,0.55)", 0.65, "rgba(245,166,35,0.75)", 1, "rgba(230,0,18,0.9)"], 22)];
    }
    try {
      state.map = MapHelpers.mountMap(el, opts, onUnavailable);
    } catch(e){
      onUnavailable();
    }
  }
  function pmapOpen(mode, q, op){
    state.mode = mode;
    state.q = q || "";
    if(typeof op === "number") state.op = op;
    document.documentElement.classList.add("pmap-on");
    render();
    window.scrollTo(0, 0);
  }
  /* Open this map focused on ONE named stop (user request
     2026-12-08 — the departure board's 「バス停の位置」 button).
     Board stop names and pole names differ in spelling
     （東百合丘四丁目 vs 東百合ヶ丘四丁目, 溝口駅南口 vs
     溝の口駅南口, 柿生駅前(南口) vs 柿生駅南口）, so matching is
     done on a normalised name (ヶ/ケ丘→丘, ヶ→ケ, の removed,
     parenthetical suffixes stripped), exact first, then
     prefix/containment. 川崎市バス stops resolve through the
     representative rows synthesized above. Returns false when no
     row matches at all, so the caller can fall back to an
     external map search. */
  function normStopName(s){
    return String(s == null ? "" : s)
      .replace(/[（(][^）)]*[）)]/g, "")
      .replace(/[ヶケ]丘/g, "丘")
      .replace(/ヶ/g, "ケ")
      .replace(/の/g, "")
      .replace(/[\s　]/g, "");
  }
  window.__pmapOpenStopReal = window.__pmapOpenStop = function(name){
    var target = normStopName(name);
    if(!target || !DATA.length) return false;
    var best = null, bestRank = 99, bestDiff = Infinity;
    for(var i = 0; i < DATA.length; i++){
      var pn = normStopName(DATA[i][0]);
      var rank = -1;
      if(pn === target) rank = 0;
      else if(pn.indexOf(target) === 0 || target.indexOf(pn) === 0) rank = 1;
      else if(pn.indexOf(target) >= 0 || target.indexOf(pn) >= 0) rank = 2;
      if(rank < 0) continue;
      var diff = Math.abs(pn.length - target.length);
      if(rank < bestRank || (rank === bestRank && diff < bestDiff)){ bestRank = rank; bestDiff = diff; best = DATA[i]; }
    }
    if(!best) return false;
    state.mode = "search";
    state.q = best[0];
    state.op = -1;
    state.gpsMsg = "";
    document.documentElement.classList.add("pmap-on");
    render();
    var idx = -1;
    for(var j = 0; j < state.rows.length; j++){ if(state.rows[j].r[0] === best[0]){ idx = j; break; } }
    if(idx >= 0){
      showDetail(idx);
      if(state.map && typeof state.map.selectPlace === "function"){
        try { state.map.selectPlace(idx + (state.meOffset || 0)); } catch(err){}
      }
    }
    window.scrollTo(0, 0);
    return true;
  };
  /* 現在地から探す: ask the browser for the device position, then
     open (or re-render) the map in "gps" mode centred on it. Any
     failure lands on the station view with the reason shown, so
     the button never dead-ends. */
  function pmapOpenGps(){
    var barBtn = document.getElementById("pmapGpsBtn");
    if(!navigator.geolocation){
      state.gpsMsg = "この端末・ブラウザでは現在地を取得できません。新百合ヶ丘駅の近くのバス停を表示しています。";
      pmapOpen("near", "", state.op);
      return;
    }
    if(barBtn){ barBtn.disabled = true; barBtn.textContent = "現在地を取得中…"; }
    state.gpsMsg = "現在地を取得中…";
    if(window.__waitTop) window.__waitTop.start("gps");
    if(document.documentElement.classList.contains("pmap-on")) render();
    navigator.geolocation.getCurrentPosition(function(pos){
      if(window.__waitTop) window.__waitTop.done("gps");
      if(barBtn){ barBtn.disabled = false; barBtn.textContent = "現在地から近くのバス停を探す"; }
      state.center = { lat: pos.coords.latitude, lng: pos.coords.longitude };
      window.__pmapGps = state.center;
      state.gpsMsg = "";
      pmapOpen("gps", "", state.op);
    }, function(){
      if(window.__waitTop) window.__waitTop.done("gps");
      if(barBtn){ barBtn.disabled = false; barBtn.textContent = "現在地から近くのバス停を探す"; }
      state.gpsMsg = "現在地を取得できませんでした（位置情報の許可が必要です）。新百合ヶ丘駅の近くのバス停を表示しています。";
      pmapOpen("near", "", state.op);
    }, { enableHighAccuracy: true, timeout: 12000, maximumAge: 60000 });
  }
  window.__pmapRestoreReal = window.__pmapRestore = function(part){
    var p = String(part || "").split(":");
    var mode = p[0] === "search" ? "search" : (p[0] === "gps" ? "gps" : "near");
    var op = parseInt(p[1], 10);
    if(mode === "gps"){
      if(window.__pmapGps){ state.center = window.__pmapGps; }
      else mode = "near";
    }
    pmapOpen(mode, p.slice(2).join(":"), isNaN(op) ? -1 : op);
  };
  function pmapClear(){
    var inp = document.getElementById("pmapInput");
    if(inp) inp.value = "";
    document.documentElement.classList.remove("pmap-on");
  }
  var form = document.getElementById("pmapForm");
  var inp = document.getElementById("pmapInput");
  if(form) form.addEventListener("submit", function(e){
    e.preventDefault();
    var q = inp ? inp.value.trim() : "";
    if(q) pmapOpen("search", q, state.op);
    else pmapOpen("near", "", state.op);
  });
  var nearBtn = document.getElementById("pmapNearBtn");
  if(nearBtn) nearBtn.addEventListener("click", function(){ state.gpsMsg = ""; pmapOpen("near", "", state.op); });
  var gpsBtn = document.getElementById("pmapGpsBtn");
  if(gpsBtn) gpsBtn.addEventListener("click", pmapOpenGps);
  var modeStation = document.getElementById("pmapModeStation");
  if(modeStation) modeStation.addEventListener("click", function(){ state.gpsMsg = ""; pmapOpen("near", "", state.op); });
  var modeGps = document.getElementById("pmapModeGps");
  if(modeGps) modeGps.addEventListener("click", function(){
    if(state.center) pmapOpen("gps", "", state.op);
    else pmapOpenGps();
  });
  var closeBtn = document.getElementById("pmapCloseBtn");
  if(closeBtn) closeBtn.addEventListener("click", pmapClear);
  var opsBox = document.getElementById("pmapOps");
  if(opsBox) opsBox.addEventListener("click", function(e){
    var b = e.target && e.target.closest ? e.target.closest("[data-pmapop]") : null;
    if(!b) return;
    state.op = parseInt(b.getAttribute("data-pmapop"), 10);
    render();
  });
  var heatBtn = document.getElementById("pmapHeatBtn");
  if(heatBtn) heatBtn.addEventListener("click", function(){
    state.heat = !state.heat;
    render();
  });
  var detBox = document.getElementById("pmapDetail");
  if(detBox) detBox.addEventListener("click", function(e){
    var b = e.target && e.target.closest ? e.target.closest("[data-pmapboard]") : null;
    if(!b || !state.boardJump) return;
    var jt = state.boardJump;
    document.documentElement.classList.remove("pmap-on");
    if(window.__openBoardJump) window.__openBoardJump(jt);
  });
  var list = document.getElementById("pmapList");
  if(list) list.addEventListener("click", function(e){
    var row = e.target && e.target.closest ? e.target.closest("[data-pmaprow]") : null;
    if(!row) return;
    var i = parseInt(row.getAttribute("data-pmaprow"), 10);
    showDetail(i);
    if(state.map && typeof state.map.selectPlace === "function"){
      try { state.map.selectPlace(i + (state.meOffset || 0)); } catch(err){}
    }
    var det = document.getElementById("pmapDetail");
    if(det) det.scrollIntoView({ block: "nearest" });
  });
})();
