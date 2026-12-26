// バス案内アプリ用 ODPT GTFS-RT 中継プロキシ（Cloudflare Workers）
//
// 横浜市営バス・川崎市バスの GTFS-RT フィードを、ODPT キーを
// サーバー側（Secret: ODPT_KEY）に隠したまま静的アプリから読めるようにする。
//
// エンドポイント:
//   /yokohama/vehicle      横浜市営バス 車両位置
//   /yokohama/trip_update  横浜市営バス 遅延等
//   /yokohama/alert        横浜市営バス アラート
//   /kawasaki/vehicle      川崎市バス 車両位置
//   /kawasaki/trip_update  川崎市バス 遅延等
//   /kawasaki/alert        川崎市バス アラート
//   /rinko/vehicle         川崎鶴見臨港バス 車両位置
//   /rinko/trip_update     川崎鶴見臨港バス 遅延等
//   /rinko/alert           川崎鶴見臨港バス アラート
//   /rinko/gtfs            川崎鶴見臨港バス公式GTFS（便別時刻exact化用）
//   /operators/list        ODPT事業者一覧（JSON事業者のID確認用）
//   /bus/{poles,patterns,timetables,pole_timetables}
//                          ?operator=odpt.Operator:X
//                          国際興業・相鉄・神奈中・東武などJSON時刻表
//                          事業者の静的データ（便別時刻exact化用）。
//                          事業者IDは /operators/list で確定してから
//                          使う（推測で決め打ちしない）。転送する
//                          クエリは東急と同じホワイトリストのみで、
//                          キーはリクエストからは受け取らない。
//                          静的データなので1時間キャッシュ。
//   /tokyu/{poles,patterns,timetables,pole_timetables}
//                          東急バス静的データ（ODPT JSON）。時刻表は
//                          1,000件上限のため odpt:busroutePattern 等の
//                          絞り込みクエリをホワイトリスト転送する
//   /odakyu/approach?stop=原店前
//                          小田急バス公式バスナビ（odakyu.bus-navigation.jp、
//                          NEC製バスロケーション）の接近情報。ODPTには
//                          小田急バスのGTFS-RTが無く（静的GTFSのみ）、
//                          駅すぱあと・NAVITIME等はバス会社から直接受領
//                          する個別形式で表示している。公式接近ページは
//                          CORS無しのため、ここで取得・解析してJSON化する。
//                          停留所名→のりば一覧→各のりばの接近一覧の順に
//                          取得し、系統・行先・計画時刻・発車予測・
//                          「○個前の停留所を通過」を返す。25秒キャッシュ。
//   /odakyu/alerts         小田急バス運行情報。公式HPのお知らせから
//                          運行関係だけを拾い（Xは2026-12-20に諦めた）、該当系統と
//                          内容から読んだ期限（日付があればその最終日の
//                          24時、無ければ投稿日の24時）を付けてJSON化。
//                          アプリは該当路線の発車標にだけ表示する。
//                          キー不要、5分キャッシュ。
//   /<op>/alerts           他の会社も同じ形（2026-12-20「他の会社も
//                          お知らせに対応して」「ある場合だけね」）。
//                          op はアプリの事業者コード（city=川崎市バス、
//                          tokyu=東急バス、keikyu=京急バス、keio=京王
//                          バス、seibu=西武バス、kanachu=神奈川中央交通、
//                          kokusai=国際興業バス、tobu=東武バス、
//                          kbus=Kバス、toei=都営バス、jrbusk=JRバス
//                          関東、jrtokai=JR東海バス、hitachi=日立自動車
//                          交通、hinomaru=日の丸自動車興業、brt=東京BRT、
//                          yokocity=横浜市営バス、enoden=江ノ電バス、
//                          nankanko=南観光交通、sotetsu/sotetsu_b=相鉄
//                          バス、rinko=臨港バス、keisei=京成バス、
//                          limousine=東京空港交通、kanto=関東バス、
//                          fuji=フジエクスプレス、km=kmモビリティ）。
//                          各社公式HPのお知らせ一覧から運行関係だけを
//                          拾い、該当系統・期限付きでJSON化する。お知らせ
//                          が無い会社・無いときは空配列（アプリは何も
//                          出さない）。キー不要、5分キャッシュ。
//   /tokyu/approach?stop=美しが丘西&route=あ29
//                          東急バス公式バスナビ（tokyu.bus-location.jp）の
//                          停留所別接近情報。ODPTに東急バスのリアルタイム
//                          は無く（静的時刻表のみ、2026-12-15カタログ確認）、
//                          公式接近ページもCORS無しのため、ここで取得・
//                          解析してJSON化する。route指定時はその系統が
//                          止まるのりばだけ取得し、その系統の便だけ返す
//                          （試験導入はあ29のみ）。停留所→のりば対応は
//                          静的なので1日キャッシュし、接近情報自体は
//                          25秒キャッシュで上流負荷を抑える。
//   /tokyu/vehicles?stop=五本木&route=恵32
//   /sotetsu/vehicles?stop=左近山第1&route=旭21
//                          東急・相鉄バス車両番号（NAVITIME混雑・接近
//                          情報 transfer.navitime.biz/tokyubus・/sotetsu、
//                          2026-12-22追加）。公式バスナビは車番を出さ
//                          ないため、のりば別接近一覧の
//                          title="車両番号:1203" を系統・行先・○個前・
//                          分待ち・混雑と一緒にJSON化する。アプリは
//                          端末直接取得を先に試し、ここはフォール
//                          バック。25秒キャッシュ。
//   /kokusai/approach?stop=川口駅東口
//                          国際興業バス公式接近情報（NAVITIME乗換時刻表
//                          クラウド transfer-cloud.navitime.biz/5931bus）。
//                          飯能営業所管内は対象外。停留所名→バス停IDは
//                          主要ターミナルの直通先一覧から作る対応表
//                          （1日キャッシュ）で解決し、のりば別接近情報を
//                          取得・解析してJSON化する。25秒キャッシュ。
//   /sotetsu/approach?stop=国分
//                          相鉄バス公式バスナビ（sotetsu-bus.bus-
//                          navigation.jp、小田急と同じNEC製バスロケー
//                          ション）の接近情報（2026-12-21追加）。ODPTに
//                          相鉄バスのGTFS-RTは無く（静的時刻表のみ）、
//                          公式接近ページもCORS無しのため、ここで取得・
//                          解析してJSON化する。のりば表記は「１番のりば」
//                          のほか「Ａ｜海老名駅方面」形式があり、予定時刻
//                          （小田急の計画時刻に相当）・発車予測・
//                          「（○停前を通過）」を返す。25秒キャッシュ。
//   /city/approach?stop=新百合丘駅前
//                          川崎市バス公式市バスナビ（kcbn.bus-
//                          navigation.jp、小田急・相鉄・江ノ電と同じ
//                          NEC製）の接近情報（2026-12-22追加）。
//                          GTFS-RT公開データでは始発停留所の発車
//                          リアルタイム（前運用の遅れを引き継いだ
//                          発車予測）が出ないため、始発便は接近情報
//                          から引く。のりば表記は「溝口駅南口:１番
//                          のりば」のほか「新百合丘駅前:」と番号なし
//                          形式があり、発車予測はHTMLコメント内に
//                          隠れている（画面表示は「約N分で発車」）。
//                          計画時刻・発車予測・「○個前の停留所を
//                          通過」・「始発停留所で発車待ち」を返す。
//                          25秒キャッシュ。
//   /nishitokyo/{vehicle,trip_update,alert,gtfs}
//                          西東京バス ODPT GTFS-RT / 静的GTFS
//                          （odpt_NishiTokyoBus_NTBus_*、2026-12-23追加:
//                          全路線全停留所リアルタイム対応）
//   /kanto/{vehicle,trip_update,alert,gtfs}
//                          関東バス ODPT GTFS-RT / 静的GTFS
//                          （odpt_KantoBus_AllLines_*、2026-12-23追加）
//   /keikyu/approach?stop=川崎駅&route=川77&hint=川崎駅
//                          京急バス公式接近情報（NAVITIME乗換時刻表
//                          クラウド transfer-cloud.navitime.biz/
//                          keikyubus、2026-03-31リニューアルで公式
//                          接近情報がここへ移行。2026-12-23追加）
//   /kanachu/approach?stop=鶴ヶ峰駅&dest=よこはま動物園
//                          神奈川中央交通公式バスロケ
//                          （real.kanachu.jp、2026-12-23追加）。
//                          公式は乗車+降車の組でしか接近情報を
//                          出さないため dest（行先ターミナル）が必須。
//                          系統・行先・始発発車予定・乗車停留所への
//                          着予定・遅れ・車両番号を返す。
//   /enoden/approach?stop=藤沢駅南口
//                          江ノ電バス公式バスナビ（enoden-bus.bus-
//                          navigation.jp、小田急・相鉄と同じNEC製）の
//                          接近情報（2026-12-22追加）。ODPTに江ノ電
//                          バス自体が入っていないため公式ページを
//                          取得・解析する。のりば表記は「1番」「降車場」
//                          形式、予定時刻・発車予測・「○個前の停留所を
//                          通過」を返す。25秒キャッシュ。
//
//   POST /count  {"k":"share:x"|"share:line"|"share:home"|
//                      "stop:<バス停名>"|"page:<バス停ページ名>"|
//                      "area:<都道府県+市区町村+町名・丁目>"}
//                      page: はバス停ごとのページ（stops/）の閲覧回数
//                      （2026-12-19）。バス停ページ名と回数だけで、
//                      個人を特定する情報は受け取らない。
//                          匿名の利用回数カウント（2026-12-18）。
//                          個人を特定する情報は受け取らず、キーごとの
//                          合計回数だけを KV「COUNTS」に保存する。
//                          正確な緯度経度は送られてこない（地域は
//                          クライアント側で何丁目レベルに丸めたもの）。
//   GET  /stats            上記カウントの合計をJSONで返す。
//                          Secret「STATS_KEY」を設定した場合は
//                          ?key= または x-stats-key ヘッダーが必須。
//
//   POST /traffic/flow {"points":[{"lat":..,"lng":..,"bearing":..}]}
//                      道路混雑（TomTom Traffic Flow）。buskuru.
//                      pages.dev版の途中停留所算出用。キーはSecret
//                      「TOMTOM_KEY」からだけ読む。未設定なら
//                      available:false（アプリは時刻表どおり）。
//                      最大24点・座標丸め・3分キャッシュ。
//
// キーはコードに書かない。Cloudflare の Secret「ODPT_KEY」に登録する。
// カウントには KV 名前空間をバインド名「COUNTS」でこの Worker に
// 紐付けること（未設定の間 /count は 503 を返し、アプリ側は無視する）。

const UPSTREAM = {
  yokohama: {
    vehicle: "https://api.odpt.org/api/v4/gtfs/realtime/YokohamaMunicipalBus_vehicle",
    trip_update: "https://api.odpt.org/api/v4/gtfs/realtime/YokohamaMunicipalBus_trip_update",
    alert: "https://api.odpt.org/api/v4/gtfs/realtime/YokohamaMunicipalBus_alert",
    gtfs: "https://api.odpt.org/api/v4/files/YokohamaMunicipal/data/YokohamaMunicipal-Bus-GTFS.zip",
  },
  kawasaki: {
    vehicle: "https://api.odpt.org/api/v4/gtfs/realtime/odpt_TransportationBureau_CityOfKawasaki_AllLines_vehicle",
    trip_update: "https://api.odpt.org/api/v4/gtfs/realtime/odpt_TransportationBureau_CityOfKawasaki_AllLines_trip_update",
    alert: "https://api.odpt.org/api/v4/gtfs/realtime/odpt_TransportationBureau_CityOfKawasaki_AllLines_alert",
    gtfs: "https://api.odpt.org/api/v4/files/odpt/TransportationBureau_CityOfKawasaki/AllLines.zip?date=current",
  },
  odakyu: {
    gtfs: "https://api.odpt.org/api/v4/files/odpt/OdakyuBus/AIILines.zip?date=current",
  },
  seibu: {
    vehicle: "https://api.odpt.org/api/v4/gtfs/realtime/SeibuBus_vehicle",
    trip_update: "https://api.odpt.org/api/v4/gtfs/realtime/SeibuBus_trip_update",
    gtfs: "https://api.odpt.org/api/v4/files/SeibuBus/data/SeibuBus-GTFS.zip",
  },
  keio: {
    vehicle: "https://api.odpt.org/api/v4/gtfs/realtime/odpt_KeioBus_AllLines_vehicle",
    trip_update: "https://api.odpt.org/api/v4/gtfs/realtime/odpt_KeioBus_AllLines_trip_update",
    gtfs: "https://api.odpt.org/api/v4/files/odpt/KeioBus/AllLines.zip?date=current",
  },
  rinko: {
    // 川崎鶴見臨港バス公式GTFS（ODPT）。2026-12-15追加: 便別公式時刻の
    // exact化用。パスは未認証アクセスで 403 "Require acl:consumerKey"
    // を返すことを確認済み（存在するフィード）。
    gtfs: "https://api.odpt.org/api/v4/files/odpt/KawasakiTsurumiRinkoBus/allrinko.zip?date=current",
    // GTFS-RT（2026-12-19追加: アプリの臨港バスリアルタイム対応）。
    // フィード名は Transitland のフィード記録
    // (f-kawasakitsurumirinkobus~allrinko~jp~rt) で確認済み。
    vehicle: "https://api.odpt.org/api/v4/gtfs/realtime/odpt_KawasakiTsurumiRinkoBus_allrinko_vehicle",
    trip_update: "https://api.odpt.org/api/v4/gtfs/realtime/odpt_KawasakiTsurumiRinkoBus_allrinko_trip_update",
    alert: "https://api.odpt.org/api/v4/gtfs/realtime/odpt_KawasakiTsurumiRinkoBus_allrinko_alert",
  },
  nishitokyo: {
    // 西東京バス公式GTFS / GTFS-RT（ODPT、2026-12-23追加）。
    // フィード名は Transitland の記録
    // (f-nishitokyobus~ntbus~jp~rt) と国交省GTFS-RT調査で確認済み。
    gtfs: "https://api.odpt.org/api/v4/files/odpt/NishiTokyoBus/NTBus.zip?date=current",
    vehicle: "https://api.odpt.org/api/v4/gtfs/realtime/odpt_NishiTokyoBus_NTBus_vehicle",
    trip_update: "https://api.odpt.org/api/v4/gtfs/realtime/odpt_NishiTokyoBus_NTBus_trip_update",
    alert: "https://api.odpt.org/api/v4/gtfs/realtime/odpt_NishiTokyoBus_NTBus_alert",
  },
  kanto: {
    // 関東バス公式GTFS / GTFS-RT（ODPT、2026-12-23追加）。
    // フィード名は Transitland の記録
    // (f-kantobus~alllines~jp~rt) と国交省GTFS-RT調査で確認済み。
    gtfs: "https://api.odpt.org/api/v4/files/odpt/KantoBus/AllLines.zip?date=current",
    vehicle: "https://api.odpt.org/api/v4/gtfs/realtime/odpt_KantoBus_AllLines_vehicle",
    trip_update: "https://api.odpt.org/api/v4/gtfs/realtime/odpt_KantoBus_AllLines_trip_update",
    alert: "https://api.odpt.org/api/v4/gtfs/realtime/odpt_KantoBus_AllLines_alert",
  },
  operators: {
    // ODPT事業者一覧（ID確認用）。国際興業・相鉄・神奈中・東武など
    // JSON時刻表事業者の odpt.Operator ID を確定してから
    // /{op}/{poles,patterns,timetables} を追加するための確認経路。
    list: "https://api.odpt.org/api/v4/odpt:Operator",
  },
  tokyu: {
    poles: "https://api.odpt.org/api/v4/odpt:BusstopPole?odpt:operator=odpt.Operator:TokyuBus",
    patterns: "https://api.odpt.org/api/v4/odpt:BusroutePattern?odpt:operator=odpt.Operator:TokyuBus",
    timetables: "https://api.odpt.org/api/v4/odpt:BusTimetable?odpt:operator=odpt.Operator:TokyuBus",
    pole_timetables: "https://api.odpt.org/api/v4/odpt:BusstopPoleTimetable?odpt:operator=odpt.Operator:TokyuBus",
  },
};

const CACHE_SECONDS = 20;

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "*",
};

// ---- 小田急バス公式接近情報（odakyu.bus-navigation.jp） ----
// 公式ページはサーバーレンダリングHTML。構造（2026-12-12実測）:
//  search.htm?from=<停留所名> … singpoleClick(<key>) と「<停留所名>:<のりば>」
//    の一覧。近隣の別停留所も混ざるため、名前が完全一致するのりばだけ使う。
//  bus.htm?fromSignpoleKey=<key> … 一覧部（busData detail START より前）に
//    pictogram（○個前の停留所を通過／始発停留所で発車待ち）＋ route_box
//    （系統・経由・行先・計画時刻・発車予測）が便ごとに並ぶ。
const ODAKYU_NAVI = "https://odakyu.bus-navigation.jp/wgsys/wgp";
const ODAKYU_CACHE_SECONDS = 25;

function odakyuText(htmlFragment) {
  return htmlFragment
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/\s+/g, " ")
    .trim();
}

// 全角英数字→半角（系統名「新１７」→「新17」）
function odakyuHalfWidth(s) {
  return String(s || "").replace(/[Ａ-Ｚａ-ｚ０-９]/g, (c) =>
    String.fromCharCode(c.charCodeAt(0) - 0xfee0)
  );
}

function odakyuParsePoles(html, stopName) {
  const poles = [];
  const seen = new Set();
  const re = /singpoleClick\((\d+)\)[\s\S]{0,400}?([^\s<:：]+)[:：](\d+)/g;
  let m;
  while ((m = re.exec(html)) !== null) {
    const key = m[1];
    const name = m[2];
    const pole = parseInt(m[3], 10);
    if (name !== stopName || seen.has(key)) continue;
    seen.add(key);
    poles.push({ key, pole });
    if (poles.length >= 12) break;
  }
  return poles;
}

function odakyuParseApproach(html, pole) {
  const listPart = html.split("<!-- busData detail START -->")[0];
  const entries = [];
  // pictogram（接近状況）ごとに分割し、その中の route_box を1便として読む
  const chunks = listPart.split("pictogram start");
  for (const chunk of chunks) {
    const boxAt = chunk.indexOf("route_box");
    if (boxAt < 0) continue;
    const head = odakyuText(chunk.slice(0, boxAt));
    const body = odakyuText(chunk.slice(chunk.indexOf(">", boxAt) + 1));
    const sched = body.match(/計画時刻\s*(\d{1,2}:\d{2})/);
    const pred = body.match(/発車予測\s*(\d{1,2}:\d{2})/);
    if (!sched || !pred) continue;
    // 「新１７ 日本映画大学 経由 聖マリアンナ医科大学 行き」/「百０１ 聖マリアンナ医科大学 行き」
    const headMatch = body.match(/^(.+?)\s+行き(?:\s|$)/);
    if (!headMatch) continue;
    const parts = headMatch[1].split(/\s+/).filter(Boolean);
    if (parts.length < 2) continue;
    const route = odakyuHalfWidth(parts[0]);
    let via = "";
    let dest = "";
    const viaAt = parts.indexOf("経由");
    if (viaAt >= 2 && viaAt < parts.length - 1) {
      via = parts.slice(1, viaAt).join(" ");
      dest = parts.slice(viaAt + 1).join(" ");
    } else {
      dest = parts.slice(1).join(" ");
    }
    if (!route || !dest) continue;
    const awayMatch = head.match(/(\d+|\*)\s*個前の停留所を通過/);
    entries.push({
      route,
      dest,
      via,
      sched: sched[1],
      pred: pred[1],
      pole,
      away: awayMatch && awayMatch[1] !== "*" ? parseInt(awayMatch[1], 10) : null,
      origin: head.includes("始発停留所で発車待ち"),
    });
  }
  return entries;
}

async function odakyuFetchText(url) {
  const res = await fetch(url, {
    headers: {
      "User-Agent":
        "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15",
      "Accept-Language": "ja",
    },
  });
  if (!res.ok) throw new Error(`upstream ${res.status}`);
  return await res.text();
}

