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
   Operators the pole dataset does not carry （京王バス,
   国際興業バス, 東京BRT, 臨港バス, 京急バス and the rest) are
   supplemented below from official coordinates only: the
   GTFS feed stops in assets/gtfs-routes.js and the baked
   assets/stop-locations.js (MLIT P11-22 / operator official
   stop pages), marked r[6] === "rep" （代表位置）.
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
        if(nm === "新百合丘駅前") nm = "新百合ヶ丘駅";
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
  /* All-operator supplement (user request 2026-12-19:
     位置データがないバス停全部に対応。推測で座標を作らない).
     Two official sources, both loaded above in the map group:
     assets/stop-locations.js (MLIT 国土数値情報 P11-22 points
     matched by name + pattern proximity, plus Tokyo BRT
     official stop-page poles — see
     ~/workspace/bus_app/build_stop_locations.py) and every
     GTFS feed stop in assets/gtfs-routes.js that carries
     official coordinates （京王バス / 川崎鶴見臨港バス /
     京急バス etc. were already in the app for timetables but
     never reached this map). A row is skipped when the same
     operator already has a row of the same normalised name
     within 300 m, so surveyed poles stay the rows shown for
     the six pole operators and no stop is duplicated.
     Readings come from the feed where present, else STOP_YOMI. */
  (function(){
    function kata2(t){
      return String(t || "").replace(/[\u3041-\u3096]/g, function(c){
        return String.fromCharCode(c.charCodeAt(0) + 0x60);
      });
    }
    function normName(s){
      /* Nested parentheticals （都営ポール名 本町三丁目(ほん
         ちょうさんちょうめ（なかのく）)) strip innermost-first
         until stable, or the row never matches its board stop. */
      var t = String(s == null ? "" : s), prev;
      do { prev = t; t = t.replace(/[（(][^（()）]*[）)]/g, ""); } while(t !== prev);
      return t
        .replace(/〔[^〕]*〕/g, "")
        .replace(/[ヶケ]丘/g, "丘")
        .replace(/ヶ/g, "ケ")
        .replace(/の/g, "")
        .replace(/[\s　]/g, "")
        .replace(/[Ａ-Ｚａ-ｚ０-９]/g, function(c){
          return String.fromCharCode(c.charCodeAt(0) - 0xFEE0);
        })
        .toLowerCase();
    }
    /* Full name keeps the parenthetical disambiguator
       （氷川町（草加市） vs 氷川町（板橋区）): stripping it is
       what let same-name/different-place rows through
       (user report 2026-12-19: 国際興業バス「大竹」が
       横浜市営バス「大竹」と同じ場所にある). */
    function fullName(s){
      return String(s == null ? "" : s)
        .replace(/\(/g, "（").replace(/\)/g, "）")
        .replace(/[ヶケ]丘/g, "丘")
        .replace(/ヶ/g, "ケ")
        .replace(/の/g, "")
        .replace(/[\s　]/g, "")
        .toLowerCase();
    }
    /* Namesake guard: a supplement row that sits >2 km from
       every catalogue point of its own operator + full name
       AND on top of a same-normalised-name cluster of another
       operator / full name is a borrowed namesake coordinate
       (the ekitan feeds once borrowed by name only) — drop it
       so it can never reach the map. Expressway MLIT points
       far from the rough catalogue anchor have no namesake
       cluster under them and stay. */
    var OP_ALIAS = { "Kバス": "北区コミュニティバス",
                     "臨港バス": "川崎鶴見臨港バス",
                     "コミュニティバス": "山ゆり号" };
    var ownPts = {}, namesakePts = {};
    (window.CATALOG_GTFS_ROUTES || []).forEach(function(g){
      String(g[6] || "").split("・").forEach(function(op){
        var o = OP_ALIAS[op] || op;
        (g[5] || []).forEach(function(st){
          if(!st || typeof st[1] !== "number") return;
          var k = o + "|" + fullName(st[0]);
          (ownPts[k] = ownPts[k] || []).push(st);
          var nk = normName(st[0]);
          (namesakePts[nk] = namesakePts[nk] || [])
            .push({ op: o, full: fullName(st[0]), lat: st[1], lng: st[2] });
        });
      });
    });
    DATA.forEach(function(r){
      var nk = normName(r[0]);
      (namesakePts[nk] = namesakePts[nk] || [])
        .push({ op: OPS[r[5]] || "", full: fullName(r[0]), lat: r[2], lng: r[3] });
    });
    function distM(a, b, c, d){
      var dx = (a - c) * 111000, dy = (b - d) * 91000;
      return Math.sqrt(dx * dx + dy * dy);
    }
    function isNamesakeRow(opName, name, lat, lng){
      var o = OP_ALIAS[opName] || opName;
      var pts = ownPts[o + "|" + fullName(name)];
      if(!pts || !pts.length) return false;
      var dmin = Infinity;
      pts.forEach(function(p){ dmin = Math.min(dmin, distM(lat, lng, p[1], p[2])); });
      if(dmin <= 2000) return false;
      var fn = fullName(name);
      return (namesakePts[normName(name)] || []).some(function(p){
        return (p.op !== o || p.full !== fn) && distM(lat, lng, p.lat, p.lng) <= 500;
      });
    }
    var byOpName = {};
    DATA.forEach(function(r){
      var k = (OPS[r[5]] || "") + "|" + normName(r[0]);
      (byOpName[k] = byOpName[k] || []).push(r);
    });
    function addRow(opName, name, kana, lat, lng, trusted){
      if(!opName || !name || typeof lat !== "number" || typeof lng !== "number") return;
      /* 新百合丘駅前 (the city-bus official name) is merged into
         新百合ヶ丘駅 (user request 2026-12-22): the GTFS row then
         de-duplicates against the catalogue representative row
         instead of showing as a second stop. */
      if(name === "新百合丘駅前"){
        name = "新百合ヶ丘駅";
        kana = "しんゆりがおかえき";
      }
      /* GTFS feed stops carry the operator's official coordinates
         — never second-guess them with the namesake guard, which
         exists for name-matched MLIT rows only (user request
         2026-12-19: GTFSで位置が入ってるところは点検しなくていい). */
      if(!trusted && isNamesakeRow(opName, name, lat, lng)) return;
      /* 山ゆり号 only (user request 2026-12-19): the catalogue
         labels its pattern コミュニティバス while the feed says
         山ゆり号, which showed two operator chips for one
         service. 北区コミュニティバス is a different name and
         is untouched. */
      if(opName === "コミュニティバス") opName = "山ゆり号";
      /* Same service, two labels (catalogue/stop-locations say
         Kバス / 臨港バス, the feeds say 北区コミュニティバス /
         川崎鶴見臨港バス): one chip, one row set. */
      if(opName === "Kバス") opName = "北区コミュニティバス";
      if(opName === "臨港バス") opName = "川崎鶴見臨港バス";
      var k = opName + "|" + normName(name);
      var existing = byOpName[k] || [];
      for(var i = 0; i < existing.length; i++){
        var dx = (existing[i][2] - lat) * 111000;
        var dy = (existing[i][3] - lng) * 91000;
        if(dx * dx + dy * dy < 300 * 300) return;
      }
      var opIdx = OPS.indexOf(opName);
      if(opIdx < 0){ OPS.push(opName); opIdx = OPS.length - 1; }
      var reading = kata2(kana || "");
      if(!reading && window.__stopYomi) reading = kata2(window.__stopYomi(name));
      var row = [name, reading, Math.round(lat * 1e5) / 1e5,
                 Math.round(lng * 1e5) / 1e5, "", opIdx, "rep"];
      DATA.push(row);
      (byOpName[k] = byOpName[k] || []).push(row);
    }
    var locOps = window.STOP_LOC_OPS || [], locData = window.STOP_LOC_DATA || [];
    locData.forEach(function(r){
      addRow(locOps[r[5]] || "", r[0], r[1], r[2], r[3]);
    });
    (window.GTFS_ROUTE_FEEDS || []).forEach(function(feed){
      (feed.stops || []).forEach(function(s){
        addRow(feed.name, s[0], s[3] || "", s[1], s[2], true);
      });
    });
  })();
  /* Rows indexed by normalised name, built once the supplements
     above have settled DATA: exact-mode opening used to
     re-normalise all ~21k row names on every tap. */
  var rowsByNorm = {};
  DATA.forEach(function(r){
    var k = normStopName(r[0]);
    (rowsByNorm[k] = rowsByNorm[k] || []).push(r);
  });
  /* Reference point for 近くのバス停: the 新百合ヶ丘駅 pole in the
     dataset itself (Tokyu Bus pole at the station). */
  var STATION_CENTER = { lat: 35.60296, lng: 139.50754 };
  var MAXP = 50;
  var state = { mode: "near", q: "", exact: "", exactFull: "", exactOps: [], exactRoutes: [], op: -1, opsOpen: false, heat: false, rows: [], sel: -1, map: null, heatCache: {}, center: null, gpsMsg: "", boardJump: null };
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
    if(q === "新百合丘駅前" || q === "しんゆりがおかえきまえ" ||
       q === "シンユリガオカエキマエ") q = "新百合ヶ丘駅";
    var nq = normKana(q);
    var hits = [];
    /* Exact mode (the board's 「バス停の位置」 button, user
       request 2026-12-19): only rows whose normalised name
       equals the board stop's — 百合ヶ丘駅 must not pull in
       新百合ヶ丘駅 the way the substring search does. The
       same-name cluster filtering runs below. */
    if(state.mode === "exact"){
      (rowsByNorm[state.exact] || []).forEach(function(r){
        if(op < 0 || r[5] === op) hits.push({ r: r, rank: 0, d: 0 });
      });
    }
    for(var i = 0; state.mode !== "exact" && i < DATA.length; i++){
      var r = DATA[i];
      if(op >= 0 && r[5] !== op) continue;
      var rank = -1;
      if(r[0].indexOf(q) === 0) rank = 0;
      else if(r[0].indexOf(q) >= 0) rank = 1;
      else if(nq && r[1].indexOf(nq) === 0) rank = 2;
      else if(nq && r[1].indexOf(nq) >= 0) rank = 3;
      if(rank >= 0) hits.push({ r: r, rank: rank, d: 0 });
    }
    if(state.mode === "exact" && hits.length > 1){
      /* Same-name stops in different places (user reports
         2026-12-19: 国際興業バス「原」opened on the 西武バス
         原 in 秩父, 「大竹」が横浜市営の大竹と同じ場所,
         市役所前（川口市）の位置が川崎市の市役所前に飛ぶ).
         Keep only the cluster the board stop belongs to: the
         pattern anchor for this stop under the board's
         operators + routes picks the cluster, and rows within
         1 km of the nearest row to that anchor stay (opposite
         poles and multi-operator poles of one stop sit well
         inside that). The parenthetical spelling must NOT
         pre-filter the rows: a plain board name （市役所前）
         whose own row is parenthesised （市役所前（川口市）)
         would keep only the plain namesake rows （川崎市の
         市役所前） and throw the right place away before the
         anchor ever runs — that was the 市役所前 bug. Only
         with no anchor at all does a parenthesised board name
         narrow to its full-name rows, then the board
         operators' rows seed the cluster. */
      var anchor = exactAnchor(state.exact, state.exactOps, state.exactRoutes, state.exactFull);
      if(!anchor && state.exactFull && state.exactFull.indexOf("（") >= 0){
        var fullHits = hits.filter(function(h){
          return fullStopName(h.r[0]) === state.exactFull;
        });
        if(fullHits.length) hits = fullHits;
      }
      var seed = null, seedD = Infinity;
      hits.forEach(function(h){
        var d = anchor ? distFrom(h.r[2], h.r[3], anchor)
          : (state.exactOps.indexOf(OPS[h.r[5]] || "") >= 0 ? 0 : 1);
        if(d < seedD){ seedD = d; seed = h.r; }
      });
      if(seed){
        hits = hits.filter(function(h){
          return distFrom(h.r[2], h.r[3], { lat: seed[2], lng: seed[3] }) <= 1000;
        });
      }
    }
    hits.sort(function(a, b){ return a.rank - b.rank || a.r[0].length - b.r[0].length || (a.r[0] < b.r[0] ? -1 : 1); });
    return hits;
  }
  /* Pattern points for a stop name, indexed once by normalised
     name from the catalogue patterns and the GTFS feed patterns
     (both loaded with this map). Each point keeps its operator
     label, route name and full (parenthesised) stop name. */
  var anchorIndex = null;
  function buildAnchorIndex(){
    anchorIndex = {};
    function addPt(name, lat, lng, opLabel, route){
      if(typeof lat !== "number" || typeof lng !== "number") return;
      if(name === "新百合丘駅前") name = "新百合ヶ丘駅";
      var k = normStopName(name);
      (anchorIndex[k] = anchorIndex[k] || []).push({
        lat: lat, lng: lng, op: opLabel, route: route,
        full: fullStopName(name)
      });
    }
    (window.CATALOG_GTFS_ROUTES || []).forEach(function(g){
      if(!g || !g[5]) return;
      g[5].forEach(function(st){
        if(st) addPt(st[0], st[1], st[2], String(g[6] || ""), String(g[1] || ""));
      });
    });
    (window.GTFS_ROUTE_FEEDS || []).forEach(function(feed){
      (feed.patterns || []).forEach(function(pat){
        (pat[4] || []).forEach(function(si){
          var st = (feed.stops || [])[si];
          if(st) addPt(st[0], st[1], st[2], feed.name, String(pat[0] || ""));
        });
      });
    });
  }
  /* Operator label variants across catalogue / feeds / board
     （臨港バス vs 川崎鶴見臨港バス, Kバス vs 北区コミュニティ
     バス, 山ゆり号 vs コミュニティバス, joint labels split). */
  function expandOps(ops){
    if(!ops || !ops.length) return [];
    var alias = { "Kバス": "北区コミュニティバス", "北区コミュニティバス": "Kバス",
                  "臨港バス": "川崎鶴見臨港バス", "川崎鶴見臨港バス": "臨港バス",
                  "コミュニティバス": "山ゆり号", "山ゆり号": "コミュニティバス" };
    var out = ops.slice();
    ops.forEach(function(op){
      String(op).split("・").forEach(function(p){
        if(p && out.indexOf(p) < 0) out.push(p);
      });
    });
    out.slice().forEach(function(op){
      if(alias[op] && out.indexOf(alias[op]) < 0) out.push(alias[op]);
    });
    return out;
  }
  function opLabelMatch(opLabel, ops){
    return ops.some(function(op){
      return op && opLabel &&
        (opLabel.indexOf(op) >= 0 || op.indexOf(opLabel) >= 0);
    });
  }
  /* Route-name match with a branch boundary only: 川05 matches
     川05-2 and 赤50 matches 赤50H, but 110 must not match 1 / 11
     and 8 must not match 18 / 28 — plain substring matching
     pooled same-name points from unrelated routes and dragged
     the anchor to the namesake place （京急110「境橋」が相鉄の
     境橋に飛んだ, user report 2026-12-19 同名取り違え全点検）. */
  function routeNameHit(routeName, routes){
    if(!routes || !routes.length || !routeName) return false;
    return routes.some(function(r){
      if(!r) return false;
      if(r === routeName) return true;
      if(routeName.indexOf(r) === 0 &&
         /[^0-9]/.test(routeName.charAt(r.length))) return true;
      if(r.indexOf(routeName) === 0 &&
         /[^0-9]/.test(r.charAt(routeName.length))) return true;
      return false;
    });
  }
  /* Anchor coordinate for the board stop: the pattern point
     cluster (1 km) that best matches the board's operators,
     routes and parenthetical disambiguator. Scoring per point:
     route match 2, full-name match 1 — but the full-name point
     only when the board name actually carries a parenthetical
     （市役所前（川口市）): a plain board name matching a plain
     pattern point is the default spelling, not evidence for
     that place, and counting it let plain-spelled namesakes
     outvote the board's own parenthesised stop. Clusters are
     scored whole (best point, then how many points tie it,
     then size) instead of pooling every point into one median,
     which landed between two places. A same-name stop under
     one operator can sit in two places （西武バス 緑ヶ丘 in
     東京 and 軽井沢町） and only the board's route tells which. */
  function exactAnchor(normName, opsIn, routes, fullName){
    if(!anchorIndex) buildAnchorIndex();
    var pts = anchorIndex[normName] || [];
    if(!pts.length) return null;
    var ops = expandOps(opsIn);
    var fullBonus = (fullName && fullName.indexOf("（") >= 0) ? 1 : 0;
    function score(p){
      return (routeNameHit(p.route, routes) ? 2 : 0) +
        (fullBonus && p.full === fullName ? 1 : 0);
    }
    var pool = ops.length
      ? pts.filter(function(p){ return opLabelMatch(p.op, ops); })
      : pts.slice();
    var scored = pool.map(function(p){ return { p: p, s: score(p) }; });
    if(!scored.length ||
       (ops.length && scored.every(function(x){ return x.s === 0; }))){
      /* Operator label mismatch across sources: route + full
         name together still identify the place. */
      var alt = pts.filter(function(p){
        return routeNameHit(p.route, routes) &&
          fullBonus && p.full === fullName;
      });
      if(alt.length) scored = alt.map(function(p){ return { p: p, s: 3 }; });
    }
    if(!scored.length) return null;
    var clusters = [];
    scored.forEach(function(x){
      var c = null;
      for(var i = 0; i < clusters.length; i++){
        if(distFrom(x.p.lat, x.p.lng,
             { lat: clusters[i][0].p.lat, lng: clusters[i][0].p.lng }) <= 1000){
          c = clusters[i]; break;
        }
      }
      if(c) c.push(x); else clusters.push([x]);
    });
    function clusterKey(c){
      var ms = 0, tie = 0;
      c.forEach(function(x){ if(x.s > ms) ms = x.s; });
      c.forEach(function(x){ if(x.s === ms) tie++; });
      return [ms, tie, c.length];
    }
    clusters.sort(function(a, b){
      var ka = clusterKey(a), kb = clusterKey(b);
      return kb[0] - ka[0] || kb[1] - ka[1] || kb[2] - ka[2];
    });
    var top = clusters[0];
    var ms = clusterKey(top)[0];
    var use = top.filter(function(x){ return x.s === ms; });
    function med(a){
      a = a.slice().sort(function(x, y){ return x - y; });
      var m = a.length >> 1;
      return a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2;
    }
    return {
      lat: med(use.map(function(x){ return x.p.lat; })),
      lng: med(use.map(function(x){ return x.p.lng; }))
    };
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
    return state.mode + ":" + state.op + ":" + ((state.mode === "search" || state.mode === "exact") ? state.q : "");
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
      (r[6] === "rep" ? "<br>公式データの停留所位置です。実際ののりば位置とは少しずれることがあります。" : "") + "</div>" +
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
    var all = (state.mode === "search" || state.mode === "exact") ? searchRows(state.q, state.op) : nearRows(state.op);
    var total = all.length;
    state.rows = all.slice(0, MAXP);
    state.sel = -1;
    showDetail(-1);
    if(title) title.textContent = (state.mode === "search" || state.mode === "exact") ? "「" + state.q + "」のバス停" : (state.mode === "gps" ? "現在地の近くのバス停" : "新百合ヶ丘駅の近くのバス停");
    var mGps = document.getElementById("pmapModeGps");
    if(mGps) mGps.classList.toggle("active", state.mode === "gps");
    /* From the timetable (exact mode) the map shows that stop
       alone — no operator chips, no mode buttons, no heatmap
       toggle (user request 2026-12-19). Elsewhere the operator
       chips fold away behind a toggle, folded at first (same
       request: バス停検索から飛んだときも折りたためるように、
       初期はたたんだ状態). */
    var exact = state.mode === "exact";
    var modesEl = document.querySelector(".pmap-modes");
    if(modesEl) modesEl.style.display = exact ? "none" : "";
    var opsToggle = document.getElementById("pmapOpsToggle");
    if(opsToggle){
      opsToggle.style.display = exact ? "none" : "";
      opsToggle.setAttribute("aria-expanded", state.opsOpen ? "true" : "false");
      opsToggle.textContent = "会社で絞り込み" +
        (state.op >= 0 && OPS[state.op] ? "（" + OPS[state.op] + "）" : "") +
        (state.opsOpen ? " ▾" : " ▸");
    }
    var opsEl = document.getElementById("pmapOps");
    if(opsEl) opsEl.style.display = (!exact && state.opsOpen) ? "" : "none";
    if(heatBtn) heatBtn.style.display = exact ? "none" : "";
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
        list.innerHTML = '<div class="pmap-msg">該当するバス停が見つかりません</div>';
      } else {
        list.innerHTML = state.rows.map(function(h, i){
          var r = h.r;
          return '<button type="button" class="pmap-row" data-pmaprow="' + i + '">' +
            '<span class="pmap-row-num">' + (i + 1) + "</span>" +
            '<span class="pmap-row-main"><span class="pmap-row-name">' + esc(r[0]) + "</span>" +
            (r[1] ? ' <span class="pmap-row-kana">' + kanaHtml(r[0], r[1]) + "</span>" : "") +
            '<span class="pmap-row-sub">' + esc(OPS[r[5]] || "") + (r[4] ? " ・ のりば " + esc(r[4]) : "") + (r[6] === "rep" ? " ・ 代表位置" : "") + "</span></span>" +
            ((state.mode === "near" || state.mode === "gps") ? '<span class="pmap-row-dist">' + fmtDist(h.d) + "</span>" : "") +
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
        /* Release the previous map first: remounting without
       destroy() leaks a WebGL context per mount, and after
       a handful the browser refuses new ones, leaving maps
       blank (bug fix 2026-12-18, same as allmap.js). */
    if(state.map && state.map.destroy){
      try { state.map.destroy(); } catch(e){}
      state.map = null;
    }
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
        if(fbImg && state.mode === "near" && !fbImg.getAttribute("src") && fbImg.dataset.src) fbImg.src = fbImg.dataset.src;
        if(fbImg) fbImg.style.display = state.mode === "near" ? "" : "none";
        if(fbNote) fbNote.innerHTML = state.mode === "gps"
          ? "地図を表示できません"
          : "地図を表示できません（静止画）<br><a href=\"https://www.facebook.com/maps/attribution_terms\" target=\"_blank\" rel=\"noopener\">© OpenStreetMap contributors, Map Data Legal Notices</a>";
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
    if(q === "新百合丘駅前") q = "新百合ヶ丘駅";
    state.mode = mode;
    state.q = q || "";
    state.exact = mode === "exact" ? normStopName(state.q) : "";
    state.exactFull = mode === "exact" ? fullStopName(state.q) : "";
    if(mode !== "exact") state.exactOps = [];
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
     parenthetical suffixes stripped) — and ONLY on exact
     normalised equality (user request 2026-12-19: その見てた
     時刻表のバス停だけ表示して。百合ケ丘駅を押しても
     新百合ケ丘駅とかも合わせて表示されてしまう。完全一致の
     バス停だけに絞って). The view opens in "exact" mode, so
     the list and the map carry that stop's rows alone, never
     substring neighbours. Returns false when no row matches
     exactly, so the caller can fall back to an external map
     search. */
  function normStopName(s){
    var t = String(s == null ? "" : s), prev;
    do { prev = t; t = t.replace(/[（(][^（()）]*[）)]/g, ""); } while(t !== prev);
    return t
      .replace(/〔[^〕]*〕/g, "")
      .replace(/[ヶケ]丘/g, "丘")
      .replace(/ヶ/g, "ケ")
      .replace(/の/g, "")
      .replace(/[\s　]/g, "")
      .replace(/[Ａ-Ｚａ-ｚ０-９]/g, function(c){
        return String.fromCharCode(c.charCodeAt(0) - 0xFEE0);
      })
      .toLowerCase();
  }
  /* Full name: same normalisation but the parenthetical
     disambiguator stays （氷川町（草加市） ≠ 氷川町（板橋区）). */
  function fullStopName(s){
    return String(s == null ? "" : s)
      .replace(/\(/g, "（").replace(/\)/g, "）")
      .replace(/〔[^〕]*〕/g, "")
      .replace(/[ヶケ]丘/g, "丘")
      .replace(/ヶ/g, "ケ")
      .replace(/の/g, "")
      .replace(/[\s　]/g, "")
      .replace(/[Ａ-Ｚａ-ｚ０-９]/g, function(c){
        return String.fromCharCode(c.charCodeAt(0) - 0xFEE0);
      })
      .toLowerCase();
  }
  window.__pmapOpenStopReal = window.__pmapOpenStop = function(name, ctx){
    if(name === "新百合丘駅前") name = "新百合ヶ丘駅";
    var target = normStopName(name);
    var targetFull = fullStopName(name);
    if(!target || !DATA.length) return false;
    var ops = (ctx && ctx.ops) ? ctx.ops : (Array.isArray(ctx) ? ctx : []);
    state.exactOps = ops.slice();
    state.exactRoutes = (ctx && ctx.routes) ? ctx.routes.slice() : [];
    var anchor = exactAnchor(target, state.exactOps, state.exactRoutes, targetFull);
    var candRows = rowsByNorm[target] || [];
    if(!candRows.length) return false;
    var best = null;
    if(anchor){
      /* The anchor (the board stop's own pattern place) decides
         which same-name cluster opens — never the spelling:
         restricting to full-name rows first is what sent a
         plain 市役所前 board to 川崎市の市役所前 while its own
         市役所前（川口市） row sat in the data (user report
         2026-12-19). Within the anchor's place, a row carrying
         the board's exact full name wins the detail panel. */
      var seed = null, seedD = Infinity;
      candRows.forEach(function(r){
        var d = distFrom(r[2], r[3], anchor);
        if(d < seedD){ seedD = d; seed = r; }
      });
      /* Several same-name places and none of them near the
         anchor: the board stop's own row is missing, and
         opening the nearest namesake would show the wrong
         place — refuse and let the caller fall back. A single
         cluster is the only place with this name, so it opens
         even when a rough catalogue anchor sits kilometres
         away (expressway stops). */
      if(seedD > 2000){
        var clusters = [];
        candRows.forEach(function(r){
          var c = null;
          for(var i = 0; i < clusters.length; i++){
            if(distFrom(r[2], r[3],
                 { lat: clusters[i][0][2], lng: clusters[i][0][3] }) <= 1000){
              c = clusters[i]; break;
            }
          }
          if(c) c.push(r); else clusters.push([r]);
        });
        if(clusters.length > 1) return false;
      }
      var bf = null, bfD = Infinity;
      candRows.forEach(function(r){
        if(fullStopName(r[0]) !== targetFull) return;
        var d = distFrom(r[2], r[3], anchor);
        if(d < bfD){ bfD = d; bf = r; }
      });
      best = (bf && bfD <= 1000) ? bf : seed;
    } else {
      /* No pattern anchor: a parenthesised board name narrows
         to its full-name rows; if every row is a differently-
         disambiguated namesake （氷川町（板橋区） with only the
         草加市 row present), opening would show the wrong
         place, so refuse. Otherwise the board operators' rows
         win over a namesake operator's. */
      var fullRows = candRows.filter(function(r){
        return fullStopName(r[0]) === targetFull;
      });
      if(!fullRows.length && targetFull.indexOf("（") >= 0 &&
         candRows.every(function(r){
           return fullStopName(r[0]).indexOf("（") >= 0;
         })) return false;
      var pool = fullRows.length ? fullRows : candRows;
      var expanded = expandOps(state.exactOps);
      var opRows = pool.filter(function(r){
        return expanded.indexOf(OPS[r[5]] || "") >= 0;
      });
      best = (opRows.length ? opRows : pool)[0];
    }
    if(!best) return false;
    state.mode = "exact";
    state.exact = target;
    state.exactFull = targetFull;
    state.q = best[0];
    state.op = -1;
    state.gpsMsg = "";
    document.documentElement.classList.add("pmap-on");
    render();
    var idx = -1;
    for(var j = 0; j < state.rows.length; j++){ if(state.rows[j].r === best){ idx = j; break; } }
    if(idx < 0 && state.rows.length) idx = 0;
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
      state.gpsMsg = "現在地を取得できません（新百合ヶ丘駅の近くを表示）";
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
      /* Chome-level area counting (public edition, 2026-12-18). */
      if(window.__countArea)
        window.__countArea(state.center.lat, state.center.lng);
      state.gpsMsg = "";
      pmapOpen("gps", "", state.op);
    }, function(){
      if(window.__waitTop) window.__waitTop.done("gps");
      if(barBtn){ barBtn.disabled = false; barBtn.textContent = "現在地から近くのバス停を探す"; }
      state.gpsMsg = "現在地を取得できませんでした（新百合ヶ丘駅の近くを表示）";
      pmapOpen("near", "", state.op);
    }, { enableHighAccuracy: true, timeout: 12000, maximumAge: 60000 });
  }
  window.__pmapRestoreReal = window.__pmapRestore = function(part){
    var p = String(part || "").split(":");
    var mode = p[0] === "search" ? "search" : (p[0] === "exact" ? "exact" : (p[0] === "gps" ? "gps" : "near"));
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
  var modeGps = document.getElementById("pmapModeGps");
  if(modeGps) modeGps.addEventListener("click", function(){
    if(state.center) pmapOpen("gps", "", state.op);
    else pmapOpenGps();
  });
  var closeBtn = document.getElementById("pmapCloseBtn");
  if(closeBtn) closeBtn.addEventListener("click", pmapClear);
  var opsToggleBtn = document.getElementById("pmapOpsToggle");
  if(opsToggleBtn) opsToggleBtn.addEventListener("click", function(){
    state.opsOpen = !state.opsOpen;
    render();
  });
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