async function handleOdakyuApproach(request, ctx) {
  const url = new URL(request.url);
  const stop = (url.searchParams.get("stop") || "").trim();
  const jsonHeaders = {
    ...CORS_HEADERS,
    "Content-Type": "application/json; charset=utf-8",
  };
  if (!stop || stop.length > 40 || /[<>"'\\]/.test(stop)) {
    return new Response(JSON.stringify({ error: "bad stop" }), {
      status: 400,
      headers: { ...jsonHeaders, "Cache-Control": "no-store" },
    });
  }
  const cache = caches.default;
  const cacheKey = new Request(
    `${url.origin}/odakyu/approach?stop=${encodeURIComponent(stop)}`,
    { method: "GET" }
  );
  const cached = await cache.match(cacheKey);
  if (cached) return cached;
  try {
    const searchHtml = await odakyuFetchText(
      `${ODAKYU_NAVI}/search.htm?tabName=signpoleTab&locale=ja&mapFlag=false&existYn=N&fromType=1&from=${encodeURIComponent(stop)}`
    );
    const poles = odakyuParsePoles(searchHtml, stop);
    const perPole = await Promise.all(
      poles.map(async ({ key, pole }) => {
        try {
          const html = await odakyuFetchText(
            `${ODAKYU_NAVI}/bus.htm?locale=ja&tabName=signpoleTab&fromType=1&from=${encodeURIComponent(stop)}&fromSignpoleKey=${key}`
          );
          return odakyuParseApproach(html, pole);
        } catch (e) {
          return [];
        }
      })
    );
    const entries = perPole.flat();
    const response = new Response(
      JSON.stringify({ stop, fetchedAt: Date.now(), poles: poles.length, entries }),
      {
        status: 200,
        headers: {
          ...jsonHeaders,
          "Cache-Control": `public, max-age=${ODAKYU_CACHE_SECONDS}`,
        },
      }
    );
    ctx.waitUntil(cache.put(cacheKey, response.clone()));
    return response;
  } catch (e) {
    // 原因切り分け用に、上流ステータス等の短い詳細だけ添える
    // （キーや個人情報は含まない）
    const detail = String((e && e.message) || e || "").slice(0, 120);
    return new Response(
      JSON.stringify({ error: "upstream fetch failed", detail }),
      {
        status: 502,
        headers: { ...jsonHeaders, "Cache-Control": "no-store" },
      }
    );
  }
}

// ---- 相鉄バス公式接近情報（sotetsu-bus.bus-navigation.jp） ----
// 小田急バスナビと同じNEC製システムで、URLの形も同じ
// （search.htm?from=<停留所名> → bus.htm?fromSignpoleKey=<key>）。
// 小田急との違い（2026-12-21実測）:
//  - のりば表記が「二俣川駅南口:１番のりば」のほか、方面別の
//    「国分:Ａ｜海老名駅方面」「国分:Ｂ｜国分寺台方面」形式がある。
//    横浜駅西口は完全一致ののりばが13個あるため上限は16。
//  - 接近一覧の時刻ラベルは「予定時刻」（乗車停留所が最初、着が2番目）
//    と「発車予測」。接近状況は route_box の中（詳細の後）に
//    「約○分で発車します （○停前を通過）」「（起点停留所で準備中）」
//    「（運行開始前）」の形で入る。pictogram部は空。
//  - 系統・行先は全角数字混じり（綾１１・左近山第６）なので半角化する。
//    コミュニティバスも対象（国分ルート・上今泉ルート・大谷・杉久保
//    ルート・You Bus 下今泉/門沢橋ルート・大和市のりあい北/南ルート、
//    2026-12-21にのりば一覧で確認）。三井アウトレットシャトルは
//    系統欄が「-」、行先が「【直行】三井アウトレットパーク横浜
//    ベイサイド」表示。
const SOTETSU_NAVI = "https://sotetsu-bus.bus-navigation.jp/wgsys/wgp";
const SOTETSU_CACHE_SECONDS = 25;

function sotetsuParsePoles(html, stopName) {
  const poles = [];
  const seen = new Set();
  const re = /singpoleClick\((\d+)\)[\s\S]{0,400}?([^\s<:：]+)[:：]([^\s<]+)/g;
  let m;
  while ((m = re.exec(html)) !== null) {
    const key = m[1];
    // 公式表記は全角数字混じり（左近山第６）なので半角化して比べる。
    // 近隣の別停留所も混ざるため、名前が完全一致するのりばだけ使う。
    if (odakyuHalfWidth(m[2]) !== odakyuHalfWidth(stopName)) continue;
    if (seen.has(key)) continue;
    seen.add(key);
    poles.push({
      key,
      pole: odakyuHalfWidth(m[3]).replace(/番のりば$/, ""),
    });
    if (poles.length >= 16) break;
  }
  return poles;
}

function sotetsuParseApproach(html, pole) {
  const listPart = html.split("<!-- busData detail START -->")[0];
  const entries = [];
  // route_box ごとに分割し、その中を1便として読む
  const chunks = listPart.split("route_box");
  for (let i = 1; i < chunks.length; i++) {
    const body = odakyuText(chunks[i].slice(chunks[i].indexOf(">") + 1));
    const sched = body.match(/予定時刻\s*(\d{1,2}:\d{2})/);
    const pred = body.match(/発車予測\s*(\d{1,2}:\d{2})/);
    if (!sched || !pred) continue;
    // 「旭６ 左近山・市沢町 経由 東戸塚駅西口 行き」/「綾１１ 海老名駅 行き」
    const headMatch = body.match(/^(.+?)\s+行き(?:\s|$)/);
    if (!headMatch) continue;
    const parts = headMatch[1].split(/\s+/).filter(Boolean);
    if (parts.length < 2) continue;
    const route = odakyuHalfWidth(parts[0]);
    let via = "";
    let dest = "";
    const viaAt = parts.indexOf("経由");
    if (viaAt >= 2 && viaAt < parts.length - 1) {
      via = parts.slice(1, viaAt).join(" ");
      dest = parts.slice(viaAt + 1).join(" ");
    } else {
      dest = parts.slice(1).join(" ");
    }
    dest = odakyuHalfWidth(dest);
    via = odakyuHalfWidth(via);
    if (!route || !dest) continue;
    const awayMatch = body.match(/[（(](\d+)\s*停前を通過/);
    entries.push({
      route,
      dest,
      via,
      sched: sched[1],
      pred: pred[1],
      pole,
      away: awayMatch ? parseInt(awayMatch[1], 10) : null,
      // 起点で発車待ち（awayが付くこともある）と、まだ運行を
      // 開始していない便（away無し）は区別して返す。
      origin: body.includes("起点停留所で準備中"),
      notStarted: body.includes("運行開始前"),
    });
  }
  return entries;
}

async function handleSotetsuApproach(request, ctx) {
  const url = new URL(request.url);
  const stop = (url.searchParams.get("stop") || "").trim();
  const jsonHeaders = {
    ...CORS_HEADERS,
    "Content-Type": "application/json; charset=utf-8",
  };
  if (!stop || stop.length > 40 || /[<>"'\\]/.test(stop)) {
    return new Response(JSON.stringify({ error: "bad stop" }), {
      status: 400,
      headers: { ...jsonHeaders, "Cache-Control": "no-store" },
    });
  }
  const cache = caches.default;
  const cacheKey = new Request(
    `${url.origin}/sotetsu/approach?stop=${encodeURIComponent(stop)}`,
    { method: "GET" }
  );
  const cached = await cache.match(cacheKey);
  if (cached) return cached;
  try {
    let searchHtml;
    try {
      searchHtml = await odakyuFetchText(
        `${SOTETSU_NAVI}/search.htm?tabName=signpoleTab&locale=ja&mapFlag=false&existYn=N&fromType=1&from=${encodeURIComponent(stop)}`
      );
    } catch (e) {
      // 上流が接続を切ることがあるため1回だけ再試行（のりば取得と同じ）
      await new Promise((resolve) => setTimeout(resolve, 400));
      searchHtml = await odakyuFetchText(
        `${SOTETSU_NAVI}/search.htm?tabName=signpoleTab&locale=ja&mapFlag=false&existYn=N&fromType=1&from=${encodeURIComponent(stop)}`
      );
    }
    const poles = sotetsuParsePoles(searchHtml, stop);
    // のりばを一斉に並列取得すると上流に接続を切られることがある
    // （2026-12-21実測: 横浜駅西口13のりば並列で全滅・502）。
    // 並列3まで・失敗したら1回だけ間を置いて再試行する。
    const perPole = poles.map(() => []);
    let poleIx = 0;
    async function poleWorker() {
      while (poleIx < poles.length) {
        const ix = poleIx++;
        const { key, pole } = poles[ix];
        for (let attempt = 0; attempt < 2; attempt++) {
          try {
            const html = await odakyuFetchText(
              `${SOTETSU_NAVI}/bus.htm?locale=ja&tabName=signpoleTab&fromType=1&from=${encodeURIComponent(stop)}&fromSignpoleKey=${key}`
            );
            perPole[ix] = sotetsuParseApproach(html, pole);
            break;
          } catch (e) {
            if (attempt === 0)
              await new Promise((resolve) => setTimeout(resolve, 300));
          }
        }
      }
    }
    await Promise.all([poleWorker(), poleWorker(), poleWorker()]);
    // 同じのりば番号で key が複数ある停留所（横浜駅西口の８番など）では
    // 同じ便が重複して返ることがあるため、便の同一性で除く。
    const seenEntry = new Set();
    const entries = perPole.flat().filter((e) => {
      const k = [e.route, e.dest, e.sched, e.pred, e.away].join("|");
      if (seenEntry.has(k)) return false;
      seenEntry.add(k);
      return true;
    });
    const response = new Response(
      JSON.stringify({ stop, fetchedAt: Date.now(), poles: poles.length, entries }),
      {
        status: 200,
        headers: {
          ...jsonHeaders,
          "Cache-Control": `public, max-age=${SOTETSU_CACHE_SECONDS}`,
        },
      }
    );
    ctx.waitUntil(cache.put(cacheKey, response.clone()));
    return response;
  } catch (e) {
    const detail = String((e && e.message) || e || "").slice(0, 120);
    return new Response(
      JSON.stringify({ error: "upstream fetch failed", detail }),
      {
        status: 502,
        headers: { ...jsonHeaders, "Cache-Control": "no-store" },
      }
    );
  }
}

// ---- 江ノ電バス公式接近情報（enoden-bus.bus-navigation.jp） ----
// 小田急・相鉄と同じNEC製システムで、URLの形も同じ
// （search.htm?from=<停留所名> → bus.htm?fromSignpoleKey=<key>）。
// 実測（2026-12-22未明、運行終了後）: 藤沢駅南口ののりばは
// 「藤沢駅南口:1番」「藤沢駅南口:降車場」形式（数字は半角・全角
// 混じり）。接近一覧の時刻ラベルは「予定時刻」「発車予測」、
// 接近状況は「○個前の停留所を通過」「始発停留所で発車待ち」
// （公式ページの索引スニペットで確認）。系統・行先は全角混じり
// （Ｆ１）なので半角化する。車番は一覧には出ない（車種のみ）。
const ENODEN_NAVI = "https://enoden-bus.bus-navigation.jp/wgsys/wgp";
const ENODEN_CACHE_SECONDS = 25;

function enodenParsePoles(html, stopName) {
  const poles = [];
  const seen = new Set();
  const re = /singpoleClick\((\d+)\)[\s\S]{0,400}?([^\s<:：]+)[:：]([^\s<]+)/g;
  let m;
  while ((m = re.exec(html)) !== null) {
    const key = m[1];
    if (odakyuHalfWidth(m[2]) !== odakyuHalfWidth(stopName)) continue;
    if (seen.has(key)) continue;
    seen.add(key);
    poles.push({
      key,
      pole: odakyuHalfWidth(m[3]).replace(/番のりば$/, "").replace(/番$/, ""),
    });
    if (poles.length >= 16) break;
  }
  return poles;
}

function enodenParseApproach(html, pole) {
  const listPart = html.split("<!-- busData detail START -->")[0];
  const entries = [];
  const chunks = listPart.split("pictogram start");
  for (const chunk of chunks) {
    const boxAt = chunk.indexOf("route_box");
    if (boxAt < 0) continue;
    const head = odakyuText(chunk.slice(0, boxAt));
    const body = odakyuText(chunk.slice(chunk.indexOf(">", boxAt) + 1));
    const sched = body.match(/(?:予定時刻|計画時刻)\s*(\d{1,2}:\d{2})/);
    const pred = body.match(/発車予測\s*(\d{1,2}:\d{2})/);
    if (!sched || !pred) continue;
    const headMatch = body.match(/^(.+?)\s+行き(?:\s|$)/);
    if (!headMatch) continue;
    const parts = headMatch[1].split(/\s+/).filter(Boolean);
    if (parts.length < 2) continue;
    const route = odakyuHalfWidth(parts[0]);
    let via = "";
    let dest = "";
    const viaAt = parts.indexOf("経由");
    if (viaAt >= 2 && viaAt < parts.length - 1) {
      via = parts.slice(1, viaAt).join(" ");
      dest = parts.slice(viaAt + 1).join(" ");
    } else {
      dest = parts.slice(1).join(" ");
    }
    dest = odakyuHalfWidth(dest);
    via = odakyuHalfWidth(via);
    if (!route || !dest) continue;
    const awayText = head + " " + body;
    const awayMatch =
      awayText.match(/(\d+)\s*個前の停留所を通過/) ||
      awayText.match(/[（(](\d+)\s*停前を通過/);
    entries.push({
      route,
      dest,
      via,
      sched: sched[1],
      pred: pred[1],
      pole,
      away: awayMatch ? parseInt(awayMatch[1], 10) : null,
      origin:
        awayText.includes("始発停留所で発車待ち") ||
        awayText.includes("起点停留所で準備中"),
      notStarted: awayText.includes("運行開始前"),
    });
  }
  return entries;
}

async function handleEnodenApproach(request, ctx) {
  const url = new URL(request.url);
  const stop = (url.searchParams.get("stop") || "").trim();
  const jsonHeaders = {
    ...CORS_HEADERS,
    "Content-Type": "application/json; charset=utf-8",
  };
  if (!stop || stop.length > 40 || /[<>"'\\]/.test(stop)) {
    return new Response(JSON.stringify({ error: "bad stop" }), {
      status: 400,
      headers: { ...jsonHeaders, "Cache-Control": "no-store" },
    });
  }
  const cache = caches.default;
  const cacheKey = new Request(
    `${url.origin}/enoden/approach?stop=${encodeURIComponent(stop)}`,
    { method: "GET" }
  );
  const cached = await cache.match(cacheKey);
  if (cached) return cached;
  try {
    let searchHtml;
    try {
      searchHtml = await odakyuFetchText(
        `${ENODEN_NAVI}/search.htm?tabName=signpoleTab&locale=ja&mapFlag=false&existYn=N&fromType=1&from=${encodeURIComponent(stop)}`
      );
    } catch (e) {
      await new Promise((resolve) => setTimeout(resolve, 400));
      searchHtml = await odakyuFetchText(
        `${ENODEN_NAVI}/search.htm?tabName=signpoleTab&locale=ja&mapFlag=false&existYn=N&fromType=1&from=${encodeURIComponent(stop)}`
      );
    }
    const poles = enodenParsePoles(searchHtml, stop);
    // 相鉄と同じく、のりば取得は並列3まで・失敗時は1回だけ再試行。
    const perPole = poles.map(() => []);
    let poleIx = 0;
    async function poleWorker() {
      while (poleIx < poles.length) {
        const ix = poleIx++;
        const { key, pole } = poles[ix];
        for (let attempt = 0; attempt < 2; attempt++) {
          try {
            const html = await odakyuFetchText(
              `${ENODEN_NAVI}/bus.htm?locale=ja&tabName=signpoleTab&fromType=1&from=${encodeURIComponent(stop)}&fromSignpoleKey=${key}`
            );
            perPole[ix] = enodenParseApproach(html, pole);
            break;
          } catch (e) {
            if (attempt === 0)
              await new Promise((resolve) => setTimeout(resolve, 300));
          }
        }
      }
    }
    await Promise.all([poleWorker(), poleWorker(), poleWorker()]);
    const seenEntry = new Set();
    const entries = perPole.flat().filter((e) => {
      const k = [e.route, e.dest, e.sched, e.pred, e.away].join("|");
      if (seenEntry.has(k)) return false;
      seenEntry.add(k);
      return true;
    });
    const response = new Response(
      JSON.stringify({ stop, fetchedAt: Date.now(), poles: poles.length, entries }),
      {
        status: 200,
        headers: {
          ...jsonHeaders,
          "Cache-Control": `public, max-age=${ENODEN_CACHE_SECONDS}`,
        },
      }
    );
    ctx.waitUntil(cache.put(cacheKey, response.clone()));
    return response;
  } catch (e) {
    const detail = String((e && e.message) || e || "").slice(0, 120);
    return new Response(
      JSON.stringify({ error: "upstream fetch failed", detail }),
      {
        status: 502,
        headers: { ...jsonHeaders, "Cache-Control": "no-store" },
      }
    );
  }
}

// ---- 川崎市バス公式接近情報（kcbn.bus-navigation.jp） ----
// 小田急・相鉄・江ノ電と同じNEC製システムで、URLの形も同じ
// （search.htm?from=<停留所名> → bus.htm?fromSignpoleKey=<key>）。
// 実測（2026-12-22、新百合丘駅前・溝口駅南口・川崎駅・
// 鷲ヶ峰営業所前）:
//  - のりば一覧は route_link の「<停留所名>:１番のりば」形式の
//    ほか、新百合丘駅前・鷲ヶ峰営業所前など番号なしの
//    「<停留所名>:」形式がある（小田急式の名前:数字正規表現では
//    拾えない）。
//  - 接近一覧の時刻ラベルは「計画時刻」、発車予測は画面に出ず
//    HTMLコメント <!-- 発車予測 HH:MM --> にだけある（画面は
//    「約N分で発車します」）。コメントを消す前に拾う。
//  - 接近状況は「○個前の停留所を通過」「*個前の停留所を通過」
//    「始発停留所で発車待ち」。始発便でも前運用の遅れを引き継いだ
//    発車予測が出る（溝18鷲ヶ峰営業所前08:52発→予測09:04）。
const CITY_NAVI = "https://kcbn.bus-navigation.jp/wgsys/wgp";
const CITY_CACHE_SECONDS = 25;

function cityParsePoles(html, stopName) {
  const poles = [];
  const seen = new Set();
  const re =
    /singpoleClick\((\d+)\)"[^>]*class="route_link">[\s\S]{0,300}?([^\s<:：]+)[:：]([^\s<]*)/g;
  let m;
  while ((m = re.exec(html)) !== null) {
    const key = m[1];
    if (odakyuHalfWidth(m[2]) !== odakyuHalfWidth(stopName)) continue;
    if (seen.has(key)) continue;
    seen.add(key);
    poles.push({
      key,
      pole: odakyuHalfWidth(m[3] || "")
        .replace(/番のりば$/, "")
        .replace(/番$/, ""),
    });
    if (poles.length >= 16) break;
  }
  return poles;
}

function cityParseApproach(html, pole) {
  const listPart = html.split("<!-- busData detail START -->")[0];
  const entries = [];
  const chunks = listPart.split("pictogram start");
  for (const chunk of chunks) {
    const boxAt = chunk.indexOf("route_box");
    if (boxAt < 0) continue;
    const head = odakyuText(chunk.slice(0, boxAt));
    const rawBody = chunk.slice(chunk.indexOf(">", boxAt) + 1);
    const body = odakyuText(rawBody);
    const sched = body.match(/(?:計画時刻|予定時刻)\s*(\d{1,2}:\d{2})/);
    // 発車予測はコメント内（odakyuTextがコメントごと消すので生HTMLから）
    const pred =
      rawBody.match(/発車予測(?:\s|&nbsp;)*(\d{1,2}:\d{2})/) ||
      body.match(/発車予測\s*(\d{1,2}:\d{2})/);
    if (!sched || !pred) continue;
    const headMatch = body.match(/^(.+?)\s+行き(?:\s|$)/);
    if (!headMatch) continue;
    const parts = headMatch[1].split(/\s+/).filter(Boolean);
    if (parts.length < 2) continue;
    const route = odakyuHalfWidth(parts[0]);
    let via = "";
    let dest = "";
    const viaAt = parts.indexOf("経由");
    if (viaAt >= 2 && viaAt < parts.length - 1) {
      via = parts.slice(1, viaAt).join(" ");
      dest = parts.slice(viaAt + 1).join(" ");
    } else {
      dest = parts.slice(1).join(" ");
    }
    dest = odakyuHalfWidth(dest);
    via = odakyuHalfWidth(via);
    if (!route || !dest) continue;
    const awayText = head + " " + body;
    const awayMatch = awayText.match(/(\d+)\s*個前の停留所を通過/);
    entries.push({
      route,
      dest,
      via,
      sched: sched[1],
      pred: pred[1],
      pole,
      away: awayMatch ? parseInt(awayMatch[1], 10) : null,
      origin: awayText.includes("始発停留所で発車待ち"),
    });
  }
  return entries;
}

async function handleCityApproach(request, ctx) {
  const url = new URL(request.url);
  const stop = (url.searchParams.get("stop") || "").trim();
  const jsonHeaders = {
    ...CORS_HEADERS,
    "Content-Type": "application/json; charset=utf-8",
  };
  if (!stop || stop.length > 40 || /[<>"'\\]/.test(stop)) {
    return new Response(JSON.stringify({ error: "bad stop" }), {
      status: 400,
      headers: { ...jsonHeaders, "Cache-Control": "no-store" },
    });
  }
  const cache = caches.default;
  const cacheKey = new Request(
    `${url.origin}/city/approach?stop=${encodeURIComponent(stop)}`,
    { method: "GET" }
  );
  const cached = await cache.match(cacheKey);
  if (cached) return cached;
  try {
    let searchHtml;
    try {
      searchHtml = await odakyuFetchText(
        `${CITY_NAVI}/search.htm?tabName=signpoleTab&locale=ja&mapFlag=false&existYn=N&fromType=1&from=${encodeURIComponent(stop)}`
      );
    } catch (e) {
      await new Promise((resolve) => setTimeout(resolve, 400));
      searchHtml = await odakyuFetchText(
        `${CITY_NAVI}/search.htm?tabName=signpoleTab&locale=ja&mapFlag=false&existYn=N&fromType=1&from=${encodeURIComponent(stop)}`
      );
    }
    const poles = cityParsePoles(searchHtml, stop);
    const perPole = poles.map(() => []);
    let poleIx = 0;
    async function poleWorker() {
      while (poleIx < poles.length) {
        const ix = poleIx++;
        const { key, pole } = poles[ix];
        for (let attempt = 0; attempt < 2; attempt++) {
          try {
            const html = await odakyuFetchText(
              `${CITY_NAVI}/bus.htm?locale=ja&tabName=signpoleTab&fromType=1&bsid=2&from=${encodeURIComponent(stop)}&fromSignpoleKey=${key}`
            );
            perPole[ix] = cityParseApproach(html, pole);
            break;
          } catch (e) {
            if (attempt === 0)
              await new Promise((resolve) => setTimeout(resolve, 300));
          }
        }
      }
    }
    await Promise.all([poleWorker(), poleWorker(), poleWorker()]);
    const seenEntry = new Set();
    const entries = perPole.flat().filter((e) => {
      const k = [e.route, e.dest, e.sched, e.pred, e.away].join("|");
      if (seenEntry.has(k)) return false;
      seenEntry.add(k);
      return true;
    });
    const response = new Response(
      JSON.stringify({ stop, fetchedAt: Date.now(), poles: poles.length, entries }),
      {
        status: 200,
        headers: {
          ...jsonHeaders,
          "Cache-Control": `public, max-age=${CITY_CACHE_SECONDS}`,
        },
      }
    );
    ctx.waitUntil(cache.put(cacheKey, response.clone()));
    return response;
  } catch (e) {
    const detail = String((e && e.message) || e || "").slice(0, 120);
    return new Response(
      JSON.stringify({ error: "upstream fetch failed", detail }),
      {
        status: 502,
        headers: { ...jsonHeaders, "Cache-Control": "no-store" },
      }
    );
  }
}

// ---- 東急バス公式接近情報（tokyu.bus-location.jp） ----
// 公式ページはサーバーレンダリングHTML。構造（2026-12-15実測）:
//  navi?VID=ssp&EID=nt&DSN=<停留所名> … 候補停留所の <option value=DSMK>
//    一覧。近隣の別停留所も混ざるため、名前が完全一致するものだけ使う。
//  navi?VID=lsp&EID=nt&DSMK=<キー> … のりば一覧。poleLinkProc('nt','<DPMK>')
//    の後にそののりばの【系統】行先が並ぶ。
//  navi?VID=ldt&EID=nt&DSMK=<キー>&DPMK=<キー> … 接近情報。sekkinListTbl の
//    中で「乗車停留所」「１つ前の停留所」…の行とバス行（businfo）が交互に
//    並ぶ。「Nつ前の停留所」行の直後のバス行は Nつ前の停留所を通過済み
//    （実測2026-12-15：始発停留所で発車待ちのバスは、乗車停留所から
//    始発までの停留所数ちょうどの「Nつ前」行の直後に出る）。乗車
//    停留所行の直後なら乗車停留所を通過済み／到着済み（away=0）。
//    表示は「あ２９ (折)桜田調行【 04分待ち 】」形式で、
//    行先は略称（桜田調＝桜アベニュー経由 田園調布学園大学キャンパス）。
//    (折) は終点到着後の折り返し先表示＝このバスの現在の行先は乗車
//    停留所（終点）で、表示ラベルは次の便の行先。終) も同様の終点系表示。
const TOKYU_NAVI = "https://tokyu.bus-location.jp/blsys/navi";
const TOKYU_CACHE_SECONDS = 25;
const TOKYU_POLE_CACHE_SECONDS = 86400;

function tokyuText(htmlFragment) {
  return htmlFragment
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/\s+/g, " ")
    .trim();
}

// 半角英数字→全角（系統名「あ29」→「あ２９」、公式表示との照合用）
function tokyuFullWidth(s) {
  return String(s || "").replace(/[A-Za-z0-9]/g, (c) =>
    String.fromCharCode(c.charCodeAt(0) + 0xfee0)
  );
}

async function tokyuFetchText(params) {
  const qs = new URLSearchParams(params).toString();
  const res = await fetch(`${TOKYU_NAVI}?${qs}`, {
    headers: {
      "User-Agent":
        "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15",
      "Accept-Language": "ja",
    },
  });
  if (!res.ok) throw new Error(`upstream ${res.status}`);
  return await res.text();
}

// 停留所名→DSMK（完全一致のみ）
function tokyuParseStopKey(html, stopName) {
  const re = /<option value="(\d+)"[^>]*\/?>([^<\n]+)/g;
  let m;
  while ((m = re.exec(html)) !== null) {
    if (m[2].trim() === stopName) return m[1];
  }
  return null;
}

// のりば一覧：DPMKと、そののりばの【系統】行先一覧
function tokyuParsePoles(html) {
  const poles = [];
  const parts = html.split(/poleLinkProc\('nt','(\d+)'\)/);
  for (let i = 1; i + 1 < parts.length; i += 2) {
    const dpmk = parts[i];
    // 次ののりば行が始まるまでの範囲だけ見る（末尾の案内文を拾わない）
    const seg = tokyuText(parts[i + 1].slice(0, 4000));
    const services = [];
    const re = /【([^】]+)】\s*([^\s]+)/g;
    let m;
    while ((m = re.exec(seg)) !== null) {
      services.push({ route: odakyuHalfWidth(m[1].trim()), dest: m[2].trim() });
      if (services.length >= 20) break;
    }
    if (!poles.some((p) => p.dpmk === dpmk)) poles.push({ dpmk, services });
    if (poles.length >= 12) break;
  }
  return poles;
}

// 接近情報ページ→便一覧。routeFilter（半角系統名）指定時はその系統だけ。
function tokyuParseApproach(html, pole, routeFilter) {
  const entries = [];
  const tblAt = html.indexOf("sekkinListTbl");
  if (tblAt < 0) return entries;
  const tbl = html.slice(tblAt).split("</table>")[0];
  const pageTimeMatch = tokyuText(html).match(/(\d{1,2}:\d{2})\s*時点の情報/);
  const pageTime = pageTimeMatch ? pageTimeMatch[1] : null;
  let marker = 0; // 直前の停留所行が「markerつ前の停留所」（乗車停留所行は0）
  const rowRe = /<tr[^>]*>([\s\S]*?)<\/tr>/g;
  let row;
  while ((row = rowRe.exec(tbl)) !== null) {
    const text = tokyuText(row[1]);
    const markerMatch = text.match(/^([０-９\d]+)つ前の停留所$/);
    if (markerMatch) {
      marker = parseInt(odakyuHalfWidth(markerMatch[1]), 10);
      continue;
    }
    if (!row[1].includes("businfo") || !text) continue;
    // 「あ２９ (折)桜田調行【 04分待ち 】」「た７１ (折)たま駅行【到着済】」
    // 「た２６・あ２７ 終）す団地行【 04分待ち 】」
    const m = text.match(
      /^(\S+)\s+(?:[(（](折)[)）]|(終)[)）])?\s*(.+?)行【\s*(到着済|(\d+)分待ち)\s*】$/
    );
    if (!m) continue;
    const route = odakyuHalfWidth(m[1].trim());
    if (routeFilter && route.split("・").indexOf(routeFilter) < 0) continue;
    const arrived = m[5] === "到着済";
    entries.push({
      route,
      label: m[4].trim(),
      turnaround: !!m[2],
      final: !!m[3],
      wait: arrived ? 0 : parseInt(m[6], 10),
      arrived,
      // 通過済みの停留所が乗車停留所から何個前か（到着済みは0）
      away: arrived ? 0 : marker,
      pole: pole.dpmk,
      poleServices: pole.services,
      pageTime,
    });
  }
  return entries;
}

async function handleTokyuApproach(request, ctx) {
  const url = new URL(request.url);
  const stop = (url.searchParams.get("stop") || "").trim();
  const route = (url.searchParams.get("route") || "").trim();
  const jsonHeaders = {
    ...CORS_HEADERS,
    "Content-Type": "application/json; charset=utf-8",
  };
  if (
    !stop ||
    stop.length > 40 ||
    /[<>"'\\]/.test(stop) ||
    (route && (route.length > 12 || /[<>"'\\]/.test(route)))
  ) {
    return new Response(JSON.stringify({ error: "bad stop" }), {
      status: 400,
      headers: { ...jsonHeaders, "Cache-Control": "no-store" },
    });
  }
  const cache = caches.default;
  const cacheKey = new Request(
    `${url.origin}/tokyu/approach?stop=${encodeURIComponent(stop)}&route=${encodeURIComponent(route)}`,
    { method: "GET" }
  );
  const cached = await cache.match(cacheKey);
  if (cached) return cached;
  try {
    // 停留所→のりば対応は静的なので1日キャッシュ（上流負荷を抑える）
    const poleCacheKey = new Request(
      `${url.origin}/tokyu/_poles?stop=${encodeURIComponent(stop)}&route=${encodeURIComponent(route)}`,
      { method: "GET" }
    );
    let poleInfo = null;
    const cachedPoles = await cache.match(poleCacheKey);
    if (cachedPoles) {
      try {
        poleInfo = await cachedPoles.json();
      } catch (e) {
        poleInfo = null;
      }
    }
    if (!poleInfo || !poleInfo.dsmk || !Array.isArray(poleInfo.poles)) {
      const searchHtml = await tokyuFetchText({
        VID: "ssp",
        EID: "nt",
        DSN: stop,
        ASN: "",
        FDSN: "0",
        FASN: "0",
        SCT: "2",
        PRM: "",
      });
      const dsmk = tokyuParseStopKey(searchHtml, stop);
      if (!dsmk) throw new Error("stop not found");
      const poleHtml = await tokyuFetchText({
        VID: "lsp",
        EID: "nt",
        DSMK: dsmk,
        DSN: stop,
        SCT: "2",
        PRM: "",
        FDSN: "0",
      });
      let poles = tokyuParsePoles(poleHtml);
      if (route) {
        // その系統が止まるのりばだけ取得する（必要な系統・停留所に絞る）
        poles = poles.filter((p) =>
          p.services.some((s) => s.route.split("・").indexOf(route) >= 0)
        );
      }
      poleInfo = { dsmk, poles };
      const poleResponse = new Response(JSON.stringify(poleInfo), {
        status: 200,
        headers: {
          ...jsonHeaders,
          "Cache-Control": `public, max-age=${TOKYU_POLE_CACHE_SECONDS}`,
        },
      });
      ctx.waitUntil(cache.put(poleCacheKey, poleResponse));
    }
    const perPole = await Promise.all(
      poleInfo.poles.map(async (pole) => {
        try {
          const html = await tokyuFetchText({
            VID: "ldt",
            EID: "nt",
            DSMK: poleInfo.dsmk,
            DPMK: pole.dpmk,
            SCT: "2",
            PRM: "",
            FDSN: "0",
          });
          return tokyuParseApproach(html, pole, route || null);
        } catch (e) {
          return [];
        }
      })
    );
    const entries = perPole.flat();
    const response = new Response(
      JSON.stringify({
        stop,
        route: route || null,
        fetchedAt: Date.now(),
        poles: poleInfo.poles.length,
        entries,
      }),
      {
        status: 200,
        headers: {
          ...jsonHeaders,
          "Cache-Control": `public, max-age=${TOKYU_CACHE_SECONDS}`,
        },
      }
    );
    ctx.waitUntil(cache.put(cacheKey, response.clone()));
    return response;
  } catch (e) {
    return new Response(JSON.stringify({ error: "upstream fetch failed" }), {
      status: 502,
      headers: { ...jsonHeaders, "Cache-Control": "no-store" },
    });
  }
}

// ---- 東急バス車両番号（NAVITIME混雑・接近情報） ----
// 公式バスナビ（tokyu.bus-location.jp）は車番を出さないが、東急バスの
// NAVITIME乗換・時刻表サービス（transfer.navitime.biz/tokyubus）の
// のりば別接近一覧は各バスを title="車両番号:1203" で持ち、系統・
// 行先・「N個前の停留所を発車【M分待ち】」・混雑アイコンが並ぶ
// （2026-12-22実測：恵32 五本木。未発車バスは 車両番号:1300_second＋
// 到着予定時刻）。アプリ側は端末から直接取得を先に試し、失敗時の
// フォールバックとしてこのエンドポイントを使う。返す entries は
// アプリ側パーサ（tokyuVehParseList）と同一形：
// {route,dest,veh,second,away,wait,predMins,arrived,congestion}。
// 停留所名→ノードID→のりば解決は静的なので1日キャッシュし、
// 接近一覧自体は25秒キャッシュで上流負荷を抑える。同名停留所が
// 複数残る場合は推測せず取得不可にする（アプリ側と同じ厳格さ）。
const TOKYU_VEH_NAVI = "https://transfer.navitime.biz/tokyubus";
const SOTETSU_VEH_NAVI = "https://transfer.navitime.biz/sotetsu";
const TOKYU_VEH_CACHE_SECONDS = 25;
const TOKYU_VEH_RESOLVE_CACHE_SECONDS = 86400;

async function tokyuVehFetchText(url) {
  const res = await fetch(url, {
    headers: {
      "User-Agent":
        "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15",
      "Accept-Language": "ja",
    },
  });
  if (!res.ok) throw new Error(`upstream ${res.status}`);
  return await res.text();
}

// 系統名の構成要素（「た26・27」→["た26","た27"]、アプリ側と同一）
function tokyuVehRouteComponents(routeStr) {
  const parts = String(routeStr || "").split("・");
  const out = [];
  let prefix = "";
  for (const part of parts) {
    let p = part.trim();
    if (!p) continue;
    if (/^\d+$/.test(p) && prefix) p = prefix + p;
    const m = /^([^\d]+)\d/.exec(p);
    if (m) prefix = m[1];
    if (!out.includes(p)) out.push(p);
  }
  return out;
}

// サジェスト一覧→完全一致するバス停ノードID（同名別場所は候補に残し、
// のりば一覧の系統で絞る。複数残れば取得不可）
function tokyuVehParseSuggest(html, stopName) {
  const ids = [];
  const seen = new Set();
  const re = /'id':\s*'(\d+)',\s*'name':'([^']+)',\s*'posType':'busstop'/g;
  let m;
  while ((m = re.exec(html)) !== null) {
    if (odakyuHalfWidth(m[2]) !== odakyuHalfWidth(stopName) || seen.has(m[1])) continue;
    seen.add(m[1]);
    ids.push(m[1]);
    if (ids.length >= 4) break;
  }
  return ids;
}

// のりば選択ページ→その系統が止まるのりばID
function tokyuVehParsePoles(html, route) {
  const poles = [];
  const seen = new Set();
  const re = /BusLocationSearchTargetCourse\?startId=\d+&(?:amp;)?poleId=(\d+)/g;
  const hits = [];
  let m;
  while ((m = re.exec(html)) !== null) {
    hits.push({ pole: m[1], end: m.index + m[0].length, start: m.index });
  }
  const routeRe = new RegExp(
    "(^|[,、\\s])" + route.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "(?=[\\s(（])"
  );
  for (let i = 0; i < hits.length; i++) {
    if (seen.has(hits[i].pole)) continue;
    seen.add(hits[i].pole);
    const seg = odakyuHalfWidth(
      tokyuText(
        html.slice(
          hits[i].end,
          i + 1 < hits.length ? hits[i + 1].start : hits[i].end + 3000
        )
      )
    );
    if (routeRe.test(seg)) poles.push(hits[i].pole);
    if (poles.length >= 4) break;
  }
  return poles;
}

// のりば別接近一覧（#resultList）→車両エントリ（アプリ側と同一形）
function tokyuVehParseList(html) {
  const entries = [];
  const listAt = String(html || "").indexOf('id="resultList"');
  if (listAt < 0) return entries;
  const list = html.slice(listAt);
  const liRe = /<li>([\s\S]*?)<\/li>/g;
  let li;
  while ((li = liRe.exec(list)) !== null) {
    const seg = li[1];
    const vehM = seg.match(/車両番号:([0-9A-Za-z-]+)(_second)?/);
    if (!vehM) continue;
    const routeM = seg.match(/class="courseName"[^>]*>([^<]+)</);
    const destM = seg.match(/class="destination-name"[^>]*>([^<]+)</);
    const infoM = seg.match(/class="info"[^>]*>([\s\S]*?)<\/div>/);
    const info = infoM ? tokyuText(infoM[1]) : "";
    const awayM = info.match(/(\d+)\s*個前の停留所を(?:発車|通過)/);
    const waitM = info.match(/【\s*(\d+)\s*分待ち\s*】/);
    const predM = info.match(/(\d{1,2})時(\d{1,2})分に到着予定/);
    const congM = seg.match(/congestion-(\d)\.png/);
    let dest = destM ? tokyuText(destM[1]) : "";
    dest = dest
      .replace(/[（(][^）)]*経由[^）)]*[）)]/g, "")
      .replace(/(ゆき|行き|行)$/, "")
      .trim();
    entries.push({
      route: routeM ? odakyuHalfWidth(tokyuText(routeM[1])) : "",
      dest,
      veh: vehM[1],
      second: !!vehM[2],
      away: awayM ? parseInt(awayM[1], 10) : null,
      wait: waitM ? parseInt(waitM[1], 10) : null,
      predMins: predM
        ? parseInt(predM[1], 10) * 60 + parseInt(predM[2], 10)
        : null,
      arrived: /まもなく到着|到着済/.test(info),
      congestion: congM ? parseInt(congM[1], 10) : null,
    });
    if (entries.length >= 40) break;
  }
  return entries;
}

async function handleNavitimeVehicles(request, ctx, op) {
  const naviBase = op === "sotetsu" ? SOTETSU_VEH_NAVI : TOKYU_VEH_NAVI;
  const url = new URL(request.url);
  const stop = (url.searchParams.get("stop") || "").trim();
  const route = odakyuHalfWidth((url.searchParams.get("route") || "").trim());
  const jsonHeaders = {
    ...CORS_HEADERS,
    "Content-Type": "application/json; charset=utf-8",
  };
  if (
    !stop ||
    stop.length > 40 ||
    /[<>"'\\]/.test(stop) ||
    !route ||
    route.length > 12 ||
    /[<>"'\\]/.test(route)
  ) {
    return new Response(JSON.stringify({ error: "bad stop" }), {
      status: 400,
      headers: { ...jsonHeaders, "Cache-Control": "no-store" },
    });
  }
  const cache = caches.default;
  const cacheKey = new Request(
    `${url.origin}/${op}/vehicles?stop=${encodeURIComponent(stop)}&route=${encodeURIComponent(route)}`,
    { method: "GET" }
  );
  const cached = await cache.match(cacheKey);
  if (cached) return cached;
  try {
    // 停留所名→ノードID→のりば解決は静的なので1日キャッシュ
    const resolveCacheKey = new Request(
      `${url.origin}/${op}/_vehpoles?stop=${encodeURIComponent(stop)}&route=${encodeURIComponent(route)}`,
      { method: "GET" }
    );
    let resolved = null;
    const cachedResolve = await cache.match(resolveCacheKey);
    if (cachedResolve) {
      try {
        resolved = await cachedResolve.json();
      } catch (e) {
        resolved = null;
      }
    }
    if (!resolved || !resolved.id || !Array.isArray(resolved.poles)) {
      const suggestHtml = await tokyuVehFetchText(
        `${naviBase}/smart/common/suggest/SuggestNodeList?input=` +
          `${encodeURIComponent(stop)}&offset=0&limit=10&type=html&nodeType=&target=`
      );
      const ids = tokyuVehParseSuggest(suggestHtml, stop);
      if (!ids.length) throw new Error("stop not found");
      const survivors = [];
      for (const id of ids) {
        const poleHtml = await tokyuVehFetchText(
          `${naviBase}/smart/location/BusLocationSearchTargetCourse?startId=${id}`
        );
        // のりばが1つだけの停留所は接近一覧そのものが返る
        if (poleHtml.includes('id="resultList"')) {
          survivors.push({ id, poles: [] });
          continue;
        }
        const poles = tokyuVehParsePoles(poleHtml, route);
        if (poles.length) survivors.push({ id, poles });
      }
      if (survivors.length !== 1) throw new Error("stop ambiguous");
      resolved = survivors[0];
      const resolveResponse = new Response(JSON.stringify(resolved), {
        status: 200,
        headers: {
          ...jsonHeaders,
          "Cache-Control": `public, max-age=${TOKYU_VEH_RESOLVE_CACHE_SECONDS}`,
        },
      });
      ctx.waitUntil(cache.put(resolveCacheKey, resolveResponse));
    }
    let entries = [];
    if (resolved.poles.length) {
      const perPole = await Promise.all(
        resolved.poles.map(async (pole) => {
          try {
            const html = await tokyuVehFetchText(
              `${naviBase}/smart/location/BusLocationSearchTargetCourse?startId=${resolved.id}&poleId=${pole}`
            );
            return tokyuVehParseList(html);
          } catch (e) {
            return [];
          }
        })
      );
      entries = perPole.flat();
    } else {
      const html = await tokyuVehFetchText(
        `${naviBase}/smart/location/BusLocationSearchTargetCourse?startId=${resolved.id}`
      );
      entries = tokyuVehParseList(html);
    }
    entries = entries.filter(
      (e) => tokyuVehRouteComponents(e.route).indexOf(route) >= 0
    );
    const response = new Response(
      JSON.stringify({
        stop,
        route,
        fetchedAt: Date.now(),
        poles: resolved.poles.length,
        entries,
      }),
      {
        status: 200,
        headers: {
          ...jsonHeaders,
          "Cache-Control": `public, max-age=${TOKYU_VEH_CACHE_SECONDS}`,
        },
      }
    );
    ctx.waitUntil(cache.put(cacheKey, response.clone()));
    return response;
  } catch (e) {
    return new Response(JSON.stringify({ error: "upstream fetch failed" }), {
      status: 502,
      headers: { ...jsonHeaders, "Cache-Control": "no-store" },
    });
  }
}

// ---- 国際興業バス公式接近情報（transfer-cloud.navitime.biz/5931bus） ----
// 公式接近情報は NAVITIME「乗換時刻表クラウド」の接近情報
// （?feature=busApproaching）。ODPT に国際興業バスのリアルタイムは無く
// （事業者一覧に国際興業なし、2026-12-16確認）、公式ページも CORS 無しの
// ため、ここで取得・解析してJSON化する（小田急・東急と同じ形）。
// 構造（2026-12-17実測）:
//  courses?busstop=<バス停ID> … 系統・時刻表・のりば一覧。各のりばに
//    approachings?departure-busstop=<ID>&pole=<12桁> の接近情報リンク、
//    冒頭に「直通先の降車バス停」セレクト（value=バス停ID、表示=停留所名）。
//  approachings?departure-busstop=<ID>&pole=<ID> … のりば別接近情報。
//    バスごとに系統・行先・定刻・到着予測（約○分後に到着／約○分の遅れ）・
//    「○個前の停留所を発車」「始発バス停出発前」が並ぶ（旧UI表示で確認、
//    現行UIも同項目。深夜は「現在バス接近情報はありません」）。
// 停留所名→バス停IDの検索APIは公開されていないため、主要ターミナルの
// courses ページ（直通先セレクト＝そのターミナルから直通する全停留所の
// ID対応表）を種に名前→ID対応表を作り、1日キャッシュする。対応表に
// 無い停留所は取得不可として返す（推測でIDを決め打ちしない）。
// 飯能営業所管内（飯能・東飯能・医大・南高麗系など）は対象外
// （利用者指示2026-12-17「飯能営業所以外対応」）: 飯能地区の停留所・
// 系統は接近情報を返さない。
const KOKUSAI_NAVI = "https://transfer-cloud.navitime.biz/5931bus";
const KOKUSAI_CACHE_SECONDS = 45;
const KOKUSAI_STALE_SECONDS = 600;
const KOKUSAI_MAP_CACHE_SECONDS = 604800;
// 種ターミナル（停留所名→バス停ID、公式ページで確認済みのものだけ）
const KOKUSAI_SEEDS = {
  "池袋駅西口": "00020001", "池袋駅東口": "00020126",
  "光が丘駅": "00020096", "練馬北町車庫": "00020077",
  "赤羽駅西口": "00020338", "赤羽駅東口": "00020235",
  "赤羽車庫": "00020359", "志村三丁目駅": "00020246",
  "高島平操車場": "00020280", "ときわ台駅": "00020174",
  "川口駅東口": "00020643", "西川口駅東口": "00020893",
  "西川口駅西口": "00020467", "東川口駅南口": "00020925",
  "東川口駅北口": "00020926", "鳩ヶ谷車庫": "00020967",
  "鳩ヶ谷駅西口": "00021045", "戸塚安行駅": "00021049",
  "草加駅西口": "00020673", "東浦和駅": "00021013",
  "新井宿駅": "00021044", "浦和駅西口": "00021083",
  "県庁前": "00021158", "志木駅東口": "00021278",
  "大宮駅東口": "00021364", "岩槻駅": "00021478",
  "浦和美園駅西口": "00021578",
};
// 飯能営業所管内の系統・停留所（対象外）
function kokusaiHannoRoute(route) {
  return /^(飯|医大|南高麗)/.test(String(route || ""));
}
function kokusaiHannoStop(name) {
  return /^(飯能|東飯能|名栗|名郷|湯の沢|中藤|上赤沢|中沢|双柳|宮沢|メッツァ|高麗|埼玉医大|西武飯能)/.test(
    String(name || "")
  );
}

// キャッシュとサーキットブレーカー（2026-12-18 修正）。
// workers.dev サブドメインでは Cache API（caches.default）が
// 永続化されず、従来の「25秒／1日キャッシュ」は実質無効だった。
// そのため1停留所の取得のたびに courses＋のりば全件（最大26件）、
// 種以外の停留所では対応表の種27件まで毎回上流を叩き、公式
// ページの WAF に 403 で弾かれるようになった（アプリ側表示
// 「国際興業バス接近情報取得不可（非表示）」の原因）。
// 対策: アイソレート内メモリ＋KV（COUNTS バインディング共用、
// キーは kokusai: 接頭辞でカウントとは分離）で対応表・のりばを
// 1日、接近情報を25秒キャッシュし、同一停留所の同時取得は
// 1本に束ねる。上流が 403/429 を返したら180秒間は上流を
// 叩かずに冷まし（直近の取得結果があればそれを返す）、
// ブロックを長引かせない。
const kokusaiMem = {
  stopMap: null,
  stopMapAt: 0,
  stopMapDone: [], // 対応表へ取り込み済みの種／ヒント停留所名
  poles: new Map(), // stop -> {at, busstopId, poles, poleRoutes}
  approach: new Map(), // stop|route -> {at, body}
  inflight: new Map(), // stop|route -> Promise<body>
  downUntil: 0,
  downDetail: "",
  downWrittenAt: 0,
  gateActive: 0,
  gateLastStart: 0,
  gateWaiters: [],
};
async function kokusaiKvGet(env, key) {
  try {
    return env && env.COUNTS ? await env.COUNTS.get(key, "json") : null;
  } catch (e) {
    return null;
  }
}
async function kokusaiKvPut(env, key, value, ttlSeconds) {
  try {
    if (env && env.COUNTS) {
      await env.COUNTS.put(key, JSON.stringify(value), {
        expirationTtl: ttlSeconds,
      });
    }
  } catch (e) { /* KV が無くてもメモリキャッシュで動く */ }
}

// 上流への同時接続と開始間隔を全体で絞る。路線図は両方向で
// 最大6アンカー停留所を同時に求めるため、アイソレート単位でも
// 開始をずらさないと一斉取得になって WAF に弾かれる。
async function kokusaiGateAcquire() {
  while (kokusaiMem.gateActive >= 2) {
    await new Promise((resolve) => kokusaiMem.gateWaiters.push(resolve));
  }
  const wait = kokusaiMem.gateLastStart + 250 - Date.now();
  if (wait > 0) await new Promise((resolve) => setTimeout(resolve, wait));
  kokusaiMem.gateActive++;
  kokusaiMem.gateLastStart = Date.now();
}
function kokusaiGateRelease() {
  kokusaiMem.gateActive = Math.max(0, kokusaiMem.gateActive - 1);
  const next = kokusaiMem.gateWaiters.shift();
  if (next) next();
}

async function kokusaiFetchText(url, env) {
  await kokusaiGateAcquire();
  try {
  const res = await fetch(url, {
    headers: {
      "User-Agent":
        "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1",
      "Accept":
        "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
      "Accept-Language": "ja-JP,ja;q=0.9",
      "Referer": `${KOKUSAI_NAVI}/`,
      "Sec-Fetch-Dest": "document",
      "Sec-Fetch-Mode": "navigate",
      "Sec-Fetch-Site": "same-origin",
      "Upgrade-Insecure-Requests": "1",
    },
  });
  if (!res.ok) {
    const kind = url.includes("/approachings")
      ? "approachings"
      : url.includes("/courses")
        ? "courses"
        : "upstream";
    const detail = `${kind} ${res.status}`;
    if (res.status === 403 || res.status === 429) {
      kokusaiMem.downUntil = Date.now() + 180000;
      kokusaiMem.downDetail = detail;
      // ブロック状態は KV にも残す。アイソレートは頻繁に入れ替わる
      // ため、メモリだけのサーキットブレーカーでは別アイソレートが
      // 冷まし期間中も上流を叩き続けてブロックを長引かせる。
      if (env && Date.now() - kokusaiMem.downWrittenAt > 30000) {
        kokusaiMem.downWrittenAt = Date.now();
        await kokusaiKvPut(
          env,
          "kokusai:down",
          { until: kokusaiMem.downUntil, detail },
          300
        );
      }
    }
    throw new Error(detail);
  }
  return await res.text();
  } finally {
    kokusaiGateRelease();
  }
}

// 上流への同時接続を絞る（種ターミナル27件＋のりば最大26件を
// 一斉に叩くと上流に弾かれたり Workers のサブリクエスト上限に
// 触れたりするため、並列数を制限して順に取得する）
async function kokusaiMapLimit(items, limit, fn) {
  const out = new Array(items.length);
  let next = 0;
  async function worker() {
    while (next < items.length) {
      const i = next++;
      out[i] = await fn(items[i], i);
    }
  }
  await Promise.all(
    Array.from({ length: Math.min(limit, items.length) }, worker)
  );
  return out;
}

// courses ページから 直通先セレクトの 停留所名→バス停ID を拾う
function kokusaiParseStopMap(html, map) {
  const re = /<option[^>]*value="(0002\d{4})"[^>]*>([^<]+)<\/option>/g;
  let m;
  while ((m = re.exec(html)) !== null) {
    const name = m[2].replace(/\s+/g, "").trim();
    if (name && !map[name]) map[name] = m[1];
  }
  return map;
}

// courses ページから のりば（pole ID）一覧を拾う
// （赤羽駅東口23のりば・川口駅東口26のりばまで実在するので
// 上限は32。取得は kokusaiMapLimit で並列数を絞る）
function kokusaiParsePoles(html) {
  const poles = [];
  const re = /approachings\?departure-busstop=\d+&(?:amp;)?pole=(\d{12})/g;
  let m;
  while ((m = re.exec(html)) !== null) {
    if (!poles.includes(m[1])) poles.push(m[1]);
    if (poles.length >= 32) break;
  }
  return poles;
}

// courses ページから のりば→系統一覧を拾う。系統指定の取得
// （路線図のアンカー停留所）では、その系統が止まるのりばだけを
// 取得する。ターミナルの全のりば（最大26件）を系統1本のために
// 毎回叩くのが WAF ブロックの主因だった。
function kokusaiParsePoleRoutes(html) {
  const re = /approachings\?departure-busstop=\d+&(?:amp;)?pole=(\d{12})/g;
  const hits = [];
  let m;
  while ((m = re.exec(html)) !== null) {
    hits.push({ pole: m[1], end: m.index + m[0].length, start: m.index });
  }
  const out = {};
  const routeRe =
    /([一-龥ぁ-んァ-ヶー]{1,3}[0-9０-９]{1,2}(?:[-−－][0-9０-９]{1,2})?[A-Za-zＡ-Ｚ]?)/g;
  for (let i = 0; i < hits.length; i++) {
    const seg = html.slice(
      hits[i].end,
      i + 1 < hits.length ? hits[i + 1].start : hits[i].end + 4000
    );
    const text = odakyuText(seg);
    const routes = [];
    let rm;
    routeRe.lastIndex = 0;
    while ((rm = routeRe.exec(text)) !== null) {
      const r = odakyuHalfWidth(rm[1]).replace(/−|－/g, "-");
      if (!routes.includes(r)) routes.push(r);
    }
    if (routes.length) out[hits[i].pole] = routes;
  }
  return out;
}

// approachings ページ→便一覧（小田急と同じ entries 形式）。
// 定刻が無い便は突き合わせできないため返さない。
// 実表示（2026-12-18 川口駅東口のりば12で確認）:
//  「川13 新郷支所経由峯八幡宮行 定刻 07:02 約1分遅れ 07:03予測
//    まもなく到着 当バス停始発」
//  「川25 横道経由安行出羽行 定刻 07:13 遅れなし あと約10分で到着
//    当バス停始発」
//  「川22-2 大竹経由 原行 定刻 07:08 約3分遅れ 07:11予測
//    あと約8分で到着 当バス停始発」
// 行先は「経由」の後ろだけを行先とし、経由地は via に分ける
// （アプリ側の行先照合は行先名そのものと比べるため）。
// 「行」は定刻の直前にあるものだけを行先の終わりとみなす
// （安行出羽のように行先名の中に「行」が入る場合に誤らない）。
function kokusaiParseApproach(html, pole) {
  const text = odakyuText(html);
  const entries = [];
  if (text.includes("現在バス接近情報はありません")) return entries;
  const re =
    /([一-龥ぁ-んァ-ヶー]{1,3}[0-9０-９]{1,2}(?:[-−－][0-9０-９]{1,2})?[A-Za-zＡ-Ｚ]?)\s+(.{1,40}?)(?:ゆき|行き|行)(?=\s+定刻)/g;
  let m;
  const hits = [];
  while ((m = re.exec(text)) !== null) {
    let dest = m[2].replace(/\s+/g, "");
    let via = "";
    const viaAt = dest.lastIndexOf("経由");
    if (viaAt >= 0) {
      via = dest.slice(0, viaAt);
      dest = dest.slice(viaAt + 2);
    }
    hits.push({
      route: odakyuHalfWidth(m[1]).replace(/−|－/g, "-"),
      dest,
      via,
      at: m.index,
    });
  }
  for (let i = 0; i < hits.length; i++) {
    const seg = text.slice(hits[i].at, i + 1 < hits.length ? hits[i + 1].at : hits[i].at + 220);
    const sched = seg.match(/定刻\s*(\d{1,2}:\d{2})/);
    if (!sched) continue;
    const waitM =
      seg.match(/あと約\s*(?:(\d+)\s*時間)?\s*(\d+)\s*分で到着/) ||
      seg.match(/約\s*(?:(\d+)\s*時間)?\s*(\d+)\s*分後に到着/);
    const delayM = seg.match(/約\s*(\d+)\s*分(?:の)?遅れ/);
    const predM =
      seg.match(/(\d{1,2}:\d{2})\s*予測/) ||
      seg.match(/(?:到着予測|予測時刻|到着予定)\s*(\d{1,2}:\d{2})/);
    const awayM = seg.match(
      /(\d+)\s*(?:個前|つ前)の(?:停留所|バス停)(?:を(?:発車|通過))?/
    );
    const origin =
      /当バス停始発|始発バス停出発前|始発停留所で発車待ち|始発バス停で発車待ち/.test(seg);
    const arrived = /まもなく到着|到着済/.test(seg);
    let pred = predM ? predM[1] : null;
    if (!pred && delayM) {
      const t = sched[1].split(":");
      const mins = parseInt(t[0], 10) * 60 + parseInt(t[1], 10) + parseInt(delayM[1], 10);
      pred = Math.floor(mins / 60) + ":" + String(mins % 60).padStart(2, "0");
    }
    if (!pred && /遅れなし/.test(seg)) pred = sched[1];
    if (!pred && waitM) {
      // 日本時間の現在時刻＋待ち分
      const wait = (waitM[1] ? parseInt(waitM[1], 10) * 60 : 0) +
        parseInt(waitM[2], 10);
      const nowJst = new Date(Date.now() + 9 * 3600 * 1000);
      const mins = nowJst.getUTCHours() * 60 + nowJst.getUTCMinutes() + wait;
      pred = Math.floor(mins / 60) % 24 + ":" + String(mins % 60).padStart(2, "0");
    }
    if (!pred) pred = sched[1];
    entries.push({
      route: hits[i].route,
      dest: hits[i].dest.replace(/[（(].*$/, ""),
      via: hits[i].via,
      sched: sched[1],
      pred,
      pole,
      // 始発バス停で発車待ちのバスは、乗車停留所が始発でない限り
      // 位置を置けないので away は付けない（まもなく到着でも同様）
      away: awayM
        ? parseInt(awayM[1], 10)
        : arrived && !origin
          ? 0
          : null,
      origin,
    });
  }
  return entries;
}

// 停留所名→バス停ID対応表（2026-12-18 再修正）。
// 路線図のアンカー停留所は種ターミナルではないため、従来は
// 対応表を作るのに種27件の courses を毎回（アイソレートが
// 替わるたびに）取得し、WAF に弾かれて路線図だけ取得不可に
// なっていた。対策:
//  - アプリが系統の始発／行先ターミナル名を hint で渡すので、
//    まずその1件の直通先一覧だけでアンカーを解決する。
//  - 対応表は増分構築し、取り込み済み種と一緒に KV へ残す。
//    途中で 403 になっても次回は続きからで、27件を最初から
//    叩き直さない。見つかった時点で止める。
async function kokusaiLoadStopMap(env) {
  if (kokusaiMem.stopMap) return;
  kokusaiMem.stopMap = { ...KOKUSAI_SEEDS };
  kokusaiMem.stopMapDone = [];
  kokusaiMem.stopMapAt = Date.now();
  const kv = await kokusaiKvGet(env, "kokusai:stopmap");
  if (kv && kv.map && typeof kv.map === "object") {
    kokusaiMem.stopMap = { ...KOKUSAI_SEEDS, ...kv.map };
    kokusaiMem.stopMapDone = Array.isArray(kv.done) ? kv.done : [];
    kokusaiMem.stopMapAt = kv.at || Date.now();
    // 1週間経ったら取り込み済みをリセットして少しずつ再確認する
    // （対応表自体は残すので解決は止まらない）。
    if (Date.now() - kokusaiMem.stopMapAt > KOKUSAI_MAP_CACHE_SECONDS * 1000) {
      kokusaiMem.stopMapDone = [];
      kokusaiMem.stopMapAt = Date.now();
    }
  }
}
async function kokusaiPersistStopMap(env) {
  await kokusaiKvPut(
    env,
    "kokusai:stopmap",
    {
      map: kokusaiMem.stopMap,
      done: kokusaiMem.stopMapDone,
      at: kokusaiMem.stopMapAt,
    },
    KOKUSAI_MAP_CACHE_SECONDS
  );
}
async function kokusaiResolveStopId(env, stop, hint) {
  if (KOKUSAI_SEEDS[stop]) return KOKUSAI_SEEDS[stop];
  await kokusaiLoadStopMap(env);
  if (kokusaiMem.stopMap[stop]) return kokusaiMem.stopMap[stop];
  const candidates = [];
  if (hint && hint !== stop) candidates.push(hint);
  for (const name of Object.keys(KOKUSAI_SEEDS)) {
    if (!candidates.includes(name)) candidates.push(name);
  }
  for (const name of candidates) {
    if (kokusaiMem.stopMapDone.includes(name)) continue;
    const id = KOKUSAI_SEEDS[name] || kokusaiMem.stopMap[name];
    if (!id) continue;
    let html;
    try {
      html = await kokusaiFetchText(
        `${KOKUSAI_NAVI}/courses?busstop=${id}`,
        env
      );
    } catch (e) {
      // 進捗を残してから失敗を返す（次回は続きから）。
      await kokusaiPersistStopMap(env);
      throw e;
    }
    kokusaiParseStopMap(html, kokusaiMem.stopMap);
    kokusaiMem.stopMapDone.push(name);
    await kokusaiPersistStopMap(env);
    if (kokusaiMem.stopMap[stop]) return kokusaiMem.stopMap[stop];
  }
  return null;
}

async function handleKokusaiApproach(request, env, ctx) {
  const url = new URL(request.url);
  const stop = (url.searchParams.get("stop") || "").trim();
  const route = (url.searchParams.get("route") || "").trim();
  const hint = (url.searchParams.get("hint") || "").trim();
  const jsonHeaders = {
    ...CORS_HEADERS,
    "Content-Type": "application/json; charset=utf-8",
  };
  if (
    !stop ||
    stop.length > 40 ||
    /[<>"'\\]/.test(stop) ||
    (route && (route.length > 12 || /[<>"'\\]/.test(route))) ||
    (hint && (hint.length > 40 || /[<>"'\\]/.test(hint)))
  ) {
    return new Response(JSON.stringify({ error: "bad stop" }), {
      status: 400,
      headers: { ...jsonHeaders, "Cache-Control": "no-store" },
    });
  }
  // 飯能営業所管内は対象外（利用者指示2026-12-17）
  if (kokusaiHannoStop(stop) || kokusaiHannoRoute(route)) {
    return new Response(
      JSON.stringify({ stop, route: route || null, excluded: "hanno", entries: [] }),
      { status: 200, headers: { ...jsonHeaders, "Cache-Control": "public, max-age=3600" } }
    );
  }
  const memKey = `${stop}|${route}`;
  const memHit = kokusaiMem.approach.get(memKey);
  // 接近情報は KV にも残す（アイソレート間共有）。45秒以内は
  // そのまま返し、上流が弾かれている間は10分以内の直近結果を
  // stale として返して表示を途切れさせない。
  const kvHit = await kokusaiKvGet(env, `kokusai:approach:${memKey}`);
  let staleBody = null;
  let staleAt = 0;
  for (const hit of [memHit, kvHit]) {
    const at = hit && (hit.at || (hit.body && hit.body.fetchedAt) || hit.fetchedAt);
    const body = hit && (hit.body || (Array.isArray(hit.entries) ? hit : null));
    if (body && at && at > staleAt) {
      staleBody = body;
      staleAt = at;
    }
  }
  if (staleBody && Date.now() - staleAt < KOKUSAI_CACHE_SECONDS * 1000) {
    return new Response(JSON.stringify(staleBody), {
      status: 200,
      headers: { ...jsonHeaders, "Cache-Control": `public, max-age=${KOKUSAI_CACHE_SECONDS}` },
    });
  }
  const staleUsable =
    staleBody && Date.now() - staleAt < KOKUSAI_STALE_SECONDS * 1000
      ? staleBody
      : null;
  // 上流ブロック中（メモリ／KV）は叩かずに冷ます。
  let downUntil = kokusaiMem.downUntil;
  let downDetail = kokusaiMem.downDetail;
  if (Date.now() >= downUntil) {
    const kvDown = await kokusaiKvGet(env, "kokusai:down");
    if (kvDown && kvDown.until > Date.now()) {
      downUntil = kvDown.until;
      downDetail = kvDown.detail || downDetail;
      kokusaiMem.downUntil = downUntil;
      kokusaiMem.downDetail = downDetail;
    }
  }
  if (Date.now() < downUntil) {
    if (staleUsable) {
      return new Response(JSON.stringify({ ...staleUsable, stale: true }), {
        status: 200,
        headers: { ...jsonHeaders, "Cache-Control": "no-store" },
      });
    }
    return new Response(
      JSON.stringify({
        error: "upstream fetch failed",
        detail: `${downDetail || "courses 403"} (cooling down)`,
      }),
      { status: 502, headers: { ...jsonHeaders, "Cache-Control": "no-store" } }
    );
  }
  // 同一停留所の同時取得は1本に束ねる
  if (kokusaiMem.inflight.has(memKey)) {
    try {
      const body = await kokusaiMem.inflight.get(memKey);
      return new Response(JSON.stringify(body), {
        status: 200,
        headers: { ...jsonHeaders, "Cache-Control": `public, max-age=${KOKUSAI_CACHE_SECONDS}` },
      });
    } catch (e) {
      if (staleUsable) {
        return new Response(JSON.stringify({ ...staleUsable, stale: true }), {
          status: 200,
          headers: { ...jsonHeaders, "Cache-Control": "no-store" },
        });
      }
      const detail = String((e && e.message) || e || "").slice(0, 120);
      return new Response(
        JSON.stringify({ error: "upstream fetch failed", detail }),
        {
          status: 502,
          headers: { ...jsonHeaders, "Cache-Control": "no-store" },
        }
      );
    }
  }
  const work = (async () => {
    const busstopId = await kokusaiResolveStopId(env, stop, hint);
    if (!busstopId) throw new Error("stop not found");
    // のりば一覧＋のりば別系統は静的なのでメモリ＋KVで1週間キャッシュ
    let poles = null;
    let poleRoutes = null;
    const memPoles = kokusaiMem.poles.get(stop);
    if (
      memPoles &&
      memPoles.busstopId === busstopId &&
      Date.now() - memPoles.at < KOKUSAI_MAP_CACHE_SECONDS * 1000
    ) {
      poles = memPoles.poles;
      poleRoutes = memPoles.poleRoutes || null;
    }
    if (!poles || !poles.length || (route && !poleRoutes)) {
      const kvPoles = await kokusaiKvGet(env, `kokusai:poles:${stop}`);
      if (kvPoles && kvPoles.busstopId === busstopId && Array.isArray(kvPoles.poles)) {
        poles = kvPoles.poles;
        poleRoutes = kvPoles.poleRoutes || null;
      }
    }
    if (!poles || !poles.length || (route && !poleRoutes)) {
      const coursesHtml = await kokusaiFetchText(
        `${KOKUSAI_NAVI}/courses?busstop=${busstopId}`,
        env
      );
      poles = kokusaiParsePoles(coursesHtml);
      poleRoutes = kokusaiParsePoleRoutes(coursesHtml);
      if (!poles.length) throw new Error("no poles");
      await kokusaiKvPut(
        env,
        `kokusai:poles:${stop}`,
        { busstopId, poles, poleRoutes },
        KOKUSAI_MAP_CACHE_SECONDS
      );
    }
    kokusaiMem.poles.set(stop, { at: Date.now(), busstopId, poles, poleRoutes });
    // 系統指定時はその系統ののりばだけ取得する。のりば別系統が
    // 全く読めなかった場合だけ全のりばへフォールバックする。
    let targetPoles = poles;
    if (route && poleRoutes && Object.keys(poleRoutes).length) {
      targetPoles = poles.filter(
        (pole) => poleRoutes[pole] && poleRoutes[pole].includes(route)
      );
      if (!targetPoles.length) {
        return {
          stop,
          route,
          fetchedAt: Date.now(),
          poles: 0,
          entries: [],
        };
      }
    }
    let poleFailures = 0;
    let lastPoleErr = null;
    const perPole = await kokusaiMapLimit(targetPoles, 2, async (pole) => {
      try {
        const html = await kokusaiFetchText(
          `${KOKUSAI_NAVI}/approachings?departure-busstop=${busstopId}&pole=${pole}`,
          env
        );
        return kokusaiParseApproach(html, pole);
      } catch (e) {
        poleFailures++;
        lastPoleErr = e;
        return [];
      }
    });
    // 全のりば失敗を「接近情報なし（正常）」と偽らない
    if (poleFailures >= targetPoles.length && lastPoleErr) throw lastPoleErr;
    let entries = perPole.flat().filter((e) => !kokusaiHannoRoute(e.route));
    if (route) entries = entries.filter((e) => e.route === route);
    return {
      stop,
      route: route || null,
      fetchedAt: Date.now(),
      poles: targetPoles.length,
      partial: poleFailures > 0 || undefined,
      entries,
    };
  })();
  kokusaiMem.inflight.set(memKey, work);
  try {
    const body = await work;
    kokusaiMem.approach.set(memKey, { at: body.fetchedAt, body });
    await kokusaiKvPut(
      env,
      `kokusai:approach:${memKey}`,
      body,
      KOKUSAI_STALE_SECONDS
    );
    return new Response(JSON.stringify(body), {
      status: 200,
      headers: { ...jsonHeaders, "Cache-Control": `public, max-age=${KOKUSAI_CACHE_SECONDS}` },
    });
  } catch (e) {
    if (staleUsable) {
      return new Response(JSON.stringify({ ...staleUsable, stale: true }), {
        status: 200,
        headers: { ...jsonHeaders, "Cache-Control": "no-store" },
      });
    }
    // 原因切り分け用に、上流ステータス等の短い詳細だけ添える
    // （キーや個人情報は含まない）
    const detail = String((e && e.message) || e || "").slice(0, 120);
    return new Response(
      JSON.stringify({ error: "upstream fetch failed", detail }),
      {
        status: 502,
        headers: { ...jsonHeaders, "Cache-Control": "no-store" },
      }
    );
  } finally {
    kokusaiMem.inflight.delete(memKey);
  }
}


// ---- 京急バス公式接近情報（transfer-cloud.navitime.biz/keikyubus） ----
// 2026-12-23追加（「京急バス全路線全停留所リアルタイム」）。
// 公式接近情報は2026-03-31にNAVITIME乗換時刻表クラウドへ移行
// （京急バス公式お知らせで確認）。国際興業（5931bus）と同形式:
// courses?busstop=<ID> の直通先一覧で停留所名→IDを解決し、
// approachings?departure-busstop=<ID>&pole=<12桁> を系統で絞って
// 解析する。種IDは公式ページの検索結果で確認できたものだけ
// （川崎駅00020086・羽田空港第2ターミナル00020104・大師橋下
// 00020144・北糀谷00020024・南糀谷00020030・川崎競馬場前
// 00020090・羽田空港二丁目00020119・京急EXイン羽田00020127）。
// アプリは端末直接取得を先に試し、ここはフォールバック
// （transfer-cloud の WAF は中継の出口を弾くことがあるため）。
const KEIKYU_NAVI = "https://transfer-cloud.navitime.biz/keikyubus";
const KEIKYU_SEEDS = {
  "川崎駅": "00020086", "羽田空港第2ターミナル": "00020104",
  "大師橋下": "00020144", "北糀谷": "00020024", "南糀谷": "00020030",
  "川崎競馬場前": "00020090", "羽田空港二丁目": "00020119",
  "京急EXイン羽田": "00020127", "本羽田二丁目": "00020141",
};
const keikyuMem = { stopMap: null, approach: new Map(), downUntil: 0 };
async function keikyuFetchText(url) {
  await kokusaiGateAcquire();
  try {
    const res = await fetch(url, { headers: {
      "User-Agent": "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1",
      "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
      "Accept-Language": "ja-JP,ja;q=0.9", "Referer": `${KEIKYU_NAVI}/`,
      "Sec-Fetch-Dest": "document", "Sec-Fetch-Mode": "navigate",
      "Sec-Fetch-Site": "same-origin", "Upgrade-Insecure-Requests": "1",
    }});
    if (!res.ok) {
      if (res.status === 403 || res.status === 429) keikyuMem.downUntil = Date.now() + 180000;
      throw new Error(`keikyu upstream ${res.status}`);
    }
    return await res.text();
  } finally { kokusaiGateRelease(); }
}
async function handleKeikyuApproach(request, env, ctx) {
  const url = new URL(request.url);
  const stop = (url.searchParams.get("stop") || "").trim();
  const route = (url.searchParams.get("route") || "").trim();
  const hint = (url.searchParams.get("hint") || "").trim();
  const jsonHeaders = { ...CORS_HEADERS, "Content-Type": "application/json; charset=utf-8" };
  const bad = (x) => x.length > 40 || /[<>"'\\]/.test(x);
  if (!stop || bad(stop) || (route && bad(route)) || (hint && bad(hint))) {
    return new Response(JSON.stringify({ error: "bad stop" }),
      { status: 400, headers: { ...jsonHeaders, "Cache-Control": "no-store" } });
  }
  const memKey = stop + "|" + route;
  const hit = keikyuMem.approach.get(memKey);
  if (hit && Date.now() - hit.at < 20000) {
    return new Response(JSON.stringify(hit.body),
      { status: 200, headers: { ...jsonHeaders, "Cache-Control": "public, max-age=20" } });
  }
  if (Date.now() < keikyuMem.downUntil) {
    return new Response(JSON.stringify({ error: "upstream fetch failed", detail: "keikyu upstream 403 (cooling down)" }),
      { status: 502, headers: { ...jsonHeaders, "Cache-Control": "no-store" } });
  }
  try {
    if (!keikyuMem.stopMap) keikyuMem.stopMap = { ...KEIKYU_SEEDS };
    let id = keikyuMem.stopMap[stop];
    if (!id) {
      const cands = [hint, ...Object.keys(KEIKYU_SEEDS)].filter(Boolean);
      let seedTries = 0;
      for (const name of cands) {
        const cid = keikyuMem.stopMap[name] || KEIKYU_SEEDS[name];
        if (!cid) continue;
        if (name !== hint && ++seedTries > 4) break;
        const html = await keikyuFetchText(`${KEIKYU_NAVI}/courses?busstop=${cid}`);
        kokusaiParseStopMap(html, keikyuMem.stopMap);
        if (keikyuMem.stopMap[stop]) { id = keikyuMem.stopMap[stop]; break; }
        if (name === hint && hint) break;
      }
    }
    if (!id) throw new Error("stop not found");
    const courses = await keikyuFetchText(`${KEIKYU_NAVI}/courses?busstop=${id}`);
    kokusaiParseStopMap(courses, keikyuMem.stopMap);
    let poles = kokusaiParsePoles(courses);
    if (route) {
      const poleRoutes = kokusaiParsePoleRoutes(courses);
      const narrowed = poles.filter((pole) =>
        poleRoutes[pole] && poleRoutes[pole].includes(route));
      if (narrowed.length) poles = narrowed;
    }
    poles = poles.slice(0, 8);
    let entries = [];
    for (const pole of poles) {
      const html = await keikyuFetchText(
        `${KEIKYU_NAVI}/approachings?departure-busstop=${id}&pole=${pole}`);
      entries = entries.concat(kokusaiParseApproach(html, pole));
    }
    if (route) entries = entries.filter((e) => e.route === route);
    const body = { stop, fetchedAt: Date.now(), poles: poles.length, entries };
    keikyuMem.approach.set(memKey, { at: Date.now(), body });
    return new Response(JSON.stringify(body),
      { status: 200, headers: { ...jsonHeaders, "Cache-Control": "public, max-age=20" } });
  } catch (e) {
    return new Response(JSON.stringify({ error: "upstream fetch failed", detail: String(e && e.message || e) }),
      { status: 502, headers: { ...jsonHeaders, "Cache-Control": "no-store" } });
  }
}

// ---- 神奈川中央交通公式バスロケ接近情報（real.kanachu.jp） ----
// 2026-12-23追加（「神奈中バス全路線全停留所リアルタイム」）。
// 公式は乗車+降車の組でしか接近情報を出さない
// （selectstop?fNM=<乗車>&tNM=<降車>、Shift_JIS）。候補が複数
// あるときは選択ページが返るので、乗車・降車とも名前が完全一致
// する候補だけを辿る（同名別場所を取り違えない）。結果ページ
// （cmlist）の便表示（2026-12-23実測: 鶴ヶ峰駅〜よこはま動物園、
// 平塚駅北口〜本厚木駅南口、リバーサイド前〜平塚駅北口）:
//  「<始発>をHH:MM発予定 [予定通り発車します] 系統番号 平 53
//    経由・行き先 大神・旭町経由 平塚駅北口行 車両番号 ひ 41
//    目的地までの所要時分 40分 … HH:MM着予定の運行」
//  運行中は「【あとN分】運行中(N分遅れ)」/「まもなく到着(N分遅れ)」
//  が始発発車予定の代わりに出る。着予定は乗車停留所への到着予測。
// entries は {route, dest, via, originName, originSched, pred,
// delay, veh, origin}。定刻（乗車停留所の時刻表時刻）は公式が
// 出さないため、アプリ側は系統+行先+到着予測で照合する。
const KANACHU_NAVI = "https://real.kanachu.jp/mobile";
const kanachuMem = { approach: new Map(), pairCache: new Map() };
function kanachuSjisQuery(s) {
  // Shift_JIS のバイト列を %XX 化する（TextEncoder は UTF-8 のみ）。
  // 公式ページのフォームは Shift_JIS 送信前提で、UTF-8 のままだと
  // 停留所名が解決できない（2026-12-23実測）。
  const table = kanachuSjisQuery.table || (kanachuSjisQuery.table = (() => {
    const dec = new TextDecoder("shift_jis");
    const map = new Map();
    for (let b1 = 0x81; b1 <= 0xfc; b1++) {
      if (b1 === 0xa0 || (b1 > 0x9f && b1 < 0xe0)) continue;
      for (let b2 = 0x40; b2 <= 0xfc; b2++) {
        if (b2 === 0x7f) continue;
        const ch = dec.decode(new Uint8Array([b1, b2]));
        if (ch.length === 1 && ch !== "\ufffd" && !map.has(ch))
          map.set(ch, [b1, b2]);
      }
    }
    for (let b = 0xa1; b <= 0xdf; b++) {
      const ch = dec.decode(new Uint8Array([b]));
      if (ch.length === 1 && !map.has(ch)) map.set(ch, [b]);
    }
    return map;
  })());
  let out = "";
  for (const ch of s) {
    const code = ch.codePointAt(0);
    if (code < 0x80) { out += encodeURIComponent(ch); continue; }
    const bytes = table.get(ch);
    if (!bytes) { out += encodeURIComponent(ch); continue; }
    for (const b of bytes) out += "%" + b.toString(16).toUpperCase().padStart(2, "0");
  }
  return out;
}
async function kanachuFetchText(url) {
  // 公式サーバーはリダイレクト先（cmlist）で接続を切ることが
  // あり、fetch が一度だけ失敗する（2026-12-23実測）。1回だけ
  // 再試行する。
  let lastErr = null;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const res = await fetch(url, { headers: {
        "User-Agent": "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1",
        "Accept": "text/html,application/xhtml+xml",
        "Accept-Language": "ja-JP,ja;q=0.9",
      }});
      if (!res.ok) throw new Error(`kanachu upstream ${res.status}`);
      const buf = await res.arrayBuffer();
      return { url: res.url, text: new TextDecoder("shift_jis").decode(buf) };
    } catch (e) {
      lastErr = e;
      if (attempt === 0)
        await new Promise((r) => setTimeout(r, 400));
    }
  }
  throw lastErr;
}
function kanachuParseApproach(html, stopName) {
  const text = odakyuText(html).replace(/&nbsp;/g, " ");
  const entries = [];
  // 便の区切りは「系統番号」行。直前の見出し（発予定/運行中）と
  // 直後の着予定をその便に付ける。
  const re = /系統番号\s*([^\s]+(?:\s*\d+)?)\s+経由・\s*行き先\s+(.+?)行\s+車両番号\s*([^\s]+(?:\s+\d+)?)/g;
  let m;
  const hits = [];
  while ((m = re.exec(text)) !== null) {
    let dest = m[2].replace(/\s+/g, "");
    let via = "";
    const viaAt = dest.lastIndexOf("経由");
    if (viaAt >= 0) { via = dest.slice(0, viaAt); dest = dest.slice(viaAt + 2); }
    hits.push({
      route: odakyuHalfWidth(m[1]).replace(/\s+/g, ""),
      dest, via,
      veh: odakyuHalfWidth(m[3]).replace(/\s+/g, ""),
      at: m.index, end: re.lastIndex,
    });
  }
  for (let i = 0; i < hits.length; i++) {
    const head = text.slice(i > 0 ? hits[i - 1].end : 0, hits[i].at);
    const tail = text.slice(hits[i].end,
      i + 1 < hits.length ? hits[i + 1].at : hits[i].end + 300);
    const originM = head.match(/([^\s]+?)を\s*(\d{1,2}:\d{2})発予定/);
    const waitM = head.match(/【あと\s*(\d+)\s*分】運行中(?:\((\d+)分遅れ\))?/);
    const soonM = head.match(/まもなく到着(?:\((\d+)分遅れ\))?/);
    const arrM = tail.match(/(\d{1,2}:\d{2})着予定の運行/);
    const poleM = tail.match(/(\d+)\s*番のりば/);
    let pred = arrM ? arrM[1] : null;
    if (!pred && (waitM || soonM)) {
      const wait = waitM ? parseInt(waitM[1], 10) : 0;
      const nowJst = new Date(Date.now() + 9 * 3600 * 1000);
      const mins = nowJst.getUTCHours() * 60 + nowJst.getUTCMinutes() + wait;
      pred = Math.floor(mins / 60) % 24 + ":" + String(mins % 60).padStart(2, "0");
    }
    if (!pred && originM && originM[1] === stopName) pred = originM[2];
    if (!pred) continue;
    entries.push({
      route: hits[i].route, dest: hits[i].dest, via: hits[i].via,
      originName: originM ? originM[1] : null,
      originSched: originM ? originM[2] : null,
      sched: null, pred,
      delay: waitM && waitM[2] ? parseInt(waitM[2], 10)
        : soonM && soonM[1] ? parseInt(soonM[1], 10) : null,
      veh: hits[i].veh,
      pole: poleM ? poleM[1] : null,
      away: null,
      origin: !!(originM && originM[1] === stopName && !waitM && !soonM),
      running: !!(waitM || soonM),
    });
  }
  return entries;
}
async function handleKanachuApproach(request, env, ctx) {
  const url = new URL(request.url);
  // The app qualifies same-name stops at different places with a
  // municipality （中野（八王子市） style, 2026-12-23 同名別場所分離).
  // The official search takes the bare name; the qualifier is kept
  // to pick the right candidate when the official selection page
  // lists several same-name stops （よこはま動物園（横浜市旭区）).
  const splitQual = (x) => {
    const m = x.match(/^(.*?)[（(]([^）)]*)[）)]\s*$/);
    return m ? { base: m[1].trim(), qual: m[2].trim() }
             : { base: x, qual: "" };
  };
  const stopQ = splitQual((url.searchParams.get("stop") || "").trim());
  const destQ = splitQual((url.searchParams.get("dest") || "").trim());
  const stop = stopQ.base;
  const dest = destQ.base;
  const jsonHeaders = { ...CORS_HEADERS, "Content-Type": "application/json; charset=utf-8" };
  const bad = (x) => x.length > 40 || /[<>"'\\]/.test(x);
  if (!stop || !dest || bad(stop) || bad(dest)) {
    return new Response(JSON.stringify({ error: "bad stop" }),
      { status: 400, headers: { ...jsonHeaders, "Cache-Control": "no-store" } });
  }
  const memKey = stop + "(" + stopQ.qual + ")|" + dest + "(" + destQ.qual + ")";
  const hit = kanachuMem.approach.get(memKey);
  if (hit && Date.now() - hit.at < 20000) {
    return new Response(JSON.stringify(hit.body),
      { status: 200, headers: { ...jsonHeaders, "Cache-Control": "public, max-age=20" } });
  }
  // 2026-12-23修正（鶴ヶ峰駅→よこはま動物園北門が
  // "stop not found" だった件）: 乗車・降車とも公式に実在する
  // 組でも、その日に運行が無い／接近情報が無いときは結果ページ
  // ではなく cmlist のエラー画面「該当する情報は現在ありません」
  // が返る（北門行きは土休日のみ運行で平日はこれになる）。
  // これは停留所名解決の失敗ではないので、502 ではなく
  // entries: []（アプリは時刻表推定にフォールバック）で返す。
  // 候補選択が「全0件」の場合も同様（よこはま動物園北門は
  // 公式の乗車側検索に無く、降車側にだけ現れる）: 名前が
  // 公式に無い組は接近情報を出せないだけで、エラーにしない。
  const kanachuNoInfo = (t) =>
    t.includes("該当する情報は現在ありません");
  const kanachuZeroCands = (t) => /全0件/.test(t);
  try {
    let page = null;
    let unresolved = false;
    const pairUrl = kanachuMem.pairCache.get(memKey);
    if (pairUrl) {
      page = await kanachuFetchText(pairUrl);
      if (!page.text.includes("接近情報検索結果") &&
          !kanachuNoInfo(page.text)) page = null;
    }
    if (!page) {
      const search = await kanachuFetchText(
        `${KANACHU_NAVI}/selectstop?fNM=${kanachuSjisQuery(stop)}&tNM=${kanachuSjisQuery(dest)}`);
      if (search.text.includes("接近情報検索結果") ||
          kanachuNoInfo(search.text)) {
        page = search;
      } else if (kanachuZeroCands(search.text)) {
        page = search;
        unresolved = true;
      } else {
        // 候補選択ページ (2026-12-23修正: 鶴ヶ峰駅〜よこはま動物園が
        // "stop not found" だった。結果ページは「乗車ﾊﾞｽ停」と停留所名が
        // 別要素で、"乗車ﾊﾞｽ停 鶴ヶ峰駅" の連続文字列にはならない。
        // 候補リンクの表示名（よこはま動物園（横浜市旭区）等）から
        // 括弧内を除いた名前が乗車/降車と完全一致する候補だけを辿り、
        // 結果ページは正規化テキストで乗車・降車名を別々に確認する。
        // 乗車側・降車側の2段階選択にも対応する。同名別場所の候補が
        // 複数あるときは表示順の先頭（公式の並び）を採る。)
        const baseName = (x) => x.replace(/[（(][^）)]*[）)]\s*$/, "").trim();
        let cur = search;
        for (let step = 0; step < 3 &&
             !cur.text.includes("接近情報検索結果") &&
             !kanachuNoInfo(cur.text) &&
             !kanachuZeroCands(cur.text); step++) {
          const cands = [...cur.text.matchAll(
            /href="(selectstop[^"]+)"[^>]*>([^<]+)</g)]
            .map((x) => ({ link: x[1].replace(/&amp;/g, "&"),
                           label: x[2].trim() }))
            .filter((c) => baseName(c.label) === stop ||
                           baseName(c.label) === dest);
          if (!cands.length) break;
          // Prefer the candidate whose label carries the requested
          // municipality qualifier (either side), so a same-name
          // stop in another ward/city is never picked by order.
          const pick = cands.find((c) =>
              (baseName(c.label) === stop && stopQ.qual &&
               c.label.includes(stopQ.qual)) ||
              (baseName(c.label) === dest && destQ.qual &&
               c.label.includes(destQ.qual))) || cands[0];
          cur = await kanachuFetchText(`${KANACHU_NAVI}/${pick.link}`);
        }
        const norm = odakyuText(cur.text).replace(/\s+/g, "");
        if (kanachuZeroCands(cur.text)) {
          unresolved = true;
        } else if (!kanachuNoInfo(cur.text) &&
            (!cur.text.includes("接近情報検索結果") ||
             !norm.includes("乗車ﾊﾞｽ停" + stop) ||
             !norm.includes("降車ﾊﾞｽ停" + dest)))
          throw new Error("stop not found");
        page = cur;
      }
      if (page.url && page.url.includes("/cmlist"))
        kanachuMem.pairCache.set(memKey, page.url);
    }
    const entries = unresolved ? []
      : kanachuParseApproach(page.text, stop);
    const body = { stop, dest, fetchedAt: Date.now(), entries,
                   ...(unresolved ? { unresolved: true } : {}) };
    kanachuMem.approach.set(memKey, { at: Date.now(), body });
    return new Response(JSON.stringify(body),
      { status: 200, headers: { ...jsonHeaders, "Cache-Control": "public, max-age=20" } });
  } catch (e) {
    return new Response(JSON.stringify({ error: "upstream fetch failed", detail: String(e && e.message || e) }),
      { status: 502, headers: { ...jsonHeaders, "Cache-Control": "no-store" } });
  }
}

// ---- 匿名利用回数カウント（2026-12-18） ----
// 保存するのはキーごとの合計回数だけ。IP・UA・識別子・正確な
// 位置は保存しない。KV の read-modify-write なので同時送信で
// 稀に1回分を取りこぼすことがある（統計用途では許容）。
const COUNT_KEY_RE = /^(visit:total|share:(x|line|home)|fav:[^\u0000-\u001f]{1,60}|favdel:[^\u0000-\u001f]{1,60}|rfav:[^\u0000-\u001f]{1,60}|rfavdel:[^\u0000-\u001f]{1,60}|stop:[^\u0000-\u001f]{1,60}|page:[^\u0000-\u001f]{1,60}|area:[^\u0000-\u001f]{1,60})$/;
const COUNT_ORIGINS = new Set([
  "https://buskuru.pages.dev",
  "https://kumak1030.github.io",
]);
function countJson(obj, status) {
  return new Response(JSON.stringify(obj), {
    status: status || 200,
    headers: { ...CORS_HEADERS, "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" },
  });
}
async function handleCount(request, env) {
  const origin = request.headers.get("Origin");
  if (origin && !COUNT_ORIGINS.has(origin)) return countJson({ error: "origin not allowed" }, 403);
  if (!env.COUNTS) return countJson({ error: "COUNTS kv is not configured" }, 503);
  let key = "";
  try {
    const body = await request.json();
    key = String((body && body.k) || "");
  } catch (e) {
    return countJson({ error: "bad json" }, 400);
  }
  if (!COUNT_KEY_RE.test(key)) return countJson({ error: "bad key" }, 400);
  const cur = parseInt((await env.COUNTS.get(key)) || "0", 10) || 0;
  await env.COUNTS.put(key, String(cur + 1));
  return countJson({ ok: true, k: key, n: cur + 1 });
}
async function handleStats(request, env, url) {
  if (env.STATS_KEY) {
    const given = url.searchParams.get("key") || request.headers.get("x-stats-key") || "";
    if (given !== env.STATS_KEY) return countJson({ error: "unauthorized" }, 401);
  }
  if (!env.COUNTS) return countJson({ error: "COUNTS kv is not configured" }, 503);
  const groups = { visit: {}, share: {}, stop: {}, page: {}, area: {}, fav: {}, favdel: {}, rfav: {}, rfavdel: {} };
  let cursor;
  do {
    const page = await env.COUNTS.list({ cursor, limit: 1000 });
    for (const entry of page.keys) {
      const name = entry.name;
      const idx = name.indexOf(":");
      const group = idx > 0 ? name.slice(0, idx) : "";
      if (!groups[group]) continue;
      const n = parseInt((await env.COUNTS.get(name)) || "0", 10) || 0;
      groups[group][name.slice(idx + 1)] = n;
    }
    cursor = page.list_complete ? null : page.cursor;
  } while (cursor);
  for (const g of Object.keys(groups)) {
    groups[g] = Object.fromEntries(
      Object.entries(groups[g]).sort((a, b) => b[1] - a[1])
    );
  }
  return countJson({ updatedAt: new Date().toISOString(), ...groups });
}

// ---- 東京BRT公式接近情報（京成バスナビ keiseibus-group） ----
// /brt/approach?stop=新橋&hint=虎ノ門ヒルズ
// 系統表示は「虎ノ門ヒルズ→ミチノテラス豊洲 ミチノテラス豊洲（豊洲市場前）行」
// 形式のため originName（始発）を返し、アプリ側は行先＋定刻で照合する。
const BRT_NAVI = "https://transfer-cloud.navitime.biz/keiseibus-group";
const BRT_SEEDS = {
  "新橋": "00024106", "勝どきBRT": "00024107", "豊洲市場前": "00024108",
  "有明テニスの森": "00024109", "国際展示場": "00024110",
  "虎ノ門ヒルズ": "00024112", "晴海BRTターミナル": "00024114",
  "豊洲": "00024115",
  // ミチノテラス豊洲（豊洲市場前）は豊洲市場前と同じ停留所。
  // アプリは括弧を外した「ミチノテラス豊洲」で聞くため、
  // 別名を種に入れないと解決できず取得不可になっていた。
  "ミチノテラス豊洲": "00024108",
};
const brtMem = { stopMap: null, approach: new Map(), downUntil: 0 };
async function brtFetchText(url) {
  await kokusaiGateAcquire();
  try {
    const res = await fetch(url, { headers: {
      "User-Agent": "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1",
      "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
      "Accept-Language": "ja-JP,ja;q=0.9", "Referer": `${BRT_NAVI}/`,
      "Sec-Fetch-Dest": "document", "Sec-Fetch-Mode": "navigate",
      "Sec-Fetch-Site": "same-origin", "Upgrade-Insecure-Requests": "1",
    }});
    if (!res.ok) {
      if (res.status === 403 || res.status === 429) brtMem.downUntil = Date.now() + 180000;
      throw new Error(`brt upstream ${res.status}`);
    }
    return await res.text();
  } finally { kokusaiGateRelease(); }
}
function brtParseApproach(html, pole) {
  const text = odakyuText(html).replace(/ＢＲＴ/g, "BRT");
  const entries = [];
  if (text.includes("現在バス接近情報はありません")) return entries;
  const re = /([^\s→]{1,20})→([^\s]{1,24})\s+(.{1,40}?)(?:ゆき|行き|行)(?=\s+定刻)/g;
  const hits = []; let m;
  while ((m = re.exec(text)) !== null) {
    hits.push({ originName: m[1], dest: m[3].replace(/\s+/g, "").replace(/[（(].*$/, ""), at: m.index });
  }
  for (let i = 0; i < hits.length; i++) {
    const seg = text.slice(hits[i].at, i + 1 < hits.length ? hits[i + 1].at : hits[i].at + 220);
    const sched = seg.match(/定刻\s*(\d{1,2}:\d{2})/);
    if (!sched) continue;
    const delayM = seg.match(/約\s*(\d+)\s*分(?:の)?遅れ/);
    const predM = seg.match(/(\d{1,2}:\d{2})\s*予測/) || seg.match(/(?:到着予測|予測時刻|到着予定)\s*(\d{1,2}:\d{2})/);
    const awayM = seg.match(/(\d+)\s*(?:個前|つ前)の(?:停留所|バス停)/);
    const origin = /当バス停始発|始発バス停出発前|発車待ち/.test(seg);
    const arrived = /まもなく到着|到着済/.test(seg);
    let pred = predM ? predM[1] : null;
    if (!pred && delayM) {
      const t = sched[1].split(":");
      const mins = +t[0] * 60 + +t[1] + +delayM[1];
      pred = Math.floor(mins / 60) % 24 + ":" + String(mins % 60).padStart(2, "0");
    }
    if (!pred) pred = sched[1];
    entries.push({ route: "東京BRT", originName: hits[i].originName, dest: hits[i].dest,
      sched: sched[1], pred, pole,
      away: awayM ? +awayM[1] : (arrived && !origin ? 0 : null), origin });
  }
  return entries;
}
async function brtResolveStopId(stop, hint) {
  if (!brtMem.stopMap) brtMem.stopMap = { ...BRT_SEEDS };
  const norm = (s) => s.replace(/ＢＲＴ/g, "BRT")
    .replace(/[（(][^）)]*[）)]/g, "").trim();
  if (brtMem.stopMap[stop]) return brtMem.stopMap[stop];
  const cands = [hint, ...Object.keys(BRT_SEEDS)].filter(Boolean);
  for (const name of cands) {
    const id = brtMem.stopMap[name] || BRT_SEEDS[name];
    if (!id) continue;
    const html = await brtFetchText(`${BRT_NAVI}/courses?busstop=${id}`);
    const raw = {}; kokusaiParseStopMap(html, raw);
    for (const [k, v] of Object.entries(raw)) brtMem.stopMap[norm(k)] = v;
    if (brtMem.stopMap[stop]) return brtMem.stopMap[stop];
    if (name === hint && hint) break; // hintで引けなければ種を1件だけ試す
  }
  return null;
}
async function handleBrtApproach(request, env, ctx) {
  const url = new URL(request.url);
  const stop = (url.searchParams.get("stop") || "").trim().replace(/ＢＲＴ/g, "BRT");
  const hint = (url.searchParams.get("hint") || "").trim().replace(/ＢＲＴ/g, "BRT");
  const jsonHeaders = { ...CORS_HEADERS, "Content-Type": "application/json; charset=utf-8" };
  const bad = (s) => s.length > 40 || /[<>"'\\]/.test(s);
  if (!stop || bad(stop) || (hint && bad(hint))) {
    return new Response(JSON.stringify({ error: "bad stop" }),
      { status: 400, headers: { ...jsonHeaders, "Cache-Control": "no-store" } });
  }
  const hit = brtMem.approach.get(stop);
  if (hit && Date.now() - hit.at < 20000) {
    return new Response(JSON.stringify(hit.body),
      { status: 200, headers: { ...jsonHeaders, "Cache-Control": "public, max-age=20" } });
  }
  if (Date.now() < brtMem.downUntil) {
    // detailに上流ステータスを含める: アプリ側が取得不可（推定表示への
    // 切替）と判定できるように（2026-12-19「BRTだけ表示されない」対策）。
    return new Response(JSON.stringify({ error: "upstream fetch failed", detail: "brt upstream 403 (cooling down)" }),
      { status: 502, headers: { ...jsonHeaders, "Cache-Control": "no-store" } });
  }
  try {
    const id = await brtResolveStopId(stop, hint);
    if (!id) throw new Error("stop not found");
    const courses = await brtFetchText(`${BRT_NAVI}/courses?busstop=${id}`);
    const poles = kokusaiParsePoles(courses).slice(0, 4);
    let entries = [];
    for (const pole of poles) {
      const html = await brtFetchText(`${BRT_NAVI}/approachings?departure-busstop=${id}&pole=${pole}`);
      entries = entries.concat(brtParseApproach(html, pole));
    }
    const body = { stop, fetchedAt: Date.now(), poles: poles.length, entries };
    brtMem.approach.set(stop, { at: Date.now(), body });
    return new Response(JSON.stringify(body),
      { status: 200, headers: { ...jsonHeaders, "Cache-Control": "public, max-age=20" } });
  } catch (e) {
    return new Response(JSON.stringify({ error: "upstream fetch failed", detail: String(e && e.message || e) }),
      { status: 502, headers: { ...jsonHeaders, "Cache-Control": "no-store" } });
  }
}

// ---- 小田急バス運行情報（公式X＋公式HPお知らせ） ----
// 2026-12-20追加: アプリの発車標に、該当路線だけへ運行情報を
// 1行スクロール＋タップ全文で出すためのJSON。公式X
// （@odakyubus_jokyo）は埋め込み用シンジケーション経由で読み、
// 公式HPトップの「大切なお知らせ／トピックス」から運行関係の
// お知らせ詳細を読む。どちらもCORSが無いためここで取得・解析する。
// 期限は内容から読む: 日付が書いてあればその最終日の24時、
// 日付が無ければ投稿日の24時（「当面の間」等は14日）で消える。
// 古い投稿が混ざるシンジケーションのタイムラインでも、期限切れは
// ここで落とすので古い運行情報が残り続けることはない。5分キャッシュ。
const ODAKYU_ALERT_CACHE_SECONDS = 300;
const ALERT_OP_KEYWORDS =
  /運休|迂回|う回|遅延|遅れ|見合わせ|通行止|減便|増発|臨時便|折返|折り返し|通過し|一部停留所の通過|停車し|休止停留所|降雪|積雪|大雪|台風|地震|冠水|事故|火災|通常どおり|通常通り|再開|運行について|運行状況|運行予定|運行への影響|交通規制|道路規制|短縮運行|欠便/;
// 運行そのものではないお知らせ（ダイヤ改正・移設・採用・イベント等）は
// 出さない。ただし運休・迂回など実際の運行支障が書いてあれば出す
// （ALERT_RESCUE）。年末年始ダイヤのお知らせも同じ扱いで、題名で
// 除外されるため本文中の「運休」で復活することはない。
const ALERT_EXCLUDE =
  /年末年始|年末・年始|営業について|営業時間|運賃|定期券|キャッシュレス|募集|採用|説明会|見学会|イベント|マップを設置|ポイント|撮影会|ラッピング|自販機|フェスタ|感謝デー|休校ダイヤ|ダイヤ改正|ダイヤ改定|移設|名称変更|廃止|窓口|案内所|休業|合併|事業者変更|払い戻し|個人情報|漏洩|お詫び|スタンプラリー|キャンペーン|発売|記念|イルミネーション|車両変更|初詣|直通バス|直行バス|アクセスバス|スキー/;
const ALERT_RESCUE =
  /運休(?!日)|迂回|う回|遅延|見合わせ|通行止|降雪|積雪|大雪|台風|地震|冠水|交通規制|道路規制|短縮運行|休止停留所/;
function alertTitleOk(title) {
  const t = String(title || "");
  // 一覧ページのナビゲーション（遅延証明・運行情報検索等）はお知らせではない
  if (/遅延証明|証明書|運休・迂回情報|運行情報検索|バスナビ|位置情報/.test(t)) return false;
  if (!ALERT_OP_KEYWORDS.test(t)) return false;
  if (ALERT_EXCLUDE.test(t) && !ALERT_RESCUE.test(t)) return false;
  return true;
}

function alertJstParts(ms) {
  const d = new Date(ms + 9 * 3600000);
  return { y: d.getUTCFullYear(), m: d.getUTCMonth() + 1, d: d.getUTCDate() };
}
function alertEndOfDayJst(y, m, d) {
  // その日の24時（翌日0時）JST を epoch ms で
  return Date.UTC(y, m - 1, d + 1) - 9 * 3600000;
}
function alertExpiry(postedAt, text) {
  const p = alertJstParts(postedAt);
  // 掲載日・最終更新日の日付は実施期間ではないので期限に使わない
  const t = odakyuHalfWidth(String(text || ""))
    .replace(/(最終更新日|更新日|掲載日|公開日)[^0-9]{0,4}\d{4}年\d{1,2}月\d{1,2}日/g, "");
  const dates = [];
  let lastMonth = null;
  const re = /(\d{1,2})月(\d{1,2})日|(?:^|[・〜～、と]|から|まで)(\d{1,2})日(?!間)/g;
  let m;
  while ((m = re.exec(t)) !== null) {
    if (m[1]) {
      lastMonth = parseInt(m[1], 10);
      dates.push([lastMonth, parseInt(m[2], 10)]);
    } else if (lastMonth && m[3]) {
      dates.push([lastMonth, parseInt(m[3], 10)]);
    }
  }
  const re2 = /(?:^|[^\d])(\d{1,2})\/(\d{1,2})(?=[^\d]|$)/g;
  while ((m = re2.exec(t)) !== null) {
    const mo = parseInt(m[1], 10), da = parseInt(m[2], 10);
    if (mo >= 1 && mo <= 12 && da >= 1 && da <= 31) dates.push([mo, da]);
  }
  let expiry = null;
  for (const [mo, da] of dates) {
    let y = p.y;
    // 12月のお知らせで1月の日付なら翌年
    if (mo < p.m - 6) y += 1;
    if (mo > p.m + 6) y -= 1;
    const e = alertEndOfDayJst(y, mo, da);
    if (expiry === null || e > expiry) expiry = e;
  }
  if (expiry !== null) {
    // 書かれた最終日が投稿日より前なら既に終わった話
    return Math.min(expiry, postedAt + 62 * 86400000);
  }
  if (/当面|しばらく|当分/.test(t)) {
    return alertEndOfDayJst(p.y, p.m, p.d) + 14 * 86400000;
  }
  return alertEndOfDayJst(p.y, p.m, p.d);
}

const ALERT_LINE_MAP = {
  "吉祥寺|羽田空港": "羽田吉祥寺線",
  "新百合ヶ丘|羽田空港": "羽田新百合線",
  "新百合ケ丘|羽田空港": "羽田新百合線",
  "渋谷|羽田空港": "羽田渋谷線",
  "東京|羽田空港": "羽田東京線",
  "新横浜|羽田空港": "羽田新横浜線",
  "大井町|羽田空港": "羽田大井町線",
  "たまプラーザ|羽田空港": "羽田たまプラ線",
  "横浜|羽田空港": "羽田横浜線",
  "錦糸町|羽田空港": "羽田錦糸町線",
  "新百合ヶ丘|成田空港": "成田新百合線",
  "新百合ケ丘|成田空港": "成田新百合線",
  "たまプラーザ|成田空港": "成田たまプラ線",
};
// 系統名の抽出（全社共通）。「溝11系統」「た41・た71系統」「【等13】系統」
// 「厚109」「川83系統」「63系統」（横浜市営の数字だけの系統）「RH01系統」
// 等を拾う。日付の「12月20日」の「月20」のような単位の誤拾いは、
// 接頭辞の直前が数字の場合と単位文字の場合を除いて避ける。
const ALERT_ROUTE_UNIT =
  /^[月日年時分秒円名人台本号番階歳割倍回ヶか所丁目線駅前後上下中内外部区市町村県都府道郡字室棟第約全各同当本]$/;
function alertRoutes(text, title) {
  const t = odakyuHalfWidth(String(text || ""));
  const routes = [];
  const add = (r) => { if (r && !routes.includes(r)) routes.push(r); };
  let m;
  const reSys = /([一-龥ぁ-んァ-ヶー]{1,4})(\d{1,3})系統/g;
  while ((m = reSys.exec(t)) !== null) {
    if (!ALERT_ROUTE_UNIT.test(m[1])) add(m[1] + m[2].padStart(2, "0"));
  }
  const reSysNum = /(?:^|[^\d一-龥ぁ-んァ-ヶー])(\d{1,3})系統/g;
  while ((m = reSysNum.exec(t)) !== null) add(m[1]);
  const reSysAlpha = /([A-Z]{1,3})(\d{1,2})系統/g;
  while ((m = reSysAlpha.exec(t)) !== null) add(m[1] + m[2].padStart(2, "0"));
  // 系統と書かれない裸の系統名（「溝11・溝18」「【等13】」等）。
  // 接頭辞1〜3文字＋2〜3桁で、前が数字・漢字でないものだけ。
  const reBare =
    /(?:^|[\s・、（【「『:：/／])([一-龥ぁ-んァ-ヶー]{1,3})(\d{2,3})(?=[\s（・、：:）】」』]|$)/gm;
  while ((m = reBare.exec(t)) !== null) {
    if (m[1].length === 1 && ALERT_ROUTE_UNIT.test(m[1])) continue;
    if (/^[年月日時分]$/.test(m[1].slice(-1))) continue;
    add(m[1] + m[2]);
  }
  const reLine = /([^\s【】（）、。]{2,10}?)[〜～~]([^\s【】（）、。]{2,10}?)(?:線|直行バス|（全便）)/g;
  while ((m = reLine.exec(t)) !== null) {
    // 「吉祥寺駅〜羽田空港線」のように駅が付く書き方も拾う
    // （2026-12-20: これを拾えず全体扱いになり新百合に出た）
    const a = m[1].replace(/駅$/, ""), b = m[2].replace(/駅$/, "");
    add(ALERT_LINE_MAP[a + "|" + b]);
    add(ALERT_LINE_MAP[b + "|" + a]);
  }
  // 本文の箇条書き路線（「・新宿～富士五湖線」「・成田空港～甲府・
  // 竜王線」等）も路線指定として拾う。アプリに無い路線名なら
  // どこにも出ない（該当路線だけ、の原則）。
  const reListLine = /^・([^\s、]{2,30}線)$/gm;
  while ((m = reListLine.exec(t)) !== null) {
    if (/路線|沿線|方面|高速バス|空港連絡/.test(m[1])) continue;
    add(m[1]);
  }
  // 題名だけに出る名前付き路線（「女子美術大学線 臨時便」「明治学院
  // 大学線 急行便の運休」等）は、その路線の発車標にだけ出すため
  // 路線名として拾う。空港線のような総称は拾わない（羽田横浜線等の
  // 実際の系統名と一致せず、出すべき所で消えてしまうため）。
  if (!routes.length && title) {
    const tt = odakyuHalfWidth(String(title)).replace(/【[^】]*】/g, " ");
    const reNamed = /([一-龥ぁ-んァ-ヶーA-Za-z0-9・]{4,20}線)/g;
    while ((m = reNamed.exec(tt)) !== null) {
      // 「降雪時における三峯神社線」のような前置きを落として路線名だけにする
      const name = m[1]
        .replace(/^(?:【|「|『)+/, "")
        .split(/における|による|に伴う|の|は|が|を/)
        .pop();
      if (!name || name.length < 5) continue;
      if (/空港|高速|路線|沿線|方面/.test(name)) continue;
      add(name);
    }
  }
  return routes;
}
function alertNotice(id, source, postedAt, text, url, title) {
  let clean = String(text || "").replace(/\r/g, "").trim();
  // 1行目末尾のサイト名サフィックス（「… | 西武バス」等）を落とす
  clean = clean.replace(/^([^\n]*?)\s*\|[^\n]*(\n|$)/, "$1$2");
  if (!clean || !ALERT_OP_KEYWORDS.test(clean)) return null;
  if (ALERT_EXCLUDE.test(clean) && !ALERT_RESCUE.test(clean)) return null;
  // ナビゲーション項目（「空港連絡バス 運行状況」「運行状況・忘れ物
  // 等のお問い合わせ」「臨時便運転・一時的なダイヤ変更」等）は
  // お知らせではない
  if (/運行状況\s*$|お問い合わせ|ダイヤ変更\s*$/.test(title || clean.split("\n")[0])) return null;
  const routes = alertRoutes(clean, title || clean.split("\n")[0]);
  // 特定の名前付きサービスだけの話を全路線扱いにしない
  if (!routes.length && /玉ちゃん|山ゆり号|あじさい号/.test(clean)) return null;
  // 高速バスの長期運休中一覧（国際興業トップ等）は路線バス全体の
  // お知らせではない
  if (!routes.length && /【運休中】/.test(title || clean.split("\n")[0])) return null;
  const expiresAt = alertExpiry(postedAt, clean);
  if (expiresAt <= Date.now()) return null;
  const clear =
    /通常(どおり|通り)(に)?(運行|運転)|運行を再開|通常ダイヤ/.test(clean) &&
    !/運休|迂回|遅延|見合わせ/.test(clean);
  return {
    id, source, postedAt, expiresAt, routes,
    text: clean.length > 1600 ? clean.slice(0, 1600) + "…" : clean,
    url, clear,
  };
}

async function odakyuHpFetchText(url) {
  // 上流が時々弾くため再試行する
  let lastErr;
  for (let i = 0; i < 3; i++) {
    try { return await odakyuHpFetchTextOnce(url); } catch (e) { lastErr = e; }
  }
  throw lastErr;
}
async function odakyuHpFetchTextOnce(url) {
  // HPはスマホUAだと別サイトへ302されるためPC向けUAで取る
  const res = await fetch(url, {
    headers: {
      "User-Agent":
        "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36",
      "Accept-Language": "ja",
    },
  });
  if (!res.ok) throw new Error(`hp upstream ${res.status}`);
  return await res.text();
}

async function odakyuAlertsFromHp() {
  const top = await odakyuHpFetchText("https://www.odakyubus.co.jp/");
  const items = new Map();
  const re =
    /<time datetime="(\d{4})-(\d{2})-(\d{2})">[^<]*<\/time>(?:<span class="newsTitle">([^<]+)<\/span>)?/g;
  // リンクと日付・題名は順序が2通りあるため、li単位で拾う
  const liRe = /<li><a href="(https:\/\/www\.odakyubus\.co\.jp\/news\/detail\/[^"]+)">([\s\S]*?)<\/a><\/li>/g;
  let m;
  while ((m = liRe.exec(top)) !== null) {
    const inner = m[2];
    const dm = inner.match(/datetime="(\d{4})-(\d{2})-(\d{2})"/);
    const tm = inner.match(/newsTitle">([^<]+)</);
    if (!dm || !tm) continue;
    const title = tm[1].trim();
    if (!items.has(m[1])) {
      items.set(m[1], {
        url: m[1],
        title,
        postedAt:
          Date.UTC(+dm[1], +dm[2] - 1, +dm[3]) - 9 * 3600000 + 9 * 3600000,
      });
    }
  }
  const candidates = [...items.values()]
    .filter((it) => ALERT_OP_KEYWORDS.test(it.title) && !ALERT_EXCLUDE.test(it.title))
    .filter((it) => it.postedAt > Date.now() - 45 * 86400000)
    .slice(0, 6);
  const out = [];
  for (const it of candidates) {
    try {
      const html = await odakyuHpFetchText(it.url);
      const art = html.match(/<article id="mainContents">([\s\S]*?)<\/article>/);
      let body = art ? art[1] : html;
      body = body
        .replace(/<h1[\s\S]*?<\/h1>/g, " ")
        .replace(/<br\s*\/?>/gi, "\n")
        .replace(/<\/p>/gi, "\n");
      const text = odakyuText(body.replace(/\n/g, "\u0001"))
        .replace(/\u0001/g, "\n")
        .replace(/\n{2,}/g, "\n")
        .replace(/^\s*\d{4}年\d{1,2}月\d{1,2}日\s*\n?/, "")
        .replace(/\n?\s*≪[^≫]*≫\s*/g, "\n")
        .trim();
      const n = alertNotice(
        "hp-" + it.url.split("/").pop().replace(/\.html$/, ""),
        "hp", it.postedAt, it.title + "\n" + text, it.url
      );
      if (n) out.push(n);
    } catch (e) { /* 1件失敗しても他は出す */ }
  }
  return out;
}

// ---- 他の会社の運行情報（公式HPお知らせ） ----
// 2026-12-20追加: 「他の会社もお知らせに対応して」「ある場合だけね」。
// 各社公式HPのお知らせ一覧（下記 ALERT_SOURCES、2026-12-20実測で
// 一覧ページと題名・日付の並びを確認したもの）から、運行関係の
// 題名だけを拾って詳細ページを読み、小田急と同じ形（該当系統・
// 内容から読んだ期限付き）でJSON化する。お知らせが無いときは
// 空配列を返し、アプリ側は何も表示しない。一覧が取れない会社
// （京急・都営はボット対策で弾かれる場合がある）も空配列で、
// 次の取得で回復を試みる。{year} は現在の年（JST）に置き換える。
const ALERT_SOURCES = {
  city: { urls: [
    "https://www.city.kawasaki.jp/820/news/curr.html",
    "https://www.city.kawasaki.jp/820/",
  ] },
  tokyu: { urls: ["https://www.tokyubus.co.jp/news/"] },
  keikyu: { urls: [
    "https://www.keikyu-bus.co.jp/info/",
    "https://www.keikyu-bus.co.jp/",
  ] },
  keio: { urls: ["https://www.keio-bus.com/"] },
  seibu: { urls: ["https://www.seibubus.co.jp/"] },
  kanachu: { urls: ["https://www.kanachu.co.jp/news/"] },
  kokusai: { urls: ["https://5931bus.com/"] },
  tobu: { urls: ["https://www.tobu-bus.com/pc/"] },
  kbus: { urls: [
    "https://www.hitachi-gr.com/news/categories/%E4%B9%97%E5%90%88%E3%83%90%E3%82%B9%E3%83%BB%E3%82%B3%E3%83%9F%E3%83%A5%E3%83%8B%E3%83%86%E3%82%A3%E3%83%90%E3%82%B9",
    "https://www.hitachi-gr.com/k-bus",
  ] },
  toei: { urls: [
    "https://www.kotsu.metro.tokyo.jp/pickup_information/news/bus/",
    "https://www.kotsu.metro.tokyo.jp/emergency/",
  ] },
  jrbusk: {
    urls: [
      "https://www.jrbuskanto.co.jp/",
      "https://www.jrbuskanto.co.jp/jwp/local_emergency",
    ],
    skip: /local_emergency\/e_/,
  },
  jrtokai: { urls: ["https://www.jrtbinm.co.jp/topics_operation/", "https://www.jrtbinm.co.jp/topics/"] },
  hitachi: { urls: [
    "https://www.hitachi-gr.com/news/categories/%E4%B9%97%E5%90%88%E3%83%90%E3%82%B9%E3%83%BB%E3%82%B3%E3%83%9F%E3%83%A5%E3%83%8B%E3%83%86%E3%82%A3%E3%83%90%E3%82%B9",
    "https://www.hitachi-gr.com/",
  ] },
  hinomaru: { urls: [
    "https://www.marunouchi.com/information/freebus/",
    "https://www.marunouchi.com/news/all/1/",
  ] },
  brt: { urls: ["https://tokyo-brt.co.jp/information/"] },
  yokocity: { urls: [
    "https://www.city.yokohama.lg.jp/kotsu/",
    "https://www.city.yokohama.lg.jp/kotsu/bus/oshirase/index.html",
  ] },
  enoden: { urls: ["https://www.enoden.co.jp/bus-news/"] },
  nankanko: { urls: [
    "https://www.city.inagi.tokyo.jp/kurashi/koutsuu/1002846/1002848/",
  ] },
  sotetsu: { urls: ["https://www.sotetsu.co.jp/news/bus/"] },
  sotetsu_b: { urls: ["https://www.sotetsu.co.jp/news/bus/"] },
  rinko: { urls: ["https://www.rinkobus.co.jp/info/{year}/"] },
  keisei: { urls: [
    "https://www.keiseibus.co.jp/operation-status/",
    "https://www.keiseibus.co.jp/news/",
  ] },
  limousine: { urls: ["https://www.limousinebus.co.jp/ja/information/"] },
  kanto: { urls: ["https://www.kanto-bus.co.jp/"] },
  nishitokyo: { urls: ["https://www.nisitokyobus.co.jp/"] },
  fuji: { urls: [
    "https://www.fujiexpress.co.jp/highwaybus/",
    "https://www.fujiexpress.co.jp/",
  ] },
  km: { urls: ["https://www.km-group.co.jp/press/topics/"] },
};

function alertDecodeEntities(s) {
  return String(s || "")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&quot;/gi, '"')
    .replace(/&#0?39;|&apos;/gi, "'")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&#(\d+);/g, (m, n) => String.fromCodePoint(+n))
    .replace(/&#x([0-9a-f]+);/gi, (m, n) => String.fromCodePoint(parseInt(n, 16)));
}
function alertHtmlToText(html) {
  let h = String(html || "")
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<noscript[\s\S]*?<\/noscript>/gi, " ")
    .replace(/<(nav|header|footer|aside)[\s\S]*?<\/\1>/gi, " ")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(p|div|li|tr|h[1-6]|section|article|dd|dt)>/gi, "\n")
    .replace(/<\/(td|th)>/gi, " ")
    .replace(/<[^>]+>/g, " ");
  h = alertDecodeEntities(h);
  return h
    .split("\n")
    .map((line) => line.replace(/\s+/g, " ").trim())
    .filter(Boolean)
    .join("\n");
}
function alertFindDate(t, kind) {
  // kind: "full"（年月日）/ "en"（December 18, 2026）/ "md"（12月18日）
  let found = null;
  let m;
  if (kind === "full") {
    const re = /(\d{4})\s*[年.\/-]\s*(\d{1,2})\s*[月.\/-]\s*(\d{1,2})日?/g;
    while ((m = re.exec(t)) !== null) {
      const y = +m[1], mo = +m[2], d = +m[3];
      if (mo >= 1 && mo <= 12 && d >= 1 && d <= 31) {
        found = Date.UTC(y, mo - 1, d);
      }
    }
    return found;
  }
  if (kind === "en") {
    const months = { January: 1, February: 2, March: 3, April: 4, May: 5,
      June: 6, July: 7, August: 8, September: 9, October: 10,
      November: 11, December: 12 };
    const re = /(January|February|March|April|May|June|July|August|September|October|November|December)\s+(\d{1,2}),\s*(\d{4})/g;
    while ((m = re.exec(t)) !== null) {
      found = Date.UTC(+m[3], months[m[1]] - 1, +m[2]);
    }
    return found;
  }
  const re = /(\d{1,2})月(\d{1,2})日/g;
  const nowParts = alertJstParts(Date.now());
  while ((m = re.exec(t)) !== null) {
    const mo = +m[1], d = +m[2];
    if (mo < 1 || mo > 12 || d < 1 || d > 31) continue;
    let y = nowParts.y;
    if (mo > nowParts.m + 6) y -= 1;
    found = Date.UTC(y, mo - 1, d);
  }
  return found;
}
function alertParseDateNear(chunk, rawTitle) {
  // 一覧の題名まわりから掲載日を読む。題名自体に年月日があればそれが
  // 掲載日（神奈中・東急・相鉄等）。無ければ題名直前のHTMLの最後の
  // 日付（西武・京王・江ノ電・川崎市バス等は日付が題名の前に並ぶ）。
  // 題名中の「12月20日」のような年なし日付は実施日であることが
  // 多いので最後の手段にする。
  const titleText = alertHtmlToText(rawTitle || "");
  const chunkText = alertHtmlToText(chunk || "");
  return (
    alertFindDate(titleText, "full") ||
    alertFindDate(titleText, "en") ||
    alertFindDate(chunkText, "full") ||
    alertFindDate(chunkText, "en") ||
    alertFindDate(chunkText, "md") ||
    alertFindDate(titleText, "md")
  );
}
function alertCleanTitle(raw) {
  let t = odakyuHalfWidth(alertDecodeEntities(String(raw || "")))
    .replace(/\s+/g, " ")
    .trim();
  // 題名の頭に付く掲載日・分類を落とす（日付→分類→日付の順もあり得る）
  for (let i = 0; i < 3; i++) {
    const before = t;
    t = t.replace(/^\d{4}\s*[年.\/-]\s*\d{1,2}\s*[月.\/-]\s*\d{1,2}日?\s*([（(][日月火水木金土祝][）)])?\s*/, "");
    t = t.replace(/^(January|February|March|April|May|June|July|August|September|October|November|December)\s+\d{1,2},\s*\d{4}\s*/, "");
    t = t.replace(/^(お知らせ|バス|路線バス|空港・高速バス|高速バス|重要|その他|ニュースリリース|プレスリリース|イベント・グッズ|イベント|臨時バス|迂回運行|ダイヤ改正|新着|リリース|カテゴリ)[\s　]+/, "");
    if (t === before) break;
  }
  t = t.replace(/[\s　]+新着$/, "");
  return t.trim();
}
async function alertFetchText(url) {
  let lastErr;
  for (let i = 0; i < 3; i++) {
    try { return await alertFetchTextOnce(url); } catch (e) { lastErr = e; }
  }
  throw lastErr;
}
async function alertFetchTextOnce(url) {
  const res = await fetch(url, {
    headers: {
      "User-Agent":
        "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36",
      "Accept-Language": "ja",
    },
  });
  if (!res.ok) throw new Error(`alert upstream ${res.status} ${url}`);
  return await res.text();
}
async function genericAlertsFromHp(op) {
  const conf = ALERT_SOURCES[op];
  if (!conf) return [];
  const year = alertJstParts(Date.now()).y;
  const listUrls = conf.urls.map((u) => u.replace("{year}", String(year)));
  const items = new Map();
  let listOk = false;
  for (const listUrl of listUrls) {
    let html;
    try {
      html = await alertFetchText(listUrl);
      listOk = true;
    } catch (e) {
      continue;
    }
    const re = /<a[^>]+href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/gi;
    let m;
    while ((m = re.exec(html)) !== null) {
      const href = alertDecodeEntities(m[1]).trim();
      if (!href || href.startsWith("#") || href.startsWith("javascript:")) continue;
      let abs;
      try {
        abs = new URL(href, listUrl).href;
      } catch (e) {
        continue;
      }
      if (conf.skip && conf.skip.test(abs)) continue;
      const rawTitle = alertHtmlToText(m[2]).replace(/\n/g, " ");
      const title = alertCleanTitle(rawTitle);
      if (!title || title.length < 6 || title.length > 140) continue;
      if (!alertTitleOk(title)) continue;
      if (items.has(abs)) continue;
      const chunk = html.slice(Math.max(0, m.index - 600), m.index);
      const postedAt = alertParseDateNear(chunk, rawTitle);
      items.set(abs, { url: abs, title, postedAt, listUrl });
    }
  }
  if (!listOk) throw new Error(`alert list unavailable ${op}`);
  const now = Date.now();
  const candidates = [...items.values()]
    .filter((it) => !it.postedAt || it.postedAt > now - 45 * 86400000)
    .sort((a, b) => (b.postedAt || now) - (a.postedAt || now))
    .slice(0, 6);
  const out = [];
  for (const it of candidates) {
    // 日付が読めないお知らせは今日掲載として扱う。題名・本文に
    // 過去の日付しか無ければ期限切れで落ち、古いお知らせが
    // 残り続けることはない。
    const postedAt = it.postedAt || (now - (now % 86400000));
    const id = "hp-" + it.url.replace(/[^A-Za-z0-9]+/g, "-").slice(-80);
    const isPdf = /\.pdf($|\?)/i.test(it.url);
    if (isPdf) {
      const n = alertNotice(id, "hp", postedAt, it.title, it.url, it.title);
      if (n) out.push(n);
      continue;
    }
    try {
      const html = await alertFetchText(it.url);
      const text = alertHtmlToText(html);
      // 詳細ページの本文は題名の出現位置から読む。ただし題名は
      // <title> やパンくずにも出て、その後ろはメニューなので、
      // 出現位置ごとに「後ろ2000字の運行キーワード・日付の多さ」で
      // 本文らしい位置を選ぶ（メニュー混入で系統・期限を誤読しない）。
      let body = text.slice(0, 3000);
      const core = it.title.slice(0, 14);
      const positions = [];
      if (core) {
        let from = 0;
        while (positions.length < 12) {
          const at = text.indexOf(core, from);
          if (at < 0) break;
          positions.push(at);
          from = at + core.length;
        }
      }
      if (positions.length) {
        let best = positions[0], bestScore = -1;
        for (const at of positions) {
          const seg = text.slice(at, at + 2000);
          const score =
            (seg.match(new RegExp(ALERT_OP_KEYWORDS.source, "g")) || []).length * 2 +
            (seg.match(/\d{1,2}月\d{1,2}日/g) || []).length -
            (seg.match(/サイトマップ|English|HOME|メニュー|採用情報|お問い合わせ|文字サイズ/g) || []).length * 3;
          if (score > bestScore) { bestScore = score; best = at; }
        }
        body = text.slice(best, best + 3000);
      } else {
        const kw = text.search(ALERT_OP_KEYWORDS);
        if (kw > 0) body = text.slice(Math.max(0, kw - 200), kw + 2800);
      }
      // サイドバーの他お知らせ一覧（系統・期限の誤読源）を切る
      body = body.split(/前のページに戻る|ページID[:：]|お知らせのページ一覧/)[0];
      const full = body.startsWith(it.title) ? body : it.title + "\n" + body;
      const n = alertNotice(id, "hp", postedAt, full, it.url, it.title);
      if (n) out.push(n);
    } catch (e) {
      // 詳細が取れなければ題名だけでも出す（ある場合だけ、の範囲）
      const n = alertNotice(id, "hp", postedAt, it.title, it.url, it.title);
      if (n) out.push(n);
    }
  }
  return out;
}

async function handleAlerts(request, ctx, op) {
  const url = new URL(request.url);
  const jsonHeaders = {
    ...CORS_HEADERS,
    "Content-Type": "application/json; charset=utf-8",
  };
  const cache = caches.default;
  const cacheKey = new Request(`${url.origin}/${op}/alerts`, { method: "GET" });
  const cached = await cache.match(cacheKey);
  if (cached) return cached;
  const settled = op === "odakyu"
    ? await Promise.allSettled([
        // Xは諦めて公式HPのみ（2026-12-20 本人指示）
        odakyuAlertsFromHp().catch(() => odakyuAlertsFromHp()),
      ])
    : await Promise.allSettled([
        genericAlertsFromHp(op).catch(() => genericAlertsFromHp(op)),
      ]);
  let notices = settled.flatMap((s) => (s.status === "fulfilled" ? s.value : []));
  // 平常運行に戻ったという新しいお知らせがあれば、それより古い
  // 同じ路線（または全体）のお知らせは消す
  const clears = notices.filter((n) => n.clear);
  notices = notices.filter((n) => {
    if (n.clear) return false;
    return !clears.some(
      (c) =>
        c.postedAt > n.postedAt &&
        (!c.routes.length || !n.routes.length ||
          c.routes.some((r) => n.routes.includes(r)))
    );
  });
  const seen = new Set();
  notices = notices
    .filter((n) => {
      const k = n.text.replace(/\s+/g, "");
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    })
    .sort((a, b) => b.postedAt - a.postedAt)
    .slice(0, 10)
    .map(({ clear, ...rest }) => rest);
  const response = new Response(
    JSON.stringify({ fetchedAt: Date.now(), notices }),
    {
      status: 200,
      headers: {
        ...jsonHeaders,
        "Cache-Control": `public, max-age=${ODAKYU_ALERT_CACHE_SECONDS}`,
      },
    }
  );
  // 両上流とも失敗した空結果はキャッシュしない（次の取得で回復させる）
  if (settled.some((s) => s.status === "fulfilled")) {
    ctx.waitUntil(cache.put(cacheKey, response.clone()));
  }
  return response;
}

// ---- 道路混雑（TomTom Traffic Flow、2026-12-24追加） ----
// POST /traffic/flow  {"points":[{"lat":35.6,"lng":139.7,"bearing":90}]}
// buskuru.pages.dev版だけが使う: NAVITIME経由の会社（国際興業・
// 東京BRT・京急）は始発停留所のリアルタイムだけ残し、途中
// 停留所の遅れ・位置は始発発車遅れ＋現在の道路速度から算出
// する。その道路速度をここで返す。APIキーはSecret「TOMTOM_KEY」
// からだけ読み、コード・クライアントには入れない。キー未設定・
// 上流失敗・信頼度不足の点は ratio:null（アプリは時刻表どおり
// に戻る。偽の混雑は作らない）。
// 無料枠を守るため: 1リクエスト最大24点、座標は小数4桁に
// 丸め、同じ点（座標＋進行方向45度刻み）は3分キャッシュし、
// 同時問い合わせは1本にまとめる。上流への同時接続は4本まで。
// 方向が逆の道路を拾わないため、TomTomが返した区間形状の
// 向きが進行方向と90度以上ずれる点は捨てる（ratio:null）。
const TRAFFIC_CACHE_MS = 180000;
const TRAFFIC_MAX_POINTS = 24;
const trafficMem = { cache: new Map(), inflight: new Map(),
                     active: 0, queue: [] };
function trafficJson(obj, status) {
  return new Response(JSON.stringify(obj), {
    status: status || 200,
    headers: { ...CORS_HEADERS,
               "Content-Type": "application/json; charset=utf-8",
               "Cache-Control": "no-store" },
  });
}
function trafficBearing(a, b) {
  const y = (b[1] - a[1]) * Math.cos(a[0] * Math.PI / 180);
  const x = b[0] - a[0];
  return (Math.atan2(y, x) * 180 / Math.PI + 360) % 360;
}
function trafficAngleDiff(a, b) {
  const d = Math.abs(a - b) % 360;
  return d > 180 ? 360 - d : d;
}
async function trafficFetchPoint(env, point) {
  const lat = Math.round(point.lat * 10000) / 10000;
  const lng = Math.round(point.lng * 10000) / 10000;
  const bucket = Math.round(point.bearing / 45) % 8;
  const key = `${lat.toFixed(4)},${lng.toFixed(4)},${bucket}`;
  const hit = trafficMem.cache.get(key);
  if (hit && Date.now() - hit.at < TRAFFIC_CACHE_MS) return hit.result;
  if (trafficMem.inflight.has(key)) return trafficMem.inflight.get(key);
  const job = (async () => {
    // Cache API（同一データセンターで効く範囲。効かなくても
    // 上のメモリキャッシュが同じ isolate 内では守る）。
    const cacheKey = new Request(
      `https://traffic-cache.invalid/flow?k=${encodeURIComponent(key)}`,
      { method: "GET" });
    try {
      const cached = await caches.default.match(cacheKey);
      if (cached) {
        const result = await cached.json();
        trafficMem.cache.set(key, { at: Date.now(), result });
        return result;
      }
    } catch (e) { /* cache is best-effort */ }
    while (trafficMem.active >= 4) {
      await new Promise((resolve) => trafficMem.queue.push(resolve));
    }
    trafficMem.active++;
    let result = { lat, lng, bearing: bucket * 45, ratio: null };
    try {
      const url = "https://api.tomtom.com/traffic/services/4/" +
        "flowSegmentData/absolute/10/json?key=" +
        encodeURIComponent(env.TOMTOM_KEY) +
        `&point=${lat},${lng}&unit=KMPH&openLr=false`;
      const res = await fetch(url, { headers: { Accept: "application/json" } });
      if (res.ok) {
        const j = await res.json();
        const seg = j && j.flowSegmentData;
        if (seg && !seg.roadClosure &&
            typeof seg.currentSpeed === "number" &&
            typeof seg.freeFlowSpeed === "number" &&
            seg.freeFlowSpeed > 0 &&
            (seg.confidence == null || seg.confidence >= 0.5)) {
          // 区間形状の向きが進行方向と合うときだけ使う。
          const coords = seg.coordinates && seg.coordinates.coordinate;
          let directionOk = true;
          if (Array.isArray(coords) && coords.length >= 2) {
            const first = coords[0], last = coords[coords.length - 1];
            const segBearing = trafficBearing(
              [first.latitude, first.longitude],
              [last.latitude, last.longitude]);
            directionOk =
              trafficAngleDiff(segBearing, point.bearing) <= 90;
          }
          if (directionOk) {
            result = { lat, lng, bearing: bucket * 45,
                       ratio: seg.currentSpeed / seg.freeFlowSpeed,
                       currentSpeed: seg.currentSpeed,
                       freeFlowSpeed: seg.freeFlowSpeed,
                       confidence: seg.confidence ?? null };
          }
        }
      }
    } catch (e) { /* ratio:null のまま返す */ }
    finally {
      trafficMem.active--;
      const next = trafficMem.queue.shift();
      if (next) next();
    }
    trafficMem.cache.set(key, { at: Date.now(), result });
    if (trafficMem.cache.size > 2000) trafficMem.cache.clear();
    try {
      await caches.default.put(cacheKey, new Response(
        JSON.stringify(result),
        { headers: { "Content-Type": "application/json",
                     "Cache-Control": "public, max-age=180" } }));
    } catch (e) { /* best-effort */ }
    return result;
  })();
  trafficMem.inflight.set(key, job);
  try { return await job; }
  finally { trafficMem.inflight.delete(key); }
}
async function handleTrafficFlow(request, env) {
  const origin = request.headers.get("Origin");
  if (origin && !COUNT_ORIGINS.has(origin))
    return trafficJson({ error: "origin not allowed" }, 403);
  if (!env.TOMTOM_KEY) {
    // キー未設定は障害ではない: アプリは時刻表どおりに戻る。
    return trafficJson({ available: false, reason: "not_configured",
                         points: [] });
  }
  let body;
  try { body = await request.json(); }
  catch (e) { return trafficJson({ error: "bad json" }, 400); }
  const raw = Array.isArray(body && body.points) ? body.points : [];
  const seen = new Set(), points = [];
  for (const p of raw) {
    if (points.length >= TRAFFIC_MAX_POINTS) break;
    const lat = Number(p && p.lat), lng = Number(p && p.lng);
    const bearing = Number(p && p.bearing);
    if (!isFinite(lat) || !isFinite(lng) || !isFinite(bearing)) continue;
    // 日本国内の範囲だけ（オープンな交通プロキシにしない）。
    if (lat < 20 || lat > 46 || lng < 122 || lng > 154) continue;
    const norm = { lat, lng, bearing: ((bearing % 360) + 360) % 360 };
    const k = `${lat.toFixed(4)},${lng.toFixed(4)},` +
      `${Math.round(norm.bearing / 45) % 8}`;
    if (seen.has(k)) continue;
    seen.add(k);
    points.push(norm);
  }
  const results = await Promise.all(
    points.map((p) => trafficFetchPoint(env, p)));
  return trafficJson({ available: true, fetchedAt: Date.now(),
                       points: results });
}

export default {
  async fetch(request, env, ctx) {
    // CORS プリフライト
    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: CORS_HEADERS });
    }
    const url = new URL(request.url);
    // 匿名利用回数カウント（POST /count、GET /stats）
    if (url.pathname === "/count") {
      if (request.method !== "POST") {
        return new Response("Method Not Allowed", { status: 405, headers: CORS_HEADERS });
      }
      return handleCount(request, env);
    }
    if (url.pathname === "/traffic/flow") {
      if (request.method !== "POST") {
        return new Response("Method Not Allowed", { status: 405, headers: CORS_HEADERS });
      }
      return handleTrafficFlow(request, env);
    }
    if (url.pathname === "/stats") {
      if (request.method !== "GET") {
        return new Response("Method Not Allowed", { status: 405, headers: CORS_HEADERS });
      }
      return handleStats(request, env, url);
    }
    if (request.method !== "GET") {
      return new Response("Method Not Allowed", {
        status: 405,
        headers: CORS_HEADERS,
      });
    }

    const parts = url.pathname.split("/").filter(Boolean);
    // 小田急バス公式接近情報は ODPT キー不要（公式サイト取得・解析）
    if (parts.length === 2 && parts[0] === "odakyu" && parts[1] === "approach") {
      return handleOdakyuApproach(request, ctx);
    }
    // 運行情報（小田急は公式X＋公式HP、他の会社は公式HPお知らせ）も
    // キー不要。対応会社は ALERT_SOURCES のキー＋odakyu のみで、
    // それ以外は下の通常経路で404になる。
    if (
      parts.length === 2 && parts[1] === "alerts" &&
      (parts[0] === "odakyu" || ALERT_SOURCES[parts[0]])
    ) {
      return handleAlerts(request, ctx, parts[0]);
    }
    // 東急バス公式接近情報も ODPT キー不要（公式サイト取得・解析）。
    // /tokyu/{poles,...} の ODPT 静的データ転送とは別経路。
    if (parts.length === 2 && parts[0] === "tokyu" && parts[1] === "approach") {
      return handleTokyuApproach(request, ctx);
    }
    // 東急・相鉄バス車両番号（NAVITIME混雑・接近情報）もキー不要。
    if (
      parts.length === 2 &&
      (parts[0] === "tokyu" || parts[0] === "sotetsu") &&
      parts[1] === "vehicles"
    ) {
      return handleNavitimeVehicles(request, ctx, parts[0]);
    }
    // 国際興業バス公式接近情報も ODPT キー不要（公式サイト取得・解析）。
    // 飯能営業所管内は対象外。
    if (parts.length === 2 && parts[0] === "kokusai" && parts[1] === "approach") {
      return handleKokusaiApproach(request, env, ctx);
    }
    if (parts.length === 2 && parts[0] === "brt" && parts[1] === "approach") {
      return handleBrtApproach(request, env, ctx);
    }
    // 京急バス公式接近情報（NAVITIME乗換時刻表クラウド）もキー不要。
    if (parts.length === 2 && parts[0] === "keikyu" && parts[1] === "approach") {
      return handleKeikyuApproach(request, env, ctx);
    }
    // 神奈川中央交通公式バスロケ接近情報もキー不要（乗車+降車の組）。
    if (parts.length === 2 && parts[0] === "kanachu" && parts[1] === "approach") {
      return handleKanachuApproach(request, env, ctx);
    }
    // 相鉄バス公式接近情報も ODPT キー不要（公式サイト取得・解析）。
    if (parts.length === 2 && parts[0] === "sotetsu" && parts[1] === "approach") {
      return handleSotetsuApproach(request, ctx);
    }
    // 江ノ電バス公式接近情報も ODPT キー不要（公式サイト取得・解析）。
    if (parts.length === 2 && parts[0] === "enoden" && parts[1] === "approach") {
      return handleEnodenApproach(request, ctx);
    }
    // 川崎市バス公式接近情報も ODPT キー不要（公式サイト取得・解析）。
    if (parts.length === 2 && parts[0] === "city" && parts[1] === "approach") {
      return handleCityApproach(request, ctx);
    }
    // JSON時刻表事業者（国際興業・相鉄・神奈中・東武など）の静的
    // データ。事業者IDは英数字のみ、データ種別と絞り込みクエリは
    // ホワイトリストのみ転送する（オープンなODPTプロキシにしない）。
    if (parts.length === 2 && parts[0] === "bus") {
      const types = {
        poles: "odpt:BusstopPole",
        patterns: "odpt:BusroutePattern",
        timetables: "odpt:BusTimetable",
        pole_timetables: "odpt:BusstopPoleTimetable",
      };
      const type = types[parts[1]];
      const operator = url.searchParams.get("operator") || "";
      if (!type || !/^odpt\.Operator:[A-Za-z][A-Za-z0-9]*$/.test(operator)) {
        return new Response("Not Found", { status: 404, headers: CORS_HEADERS });
      }
      if (!env.ODPT_KEY) {
        return new Response("ODPT_KEY secret is not configured", {
          status: 500,
          headers: CORS_HEADERS,
        });
      }
      const qs = new URLSearchParams();
      qs.set("odpt:operator", operator);
      for (const key of [
        "odpt:busroutePattern",
        "odpt:busroute",
        "odpt:busstopPole",
        "odpt:calendar",
        "owl:sameAs",
      ]) {
        const v = url.searchParams.get(key);
        if (v) qs.set(key, v);
      }
      const cache = caches.default;
      const cacheKey = new Request(
        url.origin + url.pathname + "?" + qs.toString(),
        { method: "GET" }
      );
      const cached = await cache.match(cacheKey);
      if (cached) return cached;
      let upstreamRes;
      try {
        upstreamRes = await fetch(
          `https://api.odpt.org/api/v4/${type}?${qs.toString()}` +
            `&acl:consumerKey=${encodeURIComponent(env.ODPT_KEY)}`,
          { headers: { Accept: "application/json" } }
        );
      } catch (e) {
        return new Response("Upstream fetch failed", {
          status: 502,
          headers: CORS_HEADERS,
        });
      }
      const body = await upstreamRes.arrayBuffer();
      const headers = new Headers(CORS_HEADERS);
      headers.set(
        "Content-Type",
        upstreamRes.headers.get("Content-Type") || "application/json"
      );
      headers.set(
        "Cache-Control",
        upstreamRes.ok ? "public, max-age=3600" : "no-store"
      );
      const response = new Response(body, {
        status: upstreamRes.status,
        headers,
      });
      if (upstreamRes.ok) ctx.waitUntil(cache.put(cacheKey, response.clone()));
      return response;
    }
    const upstreamBase =
      parts.length === 2 ? UPSTREAM[parts[0]]?.[parts[1]] : undefined;
    if (!upstreamBase) {
      return new Response("Not Found", { status: 404, headers: CORS_HEADERS });
    }

    if (!env.ODPT_KEY) {
      return new Response("ODPT_KEY secret is not configured", {
        status: 500,
        headers: CORS_HEADERS,
      });
    }

    // 短時間キャッシュ（上流負荷とキー使用量を抑える）。
    // キャッシュキーにはキーを含めない（パスだけ）。
    const isGtfs = parts[1] === "gtfs" || parts[0] === "tokyu";
    const cache = caches.default;
    const cacheKey = new Request(url.origin + url.pathname, { method: "GET" });
    if (!isGtfs) {
      const cached = await cache.match(cacheKey);
      if (cached) {
        return cached;
      }
    }

    // Tokyu static data (2026-12-12): the ODPT API caps every
    // response at 1,000 records, so BusTimetable /
    // BusstopPoleTimetable for the whole operator come back
    // truncated (1,000 trips covering only ~42 of 748 patterns).
    // The split-fetch method is filtering: odpt:BusTimetable
    // accepts odpt:busroutePattern=<pattern id> (and
    // odpt:calendar), BusstopPoleTimetable accepts
    // odpt:busstopPole / odpt:busroute. Forward ONLY those
    // whitelisted filter params, only for /tokyu/*, so the full
    // timetable set can be fetched pattern by pattern without
    // turning the relay into an open ODPT proxy. The consumer
    // key itself is never taken from the request.
    let forward = "";
    if (parts[0] === "tokyu") {
      const allowed = [
        "odpt:busroutePattern",
        "odpt:busroute",
        "odpt:busstopPole",
        "odpt:calendar",
        "owl:sameAs",
      ];
      const qs = new URLSearchParams();
      for (const key of allowed) {
        const v = url.searchParams.get(key);
        if (v) qs.set(key, v);
      }
      const q = qs.toString();
      if (q) forward = `&${q}`;
    }

    const sep = upstreamBase.includes("?") ? "&" : "?";
    const upstreamUrl = `${upstreamBase}${sep}acl:consumerKey=${encodeURIComponent(env.ODPT_KEY)}${forward}`;
    let upstreamRes;
    try {
      upstreamRes = await fetch(upstreamUrl, {
        headers: { Accept: "application/x-protobuf" },
      });
    } catch (e) {
      return new Response("Upstream fetch failed", {
        status: 502,
        headers: CORS_HEADERS,
      });
    }

    // protobuf をそのまま返す。上流エラーはステータスをそのまま返す。
    const body = await upstreamRes.arrayBuffer();
    const headers = new Headers(CORS_HEADERS);
    headers.set(
      "Content-Type",
      upstreamRes.headers.get("Content-Type") || "application/x-protobuf"
    );
    if (upstreamRes.ok) {
      headers.set("Cache-Control", `public, max-age=${CACHE_SECONDS}`);
    } else {
      headers.set("Cache-Control", "no-store");
    }

    const response = new Response(body, {
      status: upstreamRes.status,
      headers,
    });

    if (upstreamRes.ok && !isGtfs) {
      ctx.waitUntil(cache.put(cacheKey, response.clone()));
    }
    return response;
  },
};
